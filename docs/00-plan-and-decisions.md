# univent — Plan and Decisions

Campus Event Management Platform. Working name: **univent**.
This folder holds the plan only. No application code yet.

## 1. Documents

| File | Content |
| --- | --- |
| `01-prd.md` | Product requirements, user stories, MVP scope |
| `02-architecture.md` | System architecture, flows, Mermaid diagrams |
| `03-database.md` | PostgreSQL schema, constraints, indexes, ER diagram |
| `04-api.md` | REST API specification, versioned under `/api/v1` |
| `05-frontend.md` | Routes, pages, components, state, API strategy |
| `06-backend-structure.md` | Spring Boot packages and layer rules |
| `07-security.md` | Passwords, JWT, authorization, QR security, CORS, env |
| `08-testing.md` | Test levels, concurrency tests, edge cases |

## 2. Fixed decisions (from you)

- Frontend: Next.js + TypeScript + Tailwind CSS, shadcn/ui where it helps.
- Backend: Java + Spring Boot + Spring Security + Spring Data JPA + Maven.
- Database: PostgreSQL on Neon (project already linked), Flyway migrations.
- REST API, separate frontend and backend, modular monolith, JWT auth.

## 3. Versions to pin

| Tool | Version | Why |
| --- | --- | --- |
| Java | 21 LTS (or 25 LTS) | Spring Boot 4.2 supports 17–27; 21 is the safe, well-documented choice. |
| Spring Boot | 4.2.x | Current stable line (4.2.0, Nov 2026), OSS support to Dec 2027. |
| Spring Security | 7.2.x | Comes with Boot 4.2. |
| Next.js | 16.x, App Router | Current stable, server rendering for public event pages. |
| PostgreSQL | 17 (Neon default) | Managed by Neon. |
| Flyway | Version managed by Boot 4.2 | Migrations only, no `ddl-auto`. |

Spring Boot 4 notes that change the code you will write:
- Web starter is `spring-boot-starter-webmvc` (`spring-boot-starter-web` is deprecated).
- Jackson 3 is the default JSON mapper (`tools.jackson` package).
- `@MockBean` is removed; tests use `@MockitoBean`.
- `RestTemplate` is deprecated in 4.2; use `RestClient` if you ever call an external API.

Do not mix 3.x tutorials into a 4.2 project without checking package and starter names.

## 4. Additional tools: recommendation and trade-off

Only these are worth adding to the MVP.

| Tool | Purpose | Trade-off | Decision |
| --- | --- | --- | --- |
| TanStack Query | Server state, caching, loading/error states on the frontend | One more concept to learn | **Add** |
| Testcontainers (Postgres) | Real Postgres for concurrency and migration tests | Needs Docker running locally | **Add** (test scope only) |
| springdoc-openapi | Generates OpenAPI docs from controllers | Slight annotation noise | **Add** |
| MapStruct | Compiles entity ↔ DTO mappers | Extra build step, magic in generated code | **Optional**; hand-written mappers are fine at this size |
| ZXing (`com.google.zxing`) | Renders the QR image on the frontend | Use a JS library instead | Keep QR rendering in the browser; backend only signs tokens |
| `html5-qrcode` / `@zxing/browser` | Camera QR scanning for organizers | Camera needs HTTPS or localhost | **Add** (frontend) |
| Bucket4j | Login rate limiting | Extra config, in-memory only for one instance | **Postpone**, simple attempt counter in DB is enough |
| Lombok | Less boilerplate | IDE plugin and annotation processing | Optional; Java records cover DTOs |
| Zustand | Global UI state | TanStack Query already covers server state | **Do not add** unless the UI needs it |
| Docker Compose | Local Postgres for development | You already use Neon | Optional; Testcontainers is enough |
| Playwright | End-to-end tests | Time cost for a solo project | **Postpone** to after the MVP demo |

## 5. Assumptions (change them if wrong)

1. One developer, roughly 6–8 weeks of part-time work for the MVP.
2. Email delivery is not in the MVP. Tickets are shown in the app.
3. No online payments. Events are free.
4. Check-in happens online, on a phone, with the server reachable.
5. One event belongs to exactly one club.
6. A student can register for many events, but only once per event.
7. Admins are created by a seed script or SQL, not by a public sign-up.
8. Neon free tier is the database for development and the demo.

## 6. Build order (milestones)

| Milestone | Result | Exit check |
| --- | --- | --- |
| M0 Skeleton | Next.js app, Spring Boot app, Flyway V1, CI-less local run | `GET /api/v1/health` returns 200; frontend calls it |
| M1 Auth | Register, login, refresh, `/users/me` | A student can log in and reload the page without logging out |
| M2 Clubs | Admin creates club, assigns organizer | Organizer sees only their club in the dashboard |
| M3 Events | CRUD, publish, cancel, public list and detail | A published event appears on the public page |
| M4 Registrations | Register, cancel, capacity, duplicate block | Two parallel requests cannot pass capacity |
| M5 Tickets | Signed QR token, ticket page | QR shows and is stable across reloads |
| M6 Check-in | Scan or paste token, attendance list, stats | Second scan of the same ticket is rejected |
| M7 Dashboards | Student, organizer, admin views with states | Empty, loading and error states exist on each |
| M8 Polish | Validation messages, seed data, README, deploy | Demo flow runs from a fresh browser |

## 7. Open questions for you

1. Timeline: how many weeks, and how many hours per week?
2. Deployment target for the backend (Render, Railway, Fly.io, a college VM)?
3. Do you need email tickets for the demo, or is the in-app ticket enough?
4. Do organizers need more than one organizer per club? (The plan allows it.)
5. Should students see other students on an event? (The plan says no.)
6. Do you want an audit log in the MVP? (The plan lists it as optional.)
