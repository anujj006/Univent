package com.univent.user.dto;

import com.univent.user.User;
import com.univent.user.UserRole;

import java.util.UUID;

public record UserView(UUID id, String fullName, String email, UserRole role) {

    public static UserView from(User user) {
        return new UserView(user.getId(), user.getFullName(), user.getEmail(), user.getRole());
    }
}
