package com.univent.security;

import com.univent.user.UserRole;

import java.util.UUID;

public record UserPrincipal(UUID id, String email, UserRole role) {

    public boolean isAdmin() {
        return role == UserRole.ADMIN;
    }
}
