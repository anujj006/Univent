package com.univent.club.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import com.univent.club.ClubStatus;

public final class ClubRequests {

    private ClubRequests() {
    }

    public record Create(
            @NotBlank @Size(max = 120) String name,
            @Size(max = 140) String slug,
            @Size(max = 2000) String description,
            @Size(max = 500) String logoUrl) {
    }

    public record Update(
            @Size(max = 120) String name,
            @Size(max = 2000) String description,
            @Size(max = 500) String logoUrl,
            ClubStatus status) {
    }

    public record AssignOrganizer(@NotBlank @Email @Size(max = 255) String email) {
    }
}
