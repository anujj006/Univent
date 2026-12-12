package com.univent.common.error;

import org.springframework.http.HttpStatus;

public enum ErrorCode {
    VALIDATION_FAILED(HttpStatus.BAD_REQUEST, "Validation failed", "validation-failed"),
    BAD_CREDENTIALS(HttpStatus.UNAUTHORIZED, "Bad credentials", "bad-credentials"),
    UNAUTHENTICATED(HttpStatus.UNAUTHORIZED, "Authentication required", "unauthenticated"),
    TOKEN_EXPIRED(HttpStatus.UNAUTHORIZED, "Token expired", "token-expired"),
    FORBIDDEN(HttpStatus.FORBIDDEN, "Forbidden", "forbidden"),
    NOT_FOUND(HttpStatus.NOT_FOUND, "Not found", "not-found"),
    EMAIL_TAKEN(HttpStatus.CONFLICT, "Email already registered", "email-taken"),
    ALREADY_REGISTERED(HttpStatus.CONFLICT, "Already registered", "already-registered"),
    EVENT_FULL(HttpStatus.CONFLICT, "Event is full", "event-full"),
    REGISTRATION_CLOSED(HttpStatus.CONFLICT, "Registration closed", "registration-closed"),
    EVENT_NOT_PUBLISHED(HttpStatus.CONFLICT, "Event not published", "event-not-published"),
    CAPACITY_BELOW_REGISTERED(HttpStatus.CONFLICT, "Capacity below registered", "capacity-below-registered"),
    ALREADY_CHECKED_IN(HttpStatus.CONFLICT, "Already checked in", "already-checked-in"),
    INVALID_TICKET(HttpStatus.BAD_REQUEST, "Invalid ticket", "invalid-ticket"),
    TICKET_EXPIRED(HttpStatus.GONE, "Ticket expired", "ticket-expired"),
    CANCELLATION_CLOSED(HttpStatus.CONFLICT, "Cancellation closed", "cancellation-closed"),
    CONFLICT(HttpStatus.CONFLICT, "Conflict", "conflict"),
    INTERNAL_ERROR(HttpStatus.INTERNAL_SERVER_ERROR, "Internal error", "internal-error");

    private final HttpStatus status;
    private final String title;
    private final String typeSlug;

    ErrorCode(HttpStatus status, String title, String typeSlug) {
        this.status = status;
        this.title = title;
        this.typeSlug = typeSlug;
    }

    public HttpStatus status() {
        return status;
    }

    public String title() {
        return title;
    }

    public String typeSlug() {
        return typeSlug;
    }
}
