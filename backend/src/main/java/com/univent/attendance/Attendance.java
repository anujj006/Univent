package com.univent.attendance;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "attendance")
public class Attendance {

    @Id
    private UUID id;

    @Column(name = "registration_id", nullable = false)
    private UUID registrationId;

    @Column(name = "event_id", nullable = false)
    private UUID eventId;

    @Column(name = "checked_in_by", nullable = false)
    private UUID checkedInBy;

    @Column(name = "checked_in_at", nullable = false, updatable = false)
    private Instant checkedInAt;

    @Column(nullable = false)
    private String method = "QR";

    protected Attendance() {
    }

    public Attendance(UUID registrationId, UUID eventId, UUID checkedInBy, String method) {
        this.id = UUID.randomUUID();
        this.registrationId = registrationId;
        this.eventId = eventId;
        this.checkedInBy = checkedInBy;
        this.method = method;
    }

    @PrePersist
    void onCreate() {
        if (id == null) {
            id = UUID.randomUUID();
        }
        checkedInAt = Instant.now();
    }

    public UUID getId() {
        return id;
    }

    public UUID getRegistrationId() {
        return registrationId;
    }

    public UUID getEventId() {
        return eventId;
    }

    public UUID getCheckedInBy() {
        return checkedInBy;
    }

    public Instant getCheckedInAt() {
        return checkedInAt;
    }

    public String getMethod() {
        return method;
    }
}
