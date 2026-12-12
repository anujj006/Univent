package com.univent.auth;

import com.univent.user.dto.UserView;

import java.time.Instant;

public record AuthResult(String accessToken, long expiresIn, UserView user, String refreshToken,
                         Instant refreshExpiresAt) {
}
