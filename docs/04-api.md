# univent — REST API Specification

Base path: `/api/v1`. JSON only. All times ISO-8601 UTC.

## 0. Common rules

- Auth header: `Authorization: Bearer <accessToken>`.
- Roles in documentation: `PUBLIC`, `STUDENT` (any logged-in user), `ORGANIZER` (member of the event's or club's `club_members`), `ADMIN`.
- Page envelope:
```json
{ "content": [], "page": 0, "size": 20, "totalElements": 0, "totalPages": 0 }
```
- Error format (`application/problem+json`, RFC 9457):
```json
{
  "type": "https://univent.app/errors/event-full",
  "title": "Event is full",
  "status": 409,
  "detail": "No seats left for this event.",
  "instance": "/api/v1/events/9c1.../registrations",
  "code": "EVENT_FULL",
  "errors": [{ "field": "email", "message": "must be a valid email" }]
}
```
- `errors` appears only for validation failures (`400 VALIDATION_FAILED`).
- Error codes: `VALIDATION_FAILED`, `BAD_CREDENTIALS`, `UNAUTHENTICATED`, `TOKEN_EXPIRED`, `FORBIDDEN`, `NOT_FOUND`, `EMAIL_TAKEN`, `ALREADY_REGISTERED`, `EVENT_FULL`, `REGISTRATION_CLOSED`, `EVENT_NOT_PUBLISHED`, `ALREADY_CHECKED_IN`, `INVALID_TICKET`, `TICKET_EXPIRED`, `CANCELLATION_CLOSED`, `CONFLICT`, `INTERNAL_ERROR`.

## 1. Health

| Method | Path | Purpose | Auth | Request | Response | Errors |
| --- | --- | --- | --- | --- | --- | --- |
| GET | `/health` | Liveness for hosting | PUBLIC | – | `{ "status": "UP", "db": "UP" }` | 503 |

## 2. Authentication

| Method | Path | Purpose | Auth | Request | Response | Errors |
| --- | --- | --- | --- | --- | --- | --- |
| POST | `/auth/register` | Create student account | PUBLIC | `{fullName, email, password}` | 201 `{user}` + access token + refresh cookie | 400, 409 `EMAIL_TAKEN` |
| POST | `/auth/login` | Log in | PUBLIC | `{email, password}` | 200 `{accessToken, expiresIn, user}` + refresh cookie | 400, 401 `BAD_CREDENTIALS`, 403 `FORBIDDEN` (inactive) |
| POST | `/auth/refresh` | New access token, rotate refresh | refresh cookie | – | 200 `{accessToken, expiresIn}` | 401 `UNAUTHENTICATED`/`TOKEN_EXPIRED` |
| POST | `/auth/logout` | Revoke refresh token | refresh cookie | – | 204 | 401 |
| GET | `/users/me` | Current profile and club memberships | STUDENT | – | 200 `{id, fullName, email, role, clubs:[{id,name,memberRole}]}` | 401 |

Password rules: 8–72 characters, at least one letter and one digit. Email: valid, max 255, lowercased.

`user` shape used everywhere:
```json
{ "id": "uuid", "fullName": "Aarav Sharma", "email": "aarav@college.edu", "role": "STUDENT" }
```

## 3. Clubs

| Method | Path | Purpose | Role | Request | Response | Errors |
| --- | --- | --- | --- | --- | --- | --- |
| GET | `/clubs` | List clubs | PUBLIC | `?q=&status=ACTIVE&page=&size=` | 200 `PageResponse<ClubSummary>` | – |
| GET | `/clubs/{clubId}` | Club detail | PUBLIC | – | 200 `ClubDetail` | 404 |
| POST | `/clubs` | Create club | ADMIN | `{name, slug?, description?, logoUrl?}` | 201 `ClubDetail` | 400, 409 `CONFLICT` (name/slug), 403 |
| PATCH | `/clubs/{clubId}` | Edit club | ADMIN | `{name?, description?, logoUrl?, status?}` | 200 `ClubDetail` | 400, 403, 404 |
| GET | `/clubs/{clubId}/organizers` | List organizers | ADMIN or member | – | 200 `[UserSummary]` | 403, 404 |
| POST | `/clubs/{clubId}/organizers` | Assign organizer by email | ADMIN | `{email}` | 201 `UserSummary` | 400, 403, 404 `NOT_FOUND` (user), 409 `CONFLICT` |
| DELETE | `/clubs/{clubId}/organizers/{userId}` | Remove organizer | ADMIN | – | 204 | 403, 404, 409 (last owner) |

`ClubSummary`: `{id, name, slug, logoUrl, status}`.
`ClubDetail`: summary plus `description, createdAt, eventCount`.

## 4. Events

