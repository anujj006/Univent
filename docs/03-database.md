# univent — Database Design

PostgreSQL 17 on Neon. Schema is created and changed only by Flyway migrations (`backend/src/main/resources/db/migration/V1__init.sql`, ...). `spring.jpa.hibernate.ddl-auto=validate`.

Conventions:
- Primary keys are UUIDs (`uuid`, generated with `gen_random_uuid()` or by the app with UUID v7).
- Times are `timestamptz`. The API sends ISO-8601 UTC.
- `created_at timestamptz not null default now()`, `updated_at timestamptz not null default now()` on mutable tables.
- Text columns that hold enums use `varchar` with a `CHECK`, because adding a value to a Postgres `ENUM` is a migration with more friction.
- Email is stored lowercase. The app lowercases it before insert and lookup.

## 1. Tables

### 1.1 `users`
| Column | Type | Constraints |
| --- | --- | --- |
| `id` | uuid | PK, default `gen_random_uuid()` |
| `email` | varchar(255) | not null, unique, stored lowercase |
| `password_hash` | varchar(100) | not null (BCrypt is 60 chars) |
| `full_name` | varchar(120) | not null |
| `role` | varchar(20) | not null, `CHECK (role IN ('STUDENT','ADMIN'))`, default `STUDENT` |
| `student_number` | varchar(40) | nullable, unique when present |
| `is_active` | boolean | not null default true |
| `created_at` | timestamptz | not null default now() |
| `updated_at` | timestamptz | not null default now() |

Indexes: `ux_users_email` (unique), `ux_users_student_number` (unique, `WHERE student_number IS NOT NULL`).

Note: `CLUB_ORGANIZER` is **not** a user role. Organizer rights come from `club_members`. This stops a stale global role from granting access to a club.

### 1.2 `clubs`
| Column | Type | Constraints |
| --- | --- | --- |
| `id` | uuid | PK |
| `name` | varchar(120) | not null, unique |
| `slug` | varchar(140) | not null, unique, `CHECK (slug ~ '^[a-z0-9-]+$')` |
| `description` | text | nullable |
| `logo_url` | varchar(500) | nullable |
| `status` | varchar(20) | not null, `CHECK (status IN ('ACTIVE','SUSPENDED','ARCHIVED'))`, default `ACTIVE` |
| `created_by` | uuid | not null, FK → `users(id)` |
| `created_at` | timestamptz | not null default now() |
| `updated_at` | timestamptz | not null default now() |

Indexes: unique on `name`, unique on `slug`, `ix_clubs_status`.

### 1.3 `club_members`
| Column | Type | Constraints |
| --- | --- | --- |
| `id` | uuid | PK |
| `club_id` | uuid | not null, FK → `clubs(id)` ON DELETE CASCADE |
| `user_id` | uuid | not null, FK → `users(id)` ON DELETE CASCADE |
| `member_role` | varchar(20) | not null, `CHECK (member_role IN ('OWNER','ORGANIZER'))` |
| `created_at` | timestamptz | not null default now() |

Constraints: `UNIQUE (club_id, user_id)` (one membership row per user per club), index `ix_club_members_user`.
Rule: the app keeps at most one `OWNER` per club, but the database does not need to enforce it for the MVP. Admin endpoints assign and remove `ORGANIZER`; `OWNER` is set when a club is created.

### 1.4 `events`
| Column | Type | Constraints |
| --- | --- | --- |
| `id` | uuid | PK |
| `club_id` | uuid | not null, FK → `clubs(id)` |
| `title` | varchar(160) | not null |
| `slug` | varchar(180) | not null |
| `description` | text | nullable |
| `location` | varchar(200) | not null |
| `image_url` | varchar(500) | nullable |
| `start_at` | timestamptz | not null |
| `end_at` | timestamptz | not null, `CHECK (end_at > start_at)` |
| `registration_open_at` | timestamptz | not null default now() |
| `registration_close_at` | timestamptz | not null, `CHECK (registration_close_at <= start_at)` |
| `capacity` | integer | not null, `CHECK (capacity > 0 AND capacity <= 100000)` |
| `confirmed_count` | integer | not null default 0, `CHECK (confirmed_count >= 0 AND confirmed_count <= capacity)` |
| `status` | varchar(20) | not null, `CHECK (status IN ('DRAFT','PUBLISHED','CANCELLED','COMPLETED'))`, default `DRAFT` |
| `cancelled_reason` | varchar(300) | nullable |
| `created_by` | uuid | not null, FK → `users(id)` |
| `created_at` | timestamptz | not null default now() |
| `updated_at` | timestamptz | not null default now() |

