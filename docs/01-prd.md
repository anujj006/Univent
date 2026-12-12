# univent — Product Requirements Document

## 1. Objective

Give college clubs one place to publish events and track who attends, and give students one place to find events and keep their tickets.

The build must be small enough for one developer, and strong enough to show good engineering: correct access control, safe concurrency, and a clean API.

## 2. Problem statement

Today clubs advertise events on chat groups and posters. Registration is a shared spreadsheet or a Google Form. Problems follow:

- Students do not know what is happening on campus.
- Organizers cannot tell who will attend, and cannot stop overbooking.
- Attendance is marked on paper, so statistics are lost.
- Nobody can prove a ticket is real.

univent replaces the form, the spreadsheet and the paper list with one system.

## 3. Target users

| User | Description | Main need |
| --- | --- | --- |
| Student | Any enrolled student with a college email | Find events, register fast, keep a ticket |
| Club organizer | A student assigned to one or more clubs | Manage events and know who comes |
| Admin | Faculty or platform owner | Control clubs, organizers and bad content |

## 4. User stories

### Student
- As a student, I can create an account and log in, so my registrations belong to me.
- As a student, I can browse published events, so I can find something to attend.
- As a student, I can search by title and filter by club and date, so I find events quickly.
- As a student, I can open an event and see time, place, club, seats left and description.
- As a student, I can register for an event while seats remain.
- As a student, I can cancel my registration before the event starts.
- As a student, I can see my upcoming and past registrations in one list.
- As a student, I can open my ticket with a QR code and show it at the door.

### Club organizer
- As an organizer, I can see my club's events only.
- As an organizer, I can create a draft event, edit it, publish it, or cancel it.
- As an organizer, I can see the participant list and the seats left.
- As an organizer, I can scan a student's QR ticket and mark them present.
- As an organizer, I can see how many registered students attended.
- As an organizer, I cannot change another club's event, even by guessing its id.

### Admin
- As an admin, I can create a club.
- As an admin, I can assign or remove an organizer for a club.
- As an admin, I can deactivate a user account.
- As an admin, I can cancel any event and suspend a club.
- As an admin, I can see platform totals: users, clubs, events, registrations.

## 5. Functional requirements

Numbering is used later by tests.

| ID | Requirement |
| --- | --- |
| FR-01 | A user signs up with name, email, password. Email is unique. |
| FR-02 | A user logs in and gets an access token and a refresh token. |
| FR-03 | The API returns the current user with role and club memberships. |
| FR-04 | Roles: `STUDENT`, `ADMIN`. Club access comes from club membership, not from a global role. |
| FR-05 | An admin creates a club and assigns organizers to it. |
| FR-06 | An organizer creates an event in `DRAFT` state. |
| FR-07 | Only the event's club organizers or an admin can edit, publish or cancel the event. |
| FR-08 | Published events appear in the public list and detail page. Draft and cancelled events do not. |
| FR-09 | Public list supports search by title, filter by club, filter by date range, pagination. |
| FR-10 | A student registers for a published event with seats left. |
| FR-11 | A student cannot hold two confirmed registrations for the same event. |
| FR-12 | Registration never exceeds capacity, even with parallel requests. |
| FR-13 | A student cancels a registration before the event start time. The seat returns. |
| FR-14 | A cancelled event takes no new registrations and its tickets do not check in. |
| FR-15 | Each confirmed registration has one QR ticket. The QR holds no personal data. |
| FR-16 | An organizer checks in a ticket once. A second check-in is rejected. |
| FR-17 | Check-in is allowed only for the organizer's own event, and only inside the check-in window. |
| FR-18 | Student dashboard lists upcoming and past registrations. |
| FR-19 | Organizer dashboard lists events with counts: registered, present, seats left. |
| FR-20 | Admin dashboard lists users, clubs and events with simple totals. |
| FR-21 | All input is validated on the server. Frontend validation is a convenience only. |
| FR-22 | All errors use one JSON error shape. |
| FR-23 | Passwords are stored only as a strong hash. |
| FR-24 | A user cannot act with a role or user id sent by the client. |

## 6. Non-functional requirements

| Area | Requirement |
| --- | --- |
| Performance | Public event list answers in under 300 ms at p95 with 5k events; a registration completes in under 500 ms. |
| Correctness | Capacity and duplicate rules hold under concurrent requests (tested). |
| Security | JWT access token 15 minutes; refresh token rotates; passwords hashed with BCrypt cost 12. |
| Privacy | QR payload contains no name, email or student id. Public API never returns password hashes or other students' emails. |
| Usability | Every list has loading, empty and error states. Mobile widths from 360 px work for students and scanning. |
| Accessibility | Keyboard reachable forms, labels on inputs, contrast from shadcn/ui defaults. |
| Maintainability | Layered backend, one module per domain, Flyway-only schema, no `ddl-auto`. |
| Portability | All config through environment variables; runs locally against Neon. |
| Observability | Health endpoint; structured logs with request id; no secrets in logs. |

## 7. MVP scope

### Essential (must ship)
1. Auth with register, login, refresh, logout, `me`.
2. Club creation by admin, organizer assignment.
3. Event create, edit, publish, cancel.
4. Public event list with search and filters, event detail page.
5. Student register and cancel.
6. Capacity and duplicate protection in the database.
7. Signed QR ticket, ticket page.
8. Organizer check-in by QR or by pasted ticket code, attendance list.
9. Three dashboards with real data.
10. Consistent error format and server-side validation.

### Simplified in the MVP
| Feature | Simple version | Not in MVP |
| --- | --- | --- |
| Search | `ILIKE` on title plus club/date filters | Full text ranking, typo tolerance |
| Poster image | Optional `imageUrl` text field (external link) | File upload and storage |
| Notifications | In-app lists only | Email, push |
| Attendance stats | Counts and percentage per event | Charts over time, export |
| Organizer assignment | Admin assigns by email | Invite flow with accept/decline |
| Clubs | Single club per event | Joint events between clubs |

### Postponed (future enhancements)
- Waitlist with automatic promotion when a seat frees.
- Email or calendar (`.ics`) tickets, reminders.
- Recurring events and multi-session events.
- Offline check-in with later sync.
- Paid events and refunds.
- Club join requests and student club membership beyond organizers.
- Analytics dashboards, CSV export.
- Push notifications and mobile app.
- Multi-tenant use by several colleges.

## 8. Success measures

- A new student can register for an event in under 2 minutes from the landing page.
- An organizer can publish an event in under 5 minutes.
- A check-in takes under 3 seconds per student.
- No overbooking or duplicate check-in in the concurrency tests.
- All 8 planning documents exist and match the code.

## 9. Risks

| Risk | Impact | Mitigation |
| --- | --- | --- |
| Scope grows | MVP not finished | The postponed list is fixed; new ideas go there |
| Concurrency bug | Overbooking in the demo | Test with parallel requests in M1 of the registration work |
| QR sharing | One ticket used by two people | Single-use attendance row plus short token life |
| Camera permission issues at demo | Check-in fails live | Manual code entry as a fallback path |
| Neon cold start | First request slow | Warm the API before the demo; pool settings tuned |
| Spring Boot 4 differences | Time lost on old tutorials | Pin versions; use the 4.2 starter names |
