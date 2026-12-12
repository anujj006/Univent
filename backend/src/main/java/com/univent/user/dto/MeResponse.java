package com.univent.user.dto;

import com.univent.club.ClubMemberRole;
import com.univent.user.UserRole;

import java.util.List;
import java.util.UUID;

public record MeResponse(UUID id, String fullName, String email, UserRole role, List<MembershipView> clubs) {

    public record MembershipView(UUID id, String name, ClubMemberRole memberRole) {
    }
}