Constraints and indexes:
- `UNIQUE (club_id, slug)`.
- `ix_events_status_start` on `(status, start_at)` — the public list.
- `ix_events_club_start` on `(club_id, start_at)` — the organizer list.
- `ix_events_start` on `(start_at)` for date filters.
- Optional for search: `ix_events_title_trgm` using `pg_trgm` on `lower(title)` when the list grows. Until then a plain `ILIKE` with a leading wildcard is acceptable at this size.

`confirmed_count` is a denormalized counter. It exists to make the capacity rule atomic. It is updated only in the registration and cancellation transactions, and the `CHECK` keeps it honest.

### 1.5 `registrations`
| Column | Type | Constraints |
| --- | --- | --- |
| `id` | uuid | PK, also the ticket reference |
| `event_id` | uuid | not null, FK → `events(id)` ON DELETE RESTRICT |
| `student_id` | uuid | not null, FK → `users(id)` |
| `status` | varchar(20) | not null, `CHECK (status IN ('CONFIRMED','CANCELLED'))`, default `CONFIRMED` |
| `registered_at` | timestamptz | not null default now() |
| `cancelled_at` | timestamptz | nullable, `CHECK ((status='CANCELLED') = (cancelled_at IS NOT NULL))` |

Constraints and indexes:
- **`CREATE UNIQUE INDEX ux_reg_active ON registrations (event_id, student_id) WHERE status = 'CONFIRMED';`** — blocks duplicates while still allowing a student to re-register after cancelling.
- `ix_reg_student_status` on `(student_id, status)`.
- `ix_reg_event` on `(event_id, status)`.

### 1.6 `attendance`
| Column | Type | Constraints |
| --- | --- | --- |
| `id` | uuid | PK |
| `registration_id` | uuid | not null, **unique**, FK → `registrations(id)` ON DELETE CASCADE |
| `event_id` | uuid | not null, FK → `events(id)` |
| `checked_in_by` | uuid | not null, FK → `users(id)` |
| `checked_in_at` | timestamptz | not null default now() |
| `method` | varchar(10) | not null, `CHECK (method IN ('QR','MANUAL'))` |

Indexes: `ux_attendance_registration` (unique) does two jobs: it prevents a double check-in, and it gives fast lookups by registration. `ix_attendance_event` on `(event_id, checked_in_at)` for the list and stats.

The unique constraint is the real guard for "scan twice". The service checks first for a friendly message, then relies on the constraint for the race.

### 1.7 `refresh_tokens`
| Column | Type | Constraints |
| --- | --- | --- |
| `id` | uuid | PK |
| `user_id` | uuid | not null, FK → `users(id)` ON DELETE CASCADE |
| `token_hash` | varchar(64) | not null, unique (SHA-256 of the raw token) |
| `family_id` | uuid | not null (rotation family) |
| `expires_at` | timestamptz | not null |
| `revoked_at` | timestamptz | nullable |
| `created_at` | timestamptz | not null default now() |

Indexes: unique on `token_hash`, `ix_refresh_user` on `(user_id)`, `ix_refresh_expires` on `(expires_at)` for cleanup.

### 1.8 `audit_log` (optional, add if time permits)
| Column | Type | Constraints |
| --- | --- | --- |
| `id` | bigserial | PK |
| `actor_user_id` | uuid | nullable, FK → `users(id)` |
| `action` | varchar(60) | not null, e.g. `EVENT_CANCELLED` |
| `entity_type` | varchar(40) | not null |
| `entity_id` | uuid | nullable |
| `metadata` | jsonb | not null default `'{}'` (no PII) |
| `created_at` | timestamptz | not null default now() |

Index: `ix_audit_entity` on `(entity_type, entity_id, created_at desc)`.

## 2. Relationships

- `users` 1 — N `clubs` (creator)
- `users` N — N `clubs` through `club_members`
- `clubs` 1 — N `events`
- `users` 1 — N `events` (creator)
- `events` 1 — N `registrations`
- `users` 1 — N `registrations` (student)
- `registrations` 1 — 0..1 `attendance`
- `users` 1 — N `refresh_tokens`