| Method | Path | Purpose | Role | Request | Response | Errors |
| --- | --- | --- | --- | --- | --- | --- |
| GET | `/events` | Public event list | PUBLIC | `?q=&clubId=&from=&to=&page=&size=&sort=startAt,asc` | 200 `PageResponse<EventSummary>` | 400 |
| GET | `/events/{eventId}` | Public event detail | PUBLIC | – | 200 `EventDetail` (published only; organizers and admin also see drafts of their scope) | 404 |
| POST | `/clubs/{clubId}/events` | Create draft event | ORGANIZER of club | `{title, description?, location, imageUrl?, startAt, endAt, registrationOpenAt?, registrationCloseAt, capacity}` | 201 `EventDetail` | 400, 403, 404 |
| GET | `/clubs/{clubId}/events` | Organizer event list, all statuses | ORGANIZER of club or ADMIN | `?status=&page=&size=` | 200 `PageResponse<EventDetail>` | 403, 404 |
| PATCH | `/events/{eventId}` | Edit event | ORGANIZER of event's club or ADMIN | `{title?, description?, location?, imageUrl?, startAt?, endAt?, registrationCloseAt?, capacity?}` | 200 `EventDetail` | 400, 403, 404, 409 (`CAPACITY_BELOW_REGISTERED`) |
| POST | `/events/{eventId}/publish` | Move draft to published | same | – | 200 `EventDetail` | 403, 404, 409 `CONFLICT` (invalid state or time) |
| POST | `/events/{eventId}/cancel` | Cancel event | same | `{reason?}` | 200 `EventDetail` | 403, 404, 409 (already cancelled) |
| POST | `/events/{eventId}/complete` | Mark finished (optional) | same | – | 200 `EventDetail` | 403, 409 |

`EventSummary`: `{id, title, slug, club:{id,name,slug}, location, startAt, endAt, imageUrl, capacity, seatsLeft, status}`.
`EventDetail`: summary plus `description, registrationOpenAt, registrationCloseAt, confirmedCount, myRegistration` (null unless STUDENT has one), `clubOrganizerIds` not exposed.

Rules:
- `capacity` cannot drop below `confirmed_count` (`409 CAPACITY_BELOW_REGISTERED`).
- `startAt` must be in the future to publish.
- Publishing a `DRAFT` sets `status='PUBLISHED'`. Cancelling sets `status='CANCELLED'` and keeps registrations for the record.
- Admin can act on any event.

## 5. Registrations (student)

| Method | Path | Purpose | Role | Request | Response | Errors |
| --- | --- | --- | --- | --- | --- | --- |
| POST | `/events/{eventId}/registrations` | Register | STUDENT | – | 201 `RegistrationDetail` | 401, 403 (org/admin account cannot register? allowed; admin blocked), 404, 409 `EVENT_FULL`/`ALREADY_REGISTERED`/`REGISTRATION_CLOSED`/`EVENT_NOT_PUBLISHED` |
| DELETE | `/registrations/{registrationId}` | Cancel own registration | STUDENT owner | – | 200 `RegistrationDetail` (status CANCELLED) | 401, 403, 404, 409 `CANCELLATION_CLOSED` |
| GET | `/me/registrations` | My registrations | STUDENT | `?status=upcoming|past|cancelled&page=&size=` | 200 `PageResponse<RegistrationDetail>` | 401 |
| GET | `/registrations/{registrationId}` | One registration (ticket page) | owner, event organizer, or ADMIN | – | 200 `RegistrationDetail` | 401, 403, 404 |
| GET | `/events/{eventId}/registrations` | Participant list | ORGANIZER of event's club or ADMIN | `?q=&attended=true|false&page=&size=` | 200 `PageResponse<Participant>` | 403, 404 |

`RegistrationDetail`:
```json
{
  "id": "uuid",
  "status": "CONFIRMED",
  "registeredAt": "2026-12-01T10:00:00Z",
  "cancelledAt": null,
  "event": { "id": "...", "title": "...", "startAt": "...", "endAt": "...", "location": "...", "clubName": "..." },
  "attended": false,
  "checkedInAt": null
}
```
`Participant`: `{registrationId, student:{id, fullName, studentNumber}, registeredAt, attended, checkedInAt}`. Email is shown to organizers only, never on public pages.

Registration rules:
- Event must be `PUBLISHED`.
- `now()` between `registration_open_at` and `registration_close_at`.
- Event not started.
- Capacity available (atomic update).
- One confirmed registration per student per event.
- Cancel allowed only before `start_at`.
- Admin accounts cannot register (keeps stats clean). Organizer can register as a student.

## 6. Tickets and check-in

