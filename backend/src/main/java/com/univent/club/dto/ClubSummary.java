package com.univent.club.dto;

import com.univent.club.Club;
import com.univent.club.ClubStatus;

import java.util.UUID;

public record ClubSummary(UUID id, String name, String slug, String logoUrl, ClubStatus status) {

    public static ClubSummary from(Club club) {
        return new ClubSummary(club.getId(), club.getName(), club.getSlug(), club.getLogoUrl(), club.getStatus());
    }
}
