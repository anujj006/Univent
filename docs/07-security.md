# univent — Security Plan

## 1. Passwords

- Hash with BCrypt, strength 12, via Spring Security `PasswordEncoder`.
- Never log, return, or put a hash in a DTO. `User` has no getter that Jackson would serialize; entities are never returned.
- Rules: 8–72 characters (BCrypt truncates at 72 bytes), at least one letter and one digit.
- Login responds with one generic message for a wrong email or a wrong password (`BAD_CREDENTIALS`). It does not reveal which accounts exist.
- Optional: count failed logins per email in memory or a column, and slow down after 10 failures. Postpone a full rate limiter.

## 2. JWT handling

| Item | Decision |
| --- | --- |
| Algorithm | HS256 with a 256-bit+ secret for the MVP; Ed25519 if you prefer asymmetric |
| Access token life | 15 minutes |
| Claims | `sub` (user id), `role`, `iss=univent`, `iat`, `exp`, `jti`, `typ=access` |
| Storage (browser) | Memory only. Not `localStorage`, not a readable cookie |
| Refresh token | Random 256-bit value, httpOnly + Secure + SameSite=Lax cookie, path `/api/v1/auth` |
| Refresh storage | SHA-256 hash in `refresh_tokens`; the raw token never hits the database |
| Refresh life | 7 days, rotated on every use, `family_id` links a rotation chain |
| Reuse detection | A revoked token used again revokes the whole family and forces login |
| Logout | Revoke the current refresh token and clear the cookie |
| Clock skew | 60 seconds |
| Key | `JWT_SECRET` from env, at least 32 random bytes, different per environment |

Nothing in the token decides access on its own beyond identity and global role. Club rights are always checked against the database on the request.

Why this shape:
- An access token in memory cannot be read by injected scripts that scan `localStorage`.
- The refresh cookie is httpOnly, so scripts cannot read it. SameSite=Lax plus CORS credentials blocks most cross-site misuse.
- Short access life limits the value of a stolen token.

For local development over plain HTTP, `Secure` can be off in the `dev` profile only. SameSite=None is not needed because the frontend and API are same-site in the deployed setup; if they are on different sites, use SameSite=None + Secure and a narrow CORS origin.

## 3. Role-based authorization

- Global roles: `STUDENT`, `ADMIN`. Role comes from the database, loaded per request from the token subject (or cached briefly).
- Route rules in `SecurityConfig`:
```java
.requestMatchers("/api/v1/auth/**", "/api/v1/health").permitAll()
.requestMatchers(HttpMethod.GET, "/api/v1/events/**", "/api/v1/clubs/**").permitAll()
.requestMatchers("/api/v1/admin/**").hasRole("ADMIN")
.anyRequest().authenticated()
```
- Method rules where useful: `@PreAuthorize("hasRole('ADMIN')")` on admin service methods.
- CSRF: disabled for the stateless JSON API, because no cookie authenticates normal requests. The refresh endpoint is cookie-based, so it accepts only `POST`, checks `Origin`, and does not change state beyond token rotation.

## 4. Club-level resource authorization

This is the part that easy projects get wrong. Design:
- `ClubAccessService.requireManager(clubId, principal)` returns only if the principal is `ADMIN`, or has a `club_members` row for that club.
- `requireEventManager(eventId, principal)` loads the event's `club_id`, then calls the check above.
- Every mutating service method calls one of these **before** it changes anything, inside the same transaction.
- Event ids are UUIDs, but never rely on secrecy. A wrong club gets `403`, an unknown id gets `404`.
- Participant lists, stats, check-in and attendance all use the event's club. A student sees only their own registration.
- Organizer removal takes effect on the next request because rights are read from the database, not from the token.

Test matrix (must exist):
| Actor | Own club event | Other club event | No club |
| --- | --- | --- | --- |
| Organizer | 200 | 403 | 403 |
| Student | 403 | 403 | 403 |
| Admin | 200 | 200 | 200 |

## 5. Input validation

