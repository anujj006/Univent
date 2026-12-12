package com.univent.club.dto;

import com.univent.club.Club;
import com.univent.club.ClubStatus;

import java.time.Instant;
import java.util.UUID;

public record ClubDetail(UUID id, String name, String slug, String logoUrl, ClubStatus status, String description,
                         Instant createdAt, long eventCount) {

    public static ClubDetail from(Club club, long eventCount) {
        return new ClubDetail(club.getId(), club.getName(), club.getSlug(), club.getLogoUrl(), club.getStatus(),
                club.getDescription(), club.getCreatedAt(), eventCount);
    }
}
