package com.univent.security;

import com.univent.common.error.ApiException;
import com.univent.common.error.ErrorCode;
import com.univent.common.text.JsonFields;
import com.univent.user.UserRole;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

@Service
public class JwtService {

    private final byte[] secret;
    private final String issuer;
    private final Duration accessTtl;

    public JwtService(@Value("${app.jwt.secret}") String secret,
                      @Value("${app.jwt.issuer}") String issuer,
                      @Value("${app.jwt.access-ttl}") Duration accessTtl) {
        if (secret == null || secret.length() < 32) {
            throw new IllegalStateException("JWT_SECRET must be set and at least 32 characters long.");
        }
        this.secret = secret.getBytes(StandardCharsets.UTF_8);
        this.issuer = issuer;
        this.accessTtl = accessTtl;
    }

    public String issueAccessToken(UUID userId, UserRole role) {
        long issuedAt = Instant.now().getEpochSecond();
        long expiresAt = issuedAt + accessTtl.toSeconds();
        String payload = "{\"iss\":\"" + issuer + "\",\"typ\":\"access\",\"sub\":\"" + userId
                + "\",\"role\":\"" + role.name() + "\",\"iat\":" + issuedAt + ",\"exp\":" + expiresAt + "}";
        return HmacTokenCodec.sign(payload, secret);
    }

    public long accessTtlSeconds() {
        return accessTtl.toSeconds();
    }

    public AccessClaims parseAccessToken(String token) {
        String payload = HmacTokenCodec.decode(token, secret, ErrorCode.UNAUTHENTICATED);
        String subject = JsonFields.stringField(payload, "sub");
        String role = JsonFields.stringField(payload, "role");
        String type = JsonFields.stringField(payload, "typ");
        if (subject == null || role == null || !"access".equals(type)) {
            throw new ApiException(ErrorCode.UNAUTHENTICATED, "Access token is not valid.");
        }
        long exp;
        try {
            exp = JsonFields.longField(payload, "exp");
        } catch (RuntimeException ex) {
            throw new ApiException(ErrorCode.UNAUTHENTICATED, "Access token is not valid.");
        }
        if (Instant.now().getEpochSecond() > exp) {
            throw new ApiException(ErrorCode.TOKEN_EXPIRED, "Access token expired.");
        }
        UUID userId;
        UserRole userRole;
        try {
            userId = UUID.fromString(subject);
            userRole = UserRole.valueOf(role);
        } catch (IllegalArgumentException ex) {
            throw new ApiException(ErrorCode.UNAUTHENTICATED, "Access token is not valid.");
        }
        return new AccessClaims(userId, userRole, Instant.ofEpochSecond(exp));
    }

    public record AccessClaims(UUID userId, UserRole role, Instant expiresAt) {
    }
}
