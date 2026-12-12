-- univent initial schema
-- Conventions: UUID primary keys, timestamptz, CHECK constraints for enums.

CREATE TABLE users (
    id            uuid PRIMARY KEY,
    email         varchar(255) NOT NULL,
    password_hash varchar(100) NOT NULL,
    full_name     varchar(120) NOT NULL,
    role          varchar(20)  NOT NULL DEFAULT 'STUDENT',
    student_number varchar(40),
    is_active     boolean      NOT NULL DEFAULT true,
    created_at    timestamptz  NOT NULL DEFAULT now(),
    updated_at    timestamptz  NOT NULL DEFAULT now(),
    CONSTRAINT ck_users_role CHECK (role IN ('STUDENT', 'ADMIN'))
);
CREATE UNIQUE INDEX ux_users_email ON users (lower(email));
CREATE UNIQUE INDEX ux_users_student_number ON users (student_number) WHERE student_number IS NOT NULL;

CREATE TABLE clubs (
    id          uuid PRIMARY KEY,
    name        varchar(120) NOT NULL,
    slug        varchar(140) NOT NULL,
    description text,
    logo_url    varchar(500),
    status      varchar(20)  NOT NULL DEFAULT 'ACTIVE',
    created_by  uuid         NOT NULL REFERENCES users (id),
    created_at  timestamptz  NOT NULL DEFAULT now(),
    updated_at  timestamptz  NOT NULL DEFAULT now(),
    CONSTRAINT ck_clubs_status CHECK (status IN ('ACTIVE', 'SUSPENDED', 'ARCHIVED')),
    CONSTRAINT ck_clubs_slug CHECK (slug ~ '^[a-z0-9-]+$')
);
CREATE UNIQUE INDEX ux_clubs_name ON clubs (lower(name));
CREATE UNIQUE INDEX ux_clubs_slug ON clubs (slug);
CREATE INDEX ix_clubs_status ON clubs (status);

CREATE TABLE club_members (
    id          uuid PRIMARY KEY,
    club_id     uuid        NOT NULL REFERENCES clubs (id) ON DELETE CASCADE,
    user_id     uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    member_role varchar(20) NOT NULL DEFAULT 'ORGANIZER',
    created_at  timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT ck_club_members_role CHECK (member_role IN ('OWNER', 'ORGANIZER')),
    CONSTRAINT ux_club_members UNIQUE (club_id, user_id)
);
CREATE INDEX ix_club_members_user ON club_members (user_id);

CREATE TABLE events (
    id                   uuid PRIMARY KEY,
    club_id              uuid         NOT NULL REFERENCES clubs (id),
    title                varchar(160) NOT NULL,
    slug                 varchar(180) NOT NULL,
    description          text,
    location             varchar(200) NOT NULL,
    image_url            varchar(500),
    start_at             timestamptz  NOT NULL,
    end_at               timestamptz  NOT NULL,
    registration_open_at timestamptz  NOT NULL DEFAULT now(),
    registration_close_at timestamptz NOT NULL,
    capacity             integer      NOT NULL,
    confirmed_count      integer      NOT NULL DEFAULT 0,
    status               varchar(20)  NOT NULL DEFAULT 'DRAFT',
    cancelled_reason     varchar(300),
    created_by           uuid         NOT NULL REFERENCES users (id),
    created_at           timestamptz  NOT NULL DEFAULT now(),
    updated_at           timestamptz  NOT NULL DEFAULT now(),
    CONSTRAINT ck_events_status CHECK (status IN ('DRAFT', 'PUBLISHED', 'CANCELLED', 'COMPLETED')),
    CONSTRAINT ck_events_time CHECK (end_at > start_at),
    CONSTRAINT ck_events_reg_close CHECK (registration_close_at <= start_at),
    CONSTRAINT ck_events_capacity CHECK (capacity > 0 AND capacity <= 100000),
    CONSTRAINT ck_events_count CHECK (confirmed_count >= 0 AND confirmed_count <= capacity)
);
CREATE UNIQUE INDEX ux_events_club_slug ON events (club_id, slug);
CREATE INDEX ix_events_status_start ON events (status, start_at);
CREATE INDEX ix_events_club_start ON events (club_id, start_at);
CREATE INDEX ix_events_start ON events (start_at);

CREATE TABLE registrations (
    id            uuid PRIMARY KEY,
    event_id      uuid        NOT NULL REFERENCES events (id) ON DELETE RESTRICT,
    student_id    uuid        NOT NULL REFERENCES users (id),
    status        varchar(20) NOT NULL DEFAULT 'CONFIRMED',
    registered_at timestamptz NOT NULL DEFAULT now(),
    cancelled_at  timestamptz,
    CONSTRAINT ck_registrations_status CHECK (status IN ('CONFIRMED', 'CANCELLED')),
    CONSTRAINT ck_registrations_cancelled CHECK ((status = 'CANCELLED') = (cancelled_at IS NOT NULL))
);
CREATE UNIQUE INDEX ux_reg_active ON registrations (event_id, student_id) WHERE status = 'CONFIRMED';
CREATE INDEX ix_reg_student_status ON registrations (student_id, status);
CREATE INDEX ix_reg_event ON registrations (event_id, status);

CREATE TABLE attendance (
    id              uuid PRIMARY KEY,
    registration_id uuid        NOT NULL UNIQUE REFERENCES registrations (id) ON DELETE CASCADE,
    event_id        uuid        NOT NULL REFERENCES events (id),
    checked_in_by   uuid        NOT NULL REFERENCES users (id),
    checked_in_at   timestamptz NOT NULL DEFAULT now(),
    method          varchar(10) NOT NULL DEFAULT 'QR',
    CONSTRAINT ck_attendance_method CHECK (method IN ('QR', 'MANUAL'))
);
CREATE INDEX ix_attendance_event ON attendance (event_id, checked_in_at);

CREATE TABLE refresh_tokens (
    id         uuid PRIMARY KEY,
    user_id    uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    token_hash varchar(64) NOT NULL UNIQUE,
    family_id  uuid        NOT NULL,
    expires_at timestamptz NOT NULL,
    revoked_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_refresh_user ON refresh_tokens (user_id);
CREATE INDEX ix_refresh_expires ON refresh_tokens (expires_at);
