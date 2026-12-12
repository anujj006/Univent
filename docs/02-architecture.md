# univent — System Architecture

## 1. Overall architecture

Two deployable apps and one managed database.

- **Web app**: Next.js 16, App Router, TypeScript, Tailwind, shadcn/ui. Talks to the API over HTTPS with JSON.
- **API**: Spring Boot 4.2, Java 21. Modular monolith, stateless, JWT protected.
- **Database**: PostgreSQL 17 on Neon, schema owned by Flyway.

No server-side rendering of private data. Next.js renders public pages (event list, event detail) on the server for sharing and SEO, and renders dashboards on the client, because they need the access token.

```mermaid
flowchart LR
  subgraph Browser
    S[Student]
    O[Organizer]
    A[Admin]
  end
  S --> W[Next.js web app]
  O --> W
  A --> W
  W -->|JSON over HTTPS, Bearer access token| API[Spring Boot API]
  API -->|JDBC, pooled| DB[(PostgreSQL on Neon)]
  API -->|signs tickets| QR[QR token service]
  W -->|renders QR image| QRI[QR image in browser]
  O -->|camera scan| W
```

### Why a modular monolith
One deployable backend keeps the demo simple and the transactions local. Modules have clear boundaries so a module can become a service later. Splitting services now would add network failure modes with no benefit for one developer.

## 2. Frontend and backend communication

- Base URL from `NEXT_PUBLIC_API_BASE_URL`, for example `http://localhost:8080/api/v1`.
- JSON only. `Content-Type: application/json`.
- Auth: `Authorization: Bearer <access token>`. Refresh token travels in an httpOnly cookie scoped to the API auth path.
- CORS: the API allows exactly one origin, from `APP_CORS_ALLOWED_ORIGINS`, with credentials.
- Pagination: `?page=0&size=20&sort=startAt,asc`, response uses a `PageResponse<T>` envelope.
- Errors: RFC 9457 `application/problem+json` plus a stable `code`.
- Public endpoints need no token: `GET /events`, `GET /events/{id}`, auth endpoints.

```mermaid
sequenceDiagram
  participant U as Browser
  participant N as Next.js
  participant A as Spring API
  participant D as Postgres
  U->>N: open /events
  N->>A: GET /api/v1/events?q=&page=0
  A->>D: SELECT published events
  D-->>A: rows
  A-->>N: PageResponse<EventSummary>
  N-->>U: HTML with event cards
```

## 3. Backend module structure

```mermaid
flowchart TB
  SEC[security] --> AUTH[auth]
  AUTH --> USER[user]
  CLUB[club] --> USER
  EVENT[event] --> CLUB
  REG[registration] --> EVENT
  REG --> USER
  TICKET[ticket] --> REG
  ATT[attendance] --> TICKET
  ATT --> EVENT
  ADMIN[admin] --> USER
  ADMIN --> CLUB
  ADMIN --> EVENT
  COMMON[common: errors, paging, audit] --- SEC
```

Modules: `auth`, `user`, `club`, `event`, `registration`, `ticket`, `attendance`, `admin`, plus `config`, `security`, `common`.
Rules:
- A module exposes a small service interface; other modules do not read its repositories.
- One database transaction per use case, started in the service layer.
- Entities never leave the backend. Controllers return DTOs.

Full package list in `06-backend-structure.md`.

## 4. Authentication and authorization flow

### Login
```mermaid
sequenceDiagram
  participant U as Browser
  participant A as API
  participant D as Postgres
  U->>A: POST /auth/login {email, password}
  A->>D: SELECT user by email
  D-->>A: user + password hash
  A->>A: verify BCrypt hash
  A->>D: INSERT refresh token (hashed)
  A-->>U: 200 {accessToken, expiresIn, user} + Set-Cookie refresh (httpOnly, Secure, SameSite=Lax)
  U->>U: keep access token in memory
```

### Authenticated request
```mermaid
sequenceDiagram
  participant U as Browser
  participant F as JwtAuthFilter
  participant C as Controller
  participant S as Service
  U->>F: GET /api/v1/me/registrations + Bearer token
  F->>F: verify signature, exp, type=access
  F->>C: SecurityContext with UserPrincipal(id, role)
  C->>S: currentUser + request
  S-->>C: data or exception
  C-->>U: 200 JSON
```

### Refresh and logout
- `POST /auth/refresh` reads the cookie, checks the token hash in the database, rotates it (revoke old, issue new), returns a new access token.
- Reuse of a revoked refresh token revokes the whole family (token theft signal).
- `POST /auth/logout` revokes the refresh token and clears the cookie.

### Authorization rules (two layers)
1. **Route level**: `hasRole('ADMIN')` for admin endpoints, `isAuthenticated()` for student endpoints.
2. **Resource level**: a club-scoped check in the service, for example `clubAccess.requireManager(clubId, principal)`, and for events `clubAccess.requireEventManager(eventId, principal)`.
Never derive the acting user from a request body. The user id always comes from the token.

