# univent API

Spring Boot 4.2 (Java 21+) backend for the campus event platform. REST API under `/api/v1`, PostgreSQL on Neon, Flyway migrations.

## Run locally

```bash
cd backend
bash run-dev.sh
```

`run-dev.sh` creates `backend/.env` with random JWT and ticket secrets on first run, then loads the Neon
credentials from the repo root `.env.local`. The API listens on `http://localhost:8080`.

Without the script:

```bash
export DATABASE_URL=postgresql://user:pass@host/db     # Neon URL is also accepted with channel_binding
export JWT_SECRET=at-least-32-random-characters
export TICKET_SECRET=at-least-32-random-characters
./mvnw spring-boot:run
```

The `DataSource` is built in `config/DataSourceConfig`, which accepts a Neon libpq URL, a `jdbc:postgresql://`
URL, or separate `spring.datasource.*` settings.

## Environment

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` / `DATABASE_URL_UNPOOLED` / `APP_DATABASE_URL` | Postgres connection URL |
| `JWT_SECRET` | Access token signing key, 32+ chars |
| `TICKET_SECRET` | QR ticket signing key, 32+ chars |
| `APP_CORS_ALLOWED_ORIGINS` | Frontend origins, comma separated, default `http://localhost:3000`. In production, add the deployed frontend origin, for example `https://univent-ifr8.vercel.app` |
| `APP_COOKIE_SECURE` | `true` in production (HTTPS only) |
| `APP_COOKIE_SAME_SITE` | `Lax` by default. Use `None` (with `APP_COOKIE_SECURE=true`) when the frontend and API are on different sites |
| `APP_PORT` | API port, default 8080 |
| `APP_SEED_ENABLED` | Seed accounts and demo data, default true |
| `APP_SEED_DEMO` | Seed clubs and events, default true |
| `APP_SEED_ADMIN_EMAIL`, `APP_SEED_PASSWORD` | Admin login for seeding |

## Seeded data (development only)

| Account | Email | Password |
| --- | --- | --- |
| Admin | `admin@univent.local` | `Passw0rd123` |
| Organizer (owner of Coding Club, Music Society) | `organizer@univent.local` | `Passw0rd123` |
| Student | `student@univent.local` | `Passw0rd123` |

Clubs: Coding Club, Music Society. Four published events with future dates.

## Endpoints

| Area | Endpoints |
| --- | --- |
| Health | `GET /api/v1/health` |
| Auth | `POST /api/v1/auth/register`, `/login`, `/refresh`, `/logout`; `GET /api/v1/users/me` |
| Clubs | `GET /api/v1/clubs`, `GET /clubs/{id}`; admin: `POST /clubs`, `PATCH /clubs/{id}`, `GET/POST/DELETE /clubs/{id}/organizers` |
| Events | `GET /api/v1/events`, `GET /events/{id}`; organizer: `POST /clubs/{id}/events`, `GET /clubs/{id}/events`, `PATCH /events/{id}`, `POST /events/{id}/publish|cancel|complete` |
| Registrations | `POST /events/{id}/registrations`, `DELETE /registrations/{id}`, `GET /me/registrations`, `GET /registrations/{id}`, `GET /events/{id}/registrations` |
| Tickets | `GET /registrations/{id}/ticket` |
| Check-in | `POST /events/{id}/check-ins`, `GET /events/{id}/attendance`, `GET /events/{id}/attendance/stats` |
| Organizer | `GET /api/v1/organizer/summary`, `GET /organizer/events` |
| Admin | `GET /api/v1/admin/summary`, `/admin/users`, `PATCH /admin/users/{id}`, `/admin/clubs`, `/admin/events` |

Full request and response shapes: `../docs/04-api.md`.

## Rules the code enforces

- **No overbooking**: `UPDATE events SET confirmed_count = confirmed_count + 1 ... WHERE confirmed_count < capacity`
  in one transaction, plus a `CHECK (confirmed_count <= capacity)` constraint.
- **No duplicate registration**: partial unique index on `(event_id, student_id) WHERE status = 'CONFIRMED'`.
- **No double check-in**: unique `attendance.registration_id`.
- **Club authorization**: `ClubAccessService` checks `club_members` on every write; the JWT only carries the user id and global role.
- **QR tickets**: HS256 token with registration id, event id and expiry. No personal data.
- **Check-in window**: from 2 hours before start to 2 hours after end (configurable).

## Verify

With the API running:

```bash
node scripts/smoke.mjs             # auth, events, registration, ticket, roles
node scripts/concurrency-check.mjs # capacity race, duplicate scan, stats
```

## Database

Flyway migration `src/main/resources/db/migration/V1__init.sql` creates the schema. Hibernate validates,
never creates. To reset development data, drop the `public` schema in the Neon console and restart the API.