| Method | Path | Purpose | Role | Request | Response | Errors |
| --- | --- | --- | --- | --- | --- | --- |
| GET | `/registrations/{registrationId}/ticket` | Get signed QR token | owner | – | 200 `{token, expiresAt, eventId, registrationId}` | 401, 403, 404, 409 `CONFLICT` (cancelled/not confirmed) |
| POST | `/events/{eventId}/check-ins` | Check in one ticket | ORGANIZER of event's club or ADMIN | `{token}` or `{code}` | 200 `{participant, alreadyAttended:false, stats}` | 400 `INVALID_TICKET`, 403, 404, 409 `ALREADY_CHECKED_IN`, 410 `TICKET_EXPIRED` |
| GET | `/events/{eventId}/attendance` | Attendance list | ORGANIZER or ADMIN | `?q=&page=&size=` | 200 `PageResponse<Participant>` | 403, 404 |
| GET | `/events/{eventId}/attendance/stats` | Counts | ORGANIZER or ADMIN | – | 200 `{capacity, registered, attended, attendanceRate}` | 403, 404 |

Check-in rules:
- Token signature and `exp` must pass.
- Token `eid` must equal path `eventId`.
- Registration must be `CONFIRMED`; event must be `PUBLISHED` or `COMPLETED` (allow late marking in a window).
- Check-in window: from 2 hours before `start_at` to 2 hours after `end_at` (configurable).
- Duplicate check-in returns `409` with the original check-in time and does not change data.
- `{code}` is a manual fallback: the student reads the short code in the app (last 8 chars of the registration UUID, uppercase). The API still resolves it to the same registration and applies the same rules. Code lookup is scoped to the event to stop guessing across events.

## 7. Organizer dashboard

| Method | Path | Purpose | Role | Response |
| --- | --- | --- | --- | --- |
| GET | `/organizer/summary` | Totals for my clubs | ORGANIZER | 200 `{clubs:[{id,name,eventCount,upcomingCount,registeredTotal,attendedTotal}]}` |
| GET | `/organizer/events` | My events across clubs | ORGANIZER | 200 `PageResponse<EventWithStats>` |

`EventWithStats`: `{id, title, status, startAt, capacity, registered, attended, seatsLeft}`.

## 8. Admin

| Method | Path | Purpose | Role | Request / Query | Response |
| --- | --- | --- | --- | --- | --- |
| GET | `/admin/users` | List users | ADMIN | `?q=&role=&active=&page=&size=` | 200 `PageResponse<AdminUser>` |
| PATCH | `/admin/users/{userId}` | Activate/deactivate | ADMIN | `{isActive}` | 200 `AdminUser` |
| GET | `/admin/clubs` | All clubs with counts | ADMIN | `?q=&status=&page=&size=` | 200 `PageResponse<AdminClub>` |
| GET | `/admin/events` | All events | ADMIN | `?status=&clubId=&page=&size=` | 200 `PageResponse<EventDetail>` |
| GET | `/admin/summary` | Platform totals | ADMIN | – | 200 `{users, clubs, events, publishedEvents, registrations}` |

`AdminUser`: `{id, fullName, email, role, isActive, createdAt, clubMemberships:[{clubId, clubName, memberRole}]}`.
No endpoint returns password hashes, refresh tokens, or full QR tokens of other students.

## 9. Request examples

### Register for an event
```http
POST /api/v1/events/7f0c.../registrations
Authorization: Bearer eyJ...
```
```http
201 Created
```
```json
{
  "id": "b3a8...",
  "status": "CONFIRMED",
  "registeredAt": "2026-12-12T09:15:00Z",
  "event": { "id": "7f0c...", "title": "Hacknight 2.0", "startAt": "2026-12-20T14:00:00Z", "endAt": "2026-12-20T20:00:00Z", "location": "CS Block, Room 204", "clubName": "Coding Club" },
  "attended": false
}
```

### Check in
```http
POST /api/v1/events/7f0c.../check-ins
Authorization: Bearer <organizer token>
Content-Type: application/json

{ "token": "eyJhbGciOiJFZERTQSIsInR5cCI6IkpXVCJ9..." }
```
```json
{
  "participant": { "registrationId": "b3a8...", "student": { "id": "…", "fullName": "Aarav Sharma", "studentNumber": "21CS1042" }, "attended": true, "checkedInAt": "2026-12-20T14:03:12Z" },
  "alreadyAttended": false,
  "stats": { "capacity": 100, "registered": 64, "attended": 41, "attendanceRate": 0.64 }
}
```

## 10. Versioning and change rules

- Path version `/api/v1`; breaking changes go to `/api/v2`.
- Additive changes (new optional field, new endpoint) stay in v1.
- `code` values are stable; the frontend switches on `code`, not on `title` or `detail`.
- Deprecations are announced in `docs/` before removal.
