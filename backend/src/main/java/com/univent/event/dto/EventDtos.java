package com.univent.event.dto;

import com.univent.event.EventStatus;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.UUID;

public final class EventDtos {

    private EventDtos() {
    }

    public record ClubRef(UUID id, String name, String slug) {
    }

    public record EventSummary(UUID id, String title, String slug, ClubRef club, String location, Instant startAt,
                               Instant endAt, String imageUrl, int capacity, int seatsLeft, EventStatus status) {
    }

    public record EventDetail(UUID id, String title, String slug, ClubRef club, String description, String location,
                              String imageUrl, Instant startAt, Instant endAt, Instant registrationOpenAt,
                              Instant registrationCloseAt, int capacity, int confirmedCount, int seatsLeft,
                              EventStatus status, String cancelledReason, UUID myRegistrationId) {
    }

    public record Create(
            @NotBlank @Size(max = 160) String title,
            @Size(max = 5000) String description,
            @NotBlank @Size(max = 200) String location,
            @Size(max = 500) String imageUrl,
            @NotNull Instant startAt,
            @NotNull Instant endAt,
            Instant registrationOpenAt,
            @NotNull Instant registrationCloseAt,
            @NotNull @Min(1) @Max(100000) Integer capacity) {
    }

    public record Update(
            @Size(max = 160) String title,
            @Size(max = 5000) String description,
            @Size(max = 200) String location,
            @Size(max = 500) String imageUrl,
            Instant startAt,
            Instant endAt,
            Instant registrationCloseAt,
            @Min(1) @Max(100000) Integer capacity) {
    }

    public record Cancel(@Size(max = 300) String reason) {
    }

    public record EventWithStats(UUID id, String title, EventStatus status, Instant startAt, int capacity,
                                 long registered, long attended, int seatsLeft) {
    }
}