## 3. ER diagram

```mermaid
erDiagram
  USERS ||--o{ CLUBS : creates
  USERS ||--o{ CLUB_MEMBERS : joins
  CLUBS ||--o{ CLUB_MEMBERS : has
  CLUBS ||--o{ EVENTS : hosts
  USERS ||--o{ EVENTS : creates
  EVENTS ||--o{ REGISTRATIONS : receives
  USERS ||--o{ REGISTRATIONS : makes
  REGISTRATIONS ||--o| ATTENDANCE : proves
  USERS ||--o{ REFRESH_TOKENS : holds

  USERS {
    uuid id PK
    varchar email UK
    varchar password_hash
    varchar full_name
    varchar role
    varchar student_number UK
    boolean is_active
  }
  CLUBS {
    uuid id PK
    varchar name UK
    varchar slug UK
    varchar status
    uuid created_by FK
  }
  CLUB_MEMBERS {
    uuid id PK
    uuid club_id FK
    uuid user_id FK
    varchar member_role
  }
  EVENTS {
    uuid id PK
    uuid club_id FK
    varchar title
    varchar slug
    timestamptz start_at
    timestamptz end_at
    int capacity
    int confirmed_count
    varchar status
    uuid created_by FK
  }
  REGISTRATIONS {
    uuid id PK
    uuid event_id FK
    uuid student_id FK
    varchar status
    timestamptz registered_at
    timestamptz cancelled_at
  }
  ATTENDANCE {
    uuid id PK
    uuid registration_id FK
    uuid event_id FK
    uuid checked_in_by FK
    timestamptz checked_in_at
    varchar method
  }
  REFRESH_TOKENS {
    uuid id PK
    uuid user_id FK
    varchar token_hash UK
    uuid family_id
    timestamptz expires_at
    timestamptz revoked_at
  }
```

## 4. Integrity rules and where they live

| Rule | Enforced by |
| --- | --- |
| No duplicate confirmed registration | Partial unique index `ux_reg_active` |
| No overbooking | Atomic `UPDATE ... WHERE confirmed_count < capacity` + `CHECK (confirmed_count <= capacity)` |
| No double check-in | Unique `attendance.registration_id` |
| End after start | `CHECK (end_at > start_at)` |
| Registration closes by start | `CHECK (registration_close_at <= start_at)` |
| Cancel state consistent | `CHECK ((status='CANCELLED') = (cancelled_at IS NOT NULL))` |
| Unique email | Unique index on `users.email` |
| One membership per club | Unique `(club_id, user_id)` |
| Event ownership | FK `events.club_id` + service check against `club_members` |
| Attendance needs a real registration | FK `attendance.registration_id`, cascade on delete |
| Event with registrations cannot vanish | `ON DELETE RESTRICT` from registrations to events |

## 5. Index and query notes

- Public list: `WHERE status='PUBLISHED' AND start_at >= :from ORDER BY start_at LIMIT ...` uses `ix_events_status_start`.
- Organizer list: `WHERE club_id = :clubId ORDER BY start_at DESC` uses `ix_events_club_start`.
- Student registrations: `WHERE student_id = :id AND status='CONFIRMED'` uses `ix_reg_student_status`, then join `events` for the date split into upcoming and past.
- Event participant list: `WHERE event_id = :id AND status='CONFIRMED'` uses `ix_reg_event`.
- Stats: `COUNT(*)` from registrations plus `COUNT(*)` from attendance for one event. Both are indexed; no extra table in the MVP.
- Cleanup: a scheduled job, or a manual query, deletes refresh tokens where `expires_at < now() - interval '7 days'`.

## 6. Seat counter reconciliation

If a bug or a manual SQL edit desyncs `confirmed_count`, one query repairs it:

```sql
UPDATE events e
SET confirmed_count = sub.c
FROM (SELECT event_id, COUNT(*) AS c
      FROM registrations
      WHERE status = 'CONFIRMED'
      GROUP BY event_id) sub
WHERE e.id = sub.event_id AND e.confirmed_count <> sub.c;
```

Mention this query in the README as an admin repair step. It is not part of normal operation.
