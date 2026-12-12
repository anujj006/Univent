package com.univent.registration.dto;

import com.univent.registration.RegistrationStatus;

import java.time.Instant;
import java.util.UUID;

public final class RegistrationDtos {

    private RegistrationDtos() {
    }

    public record EventRef(UUID id, String title, Instant startAt, Instant endAt, String location, String clubName) {
    }

    public record RegistrationDetail(UUID id, String shortCode, EventRef event, RegistrationStatus status,
                                     Instant registeredAt, Instant cancelledAt, boolean attended, Instant checkedInAt) {
    }

    public record StudentSummary(UUID id, String fullName, String studentNumber) {
    }

    public record Participant(UUID registrationId, StudentSummary student, Instant registeredAt, boolean attended,
                              Instant checkedInAt) {
    }
}