- Jakarta Bean Validation on every request DTO: `@NotBlank`, `@Email`, `@Size`, `@Future`, `@Positive`, `@Min/@Max` on capacity.
- Cross-field rules in the service: `endAt > startAt`, `registrationCloseAt <= startAt`, capacity not below `confirmed_count`, event state transitions.
- Reject unknown JSON fields? Keep Jackson's default (ignore unknown) for forward compatibility, but validate every field you accept.
- Strings are trimmed and length-limited before use. `slug` is generated server-side from the title and made unique within the club; never trust a client slug.
- Sort parameters are whitelisted (`startAt`, `createdAt`, `title`); a free-form `sort` string is rejected.
- Page size is capped at 100.
- Client-supplied ids for the actor, role, or club membership are ignored. The acting user is always `principal.id()`.
- SQL: JPA parameters only. No string-built queries.

## 6. QR token security

| Threat | Control |
| --- | --- |
| Forged ticket | Ed25519 or HS256 signature with a server-only key |
| Ticket reuse | Unique `attendance.registration_id`; the database rejects the second insert |
| Ticket for another event | Token carries `eid`; the API compares it with the path id and the stored registration |
| Ticket after cancellation | Service checks `registration.status = CONFIRMED` |
| Ticket after event cancellation | Service checks event status |
| Old screenshot | Short `exp` (event end + grace); optional 10-minute rotating tokens |
| Guessable short code | 8 chars of the registration UUID scoped to one event, plus organizer auth; failures are not enumerated |
| PII leak | Payload holds only `rid`, `eid`, version and times |
| Key leak in client | Signing happens on the server; the browser sees only the signed token |
| Log leak | Do not log full tokens; log `registrationId` instead |

Signing key: `TICKET_SIGNING_KEY`, base64 Ed25519 private key, separate per environment. Keep the public key in the app for verification. Rotation: keys carry a `kid` header, and the verifier accepts the current and previous key.

## 7. Environment variables

| Name | Where | Notes |
| --- | --- | --- |
| `DATABASE_URL` | API | Neon pooled URL with `sslmode=require` |
| `DATABASE_USERNAME`, `DATABASE_PASSWORD` | API | Neon role (already in `.env.local` locally) |
| `JWT_SECRET` | API | ≥ 32 random bytes |
| `TICKET_SIGNING_KEY` | API | base64 Ed25519 private key |
| `APP_CORS_ALLOWED_ORIGINS` | API | exact frontend origin(s) |
| `NEXT_PUBLIC_API_BASE_URL` | Web | public by design |

Rules:
- `.env*` files are gitignored; commit only `.env.example` with empty values.
- Neon values stay in the local `.env.local`; the deployed API reads them from the host's secret settings.
- Never paste secrets into chat, logs, issues, or screenshots.
- Rotate any key that leaks, then redeploy. Rotating `JWT_SECRET` logs everyone out, which is acceptable.

## 8. CORS

```java
config.setAllowedOrigins(List.of(allowedOrigins));   // exact origins, not "*"
config.setAllowedMethods(List.of("GET","POST","PATCH","DELETE","OPTIONS"));
config.setAllowedHeaders(List.of("Authorization","Content-Type"));
config.setAllowCredentials(true);
config.setMaxAge(3600);
```
- `*` is forbidden together with credentials.
- Allow `http://localhost:3000` only in the dev profile.
- The refresh cookie relies on correct `SameSite`, `Secure` and `Path` settings; test login, reload and logout after the first deploy.

## 9. Other hardening

- HTTPS only in production; HSTS at the host.
- Security headers: `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, a simple CSP on the Next.js side.
- Do not return stack traces. `GlobalExceptionHandler` logs the exception with a request id and returns a generic `INTERNAL_ERROR`.
- Request id filter (`X-Request-Id`) for log correlation.
- Error messages do not reveal whether an email exists, except on register where it is unavoidable; register is rate-limited in a real deployment.
- Dependency checks: `./mvnw dependency:tree` review before the demo; `npm audit` is a warning, not a blocker.
- Database: the app role has rights on its schema only. No superuser in the connection string.
- Backups: Neon keeps history; note the restore path in the README.