## 5. Database interaction flow

- HikariCP pool (small pool for Neon: `maximum-pool-size=10`).
- Read-only queries use `@Transactional(readOnly = true)`.
- Writes use a single transaction. Registrations combine an atomic capacity update and an insert (see below).
- No lazy loading outside a transaction: use fetch joins or projections for list endpoints to avoid N+1.

### Registration transaction (the critical path)
```mermaid
sequenceDiagram
  participant A as API
  participant D as Postgres
  A->>D: BEGIN
  A->>D: UPDATE events SET confirmed_count = confirmed_count + 1 WHERE id=? AND status='PUBLISHED' AND registration_close_at > now() AND confirmed_count < capacity
  D-->>A: 1 row updated or 0
  alt 0 rows
    A->>D: ROLLBACK
    A-->>A: 409 EVENT_FULL or 409 EVENT_NOT_OPEN
  else 1 row
    A->>D: INSERT registration (event_id, student_id) ON CONFLICT DO NOTHING
    D-->>A: 1 row or 0
    alt conflict
      A->>D: ROLLBACK (counter increment undone)
      A-->>A: 409 ALREADY_REGISTERED
    else inserted
      A->>D: COMMIT
      A-->>A: 201 registration + ticket info
    end
  end
```

Why this works: the atomic `UPDATE ... WHERE confirmed_count < capacity` takes a row lock. Postgres serializes the writers on that row, and the condition re-checks the new value. The `CHECK (confirmed_count <= capacity)` constraint is a second safety net. The unique partial index on `(event_id, student_id) WHERE status='CONFIRMED'` stops duplicates. Both statements are in one transaction, so a failed insert gives the seat back.

Cancellation mirrors it: `UPDATE registration SET status='CANCELLED', cancelled_at=now() WHERE id=? AND student_id=? AND status='CONFIRMED'` then `UPDATE events SET confirmed_count = confirmed_count - 1 WHERE id=? AND confirmed_count > 0`, in one transaction.

## 6. QR generation and verification flow

### Ticket payload
A signed compact token (JWS, Ed25519 or HS256), not a random string and no PII.

```json
{ "v": 1, "rid": "<registration uuid>", "eid": "<event uuid>", "iat": 1734000000, "exp": 1734086400 }
```

- `rid` is the registration id. It is not secret, but it is useless without the signature.
- `exp` is the event end time plus a small grace period.
- Optional `jti` rotation: the API can issue a token with 10-minute life for display, refreshed in the UI, so a screenshot goes stale. Trade-off: requires connectivity, so the server still treats `rid` as the identity and the attendance unique row as the final guard.

### Check-in
```mermaid
sequenceDiagram
  participant O as Organizer app
  participant A as API
  participant D as Postgres
  O->>A: POST /events/{id}/check-ins {token}
  A->>A: verify signature and exp
  A->>A: require organizer of event {id}
  A->>D: SELECT registration by rid with event, user
  D-->>A: row or none
  A->>A: check registration.event_id == {id}, status CONFIRMED, event PUBLISHED and inside window
  A->>D: INSERT attendance (registration_id, event_id, checked_in_by) 
  D-->>A: inserted, or unique violation
  alt inserted
    A-->>O: 200 {student, checkedInAt, stats}
  else unique violation
    A-->>O: 409 ALREADY_CHECKED_IN
  end
```

Properties:
- **Forgery**: needs the signing key; the client never sees it.
- **Reuse**: `attendance.registration_id` is unique, so the second scan fails at the database.
- **Wrong event**: the API compares the token's `eid` with the path id and the stored registration.
- **Privacy**: the QR holds two UUIDs and timestamps. No name, email or student number. The student's name is shown only to the organizer after a valid check-in.

## 7. Cross-cutting concerns

| Concern | Approach |
| --- | --- |
| Validation | Jakarta Bean Validation on DTOs + service-level invariants |
| Errors | `@RestControllerAdvice`, problem+json, stable `code` values |
| Transactions | Service layer only, `@Transactional` |
| Security context | `UserPrincipal` record with user id and role |
| Auditing | `created_at`/`updated_at` via `@CreationTimestamp`, `@UpdateTimestamp`; optional `audit_log` table |
| Time | `Instant` in the API, `timestamptz` in Postgres, ISO-8601 with `Z`; students see their local time in the browser |
| IDs | UUID v7 (time-ordered) for all tables, generated by the app or `gen_random_uuid()` |
| Pagination | `PageResponse<T>` with `content`, `page`, `size`, `totalElements`, `totalPages` |
| API versioning | Path prefix `/api/v1` |
| Deployment | Frontend on Vercel; API on a container host; database on Neon; secrets in the host's env settings |

## 8. Non-goals for the architecture

- No microservices, message broker or event sourcing.
- No Redis. The single instance does not need shared cache.
- No GraphQL. REST fits the rubric and the frontend needs are simple.
- No file storage service. Posters are URLs in the MVP.
