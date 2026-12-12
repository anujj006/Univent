package com.univent.admin;

import com.univent.club.ClubMemberRole;
import com.univent.club.ClubStatus;
import com.univent.user.UserRole;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class AdminDtos {

    private AdminDtos() {
    }

    public record Membership(UUID clubId, String clubName, ClubMemberRole memberRole) {
    }

    public record AdminUser(UUID id, String fullName, String email, UserRole role, boolean isActive,
                            Instant createdAt, List<Membership> clubMemberships) {
    }

    public record AdminClub(UUID id, String name, String slug, ClubStatus status, long eventCount) {
    }

    public record PlatformSummary(long users, long clubs, long events, long publishedEvents, long registrations) {
    }

    public record UpdateUser(boolean isActive) {
    }
}
