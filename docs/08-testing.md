# univent — Testing Strategy

Goal: prove the rules that are easy to break, not reach a coverage number.

## 1. Test levels

| Level | Tool | Scope | Speed |
| --- | --- | --- | --- |
| Unit | JUnit 5 + AssertJ + Mockito | Services with mocked repositories, token service, time windows, mappers | ms |
| Integration | `@SpringBootTest` + Testcontainers Postgres + Flyway | Repositories, transactions, constraints, concurrency | seconds |
| API | MockMvc (or `RestTestClient` in Boot 4.2) + Testcontainers | Status codes, JSON shape, validation, auth rules | seconds |
| Frontend unit | Vitest + React Testing Library | Button states, error mapping, form validation | ms |
| E2E | Playwright (postponed) | Login → register → ticket → check-in | slow |

Testcontainers is the important addition. H2 does not reproduce partial unique indexes, `CHECK` constraints or row-lock behaviour, so the tests that matter need real Postgres.

## 2. Backend test list

### Unit
1. `TicketServiceTest`
   - issue → verify returns the same `rid`/`eid`.
   - tampered payload fails with `INVALID_TICKET`.
   - expired token fails with `TICKET_EXPIRED`.
   - token signed with another key fails.
   - payload has no name, email or student number (assert on the JSON keys).
2. `CheckInWindowTest`
   - 3 hours before start → closed.
   - 1 hour before start → open.
   - 1 hour after end → open.
   - 3 hours after end → closed.
3. `EventStateTest`
   - DRAFT → PUBLISHED allowed only with a future start.
   - PUBLISHED → CANCELLED allowed.
   - CANCELLED → PUBLISHED rejected.
   - Capacity edit below `confirmedCount` rejected.
4. `RegistrationValidationTest`
   - close time exactly at start is accepted.
   - `endAt` before `startAt` rejected.
5. `PasswordRulesTest` and `EmailNormalizationTest`.

### Integration (Testcontainers)
6. **Capacity race**: 2 threads, capacity 1 → exactly one 201, one `EVENT_FULL`, `confirmed_count = 1`.
7. **Wide race**: 20 threads, capacity 10, 20 students → 10 confirmed, 10 rejected, `confirmed_count = 10`, `COUNT(registrations WHERE status='CONFIRMED') = 10`.
8. **Duplicate race**: same student, 5 parallel requests, capacity 50 → 1 confirmed, 4 `ALREADY_REGISTERED`.
9. **Cancel then re-register**: allowed; partial unique index permits it.
10. **Cancel frees a seat**: count drops; a new student can take it.
11. **Duplicate check-in race**: same token, 3 parallel requests → 1 attendance row, 2 `ALREADY_CHECKED_IN`.
12. **Constraint backstop**: direct SQL insert of a second attendance row for one registration fails with a unique violation.
13. **Cancel at start time**: rejected with `CANCELLATION_CLOSED`.
14. **Flyway**: migrations run from an empty database and `ddl-auto=validate` passes.

### API (MockMvc)
15. `POST /auth/register` → 201; duplicate email → 409 `EMAIL_TAKEN`; weak password → 400 with `errors`.
16. `POST /auth/login` wrong password → 401 `BAD_CREDENTIALS`; inactive user → 403.
17. `GET /users/me` without token → 401; with token → own data; never includes `passwordHash`.
18. `POST /events/{id}/registrations` as organizer of another club → 403.
19. `PATCH /events/{id}` as a student → 403; as another club's organizer → 403; as admin → 200.
20. `GET /events` returns only PUBLISHED, sorted by start, and omits drafts.
21. `GET /events/{id}` for a DRAFT as a stranger → 404; as the owning organizer → 200.
22. `GET /events/{id}/registrations` as a student → 403.
23. `POST /events/{id}/check-ins` with a token for another event → 400 or 409 with a clear code.
24. `POST /events/{id}/check-ins` twice → 200 then 409 `ALREADY_CHECKED_IN`.
25. Validation: blank title, capacity 0, `endAt <= startAt`, page size 1000 → 400 with field errors.
26. Problem+json shape: `type`, `title`, `status`, `detail`, `instance`, `code`.
27. `GET /admin/**` as student → 403; as admin → 200.
28. Cookie flags on login: httpOnly, SameSite=Lax, Path `/api/v1/auth`.
29. Refresh rotation: old refresh token fails after use, and reuse revokes the family.

## 3. Frontend test list

- `RegisterButton`: renders the right label for full, closed, registered and anonymous states.
- Error mapping: `EVENT_FULL` shows "This event is full", not a raw code.
- `EventFilters`: typing updates the URL query and clears correctly.
- `TicketQR`: a token renders a QR and the short code.
- `QRScanner`: camera denial switches to manual mode (mock the media API).
- Login form: client validation messages, and a 401 shows one generic error.

## 4. Edge cases to cover explicitly

| Case | Expected |
| --- | --- |
| Two students, one seat, same millisecond | One wins; no negative seats |
| Student cancels while another buys the last seat | Count stays consistent; both transactions serialize on the event row |
| Event cancelled after students register | Tickets fail check-in; student list shows "cancelled" |
| Organizer removed mid-event | Next request → 403 |
| Token expired during a form submit | One silent refresh and retry; no duplicate registration |
| QR from a screenshot after check-in | 409, original time shown, no data change |
| Token with `rid` of another student | `INVALID_TICKET` if the signature fails; else event/ownership checks apply |
| Huge page size or negative page | 400 |
| Very long title or description | 400 with a size message |
| Email with capitals | Stored lowercase, login works either way |
| Deactivated user with a live token | 401 on the next request (load the user per request) |
| Clock skew between servers | 60 s leeway in token verification |
| Neon cold start during a test | Retry once in the test base class; do not mask real failures |

## 5. Test data and environments

- `support/TestDataFactory`: admin, organizer, student, club, draft event, published event.
- Each integration test runs in a transaction rollback where possible; concurrency tests commit and clean up by truncation in `@BeforeEach`.
- Config for tests: `application-test.yml` with Testcontainers JDBC URL (`jdbc:tc:postgresql:17:///univent`), random port, a fixed test signing key.
- Never point tests at the Neon project. Tests must not touch real data.

## 6. Definition of done for a feature

1. Unit tests for the rules it adds.
2. One API test for the happy path and one for the main failure.
3. A concurrency test for capacity or check-in changes.
4. `mvn verify` green; `npm run build` green.
5. The relevant document in `docs/` updated if behaviour changed.
