package com.univent.auth;

import com.univent.auth.dto.AuthDtos;
import com.univent.common.error.ApiException;
import com.univent.common.error.ErrorCode;
import com.univent.security.JwtService;
import com.univent.user.User;
import com.univent.user.UserRepository;
import com.univent.user.UserRole;
import com.univent.user.dto.UserView;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.UUID;
import java.util.regex.Pattern;

@Service
public class AuthService {

    private static final Pattern PASSWORD_RULE = Pattern.compile("^(?=.*[A-Za-z])(?=.*\\d).{8,72}$");
    private static final SecureRandom RANDOM = new SecureRandom();

    private final UserRepository userRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final Duration refreshTtl;

    public AuthService(UserRepository userRepository, RefreshTokenRepository refreshTokenRepository,
                       PasswordEncoder passwordEncoder, JwtService jwtService,
                       @Value("${app.jwt.refresh-ttl}") Duration refreshTtl) {
        this.userRepository = userRepository;
        this.refreshTokenRepository = refreshTokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.refreshTtl = refreshTtl;
    }

    @Transactional
    public AuthResult register(AuthDtos.RegisterRequest request) {
        String email = normalizeEmail(request.email());
        if (userRepository.existsByEmail(email)) {
            throw new ApiException(ErrorCode.EMAIL_TAKEN, "This email is already registered.");
        }
        if (!PASSWORD_RULE.matcher(request.password()).matches()) {
            throw new ApiException(ErrorCode.VALIDATION_FAILED,
                    "Password must be 8 to 72 characters and contain a letter and a digit.");
        }
        User user = new User(email, passwordEncoder.encode(request.password()), request.fullName().trim(),
                UserRole.STUDENT);
        userRepository.save(user);
        return issue(user);
    }

    @Transactional
    public AuthResult login(AuthDtos.LoginRequest request) {
        User user = userRepository.findByEmail(normalizeEmail(request.email()))
                .orElseThrow(() -> new ApiException(ErrorCode.BAD_CREDENTIALS, "Email or password is not correct."));
        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw new ApiException(ErrorCode.BAD_CREDENTIALS, "Email or password is not correct.");
        }
        if (!user.isActive()) {
            throw new ApiException(ErrorCode.FORBIDDEN, "This account is deactivated.");
        }
        return issue(user);
    }

    @Transactional
    public AuthResult refresh(String rawRefreshToken) {
        if (rawRefreshToken == null || rawRefreshToken.isBlank()) {
            throw new ApiException(ErrorCode.UNAUTHENTICATED, "No refresh token.");
        }
        RefreshToken stored = refreshTokenRepository.findByTokenHash(hash(rawRefreshToken))
                .orElseThrow(() -> new ApiException(ErrorCode.UNAUTHENTICATED, "Refresh token is not valid."));
        if (stored.isRevoked()) {
            // Reuse of a rotated token: assume theft and kill the whole family.
            refreshTokenRepository.revokeFamily(stored.getFamilyId(), Instant.now());
            throw new ApiException(ErrorCode.UNAUTHENTICATED, "Refresh token was revoked. Log in again.");
        }
        if (stored.getExpiresAt().isBefore(Instant.now())) {
            throw new ApiException(ErrorCode.TOKEN_EXPIRED, "Refresh token expired.");
        }
        User user = userRepository.findById(stored.getUserId())
                .filter(User::isActive)
                .orElseThrow(() -> new ApiException(ErrorCode.UNAUTHENTICATED, "Account is not available."));
        stored.revoke();
        refreshTokenRepository.save(stored);
        return issue(user, stored.getFamilyId());
    }

    @Transactional
    public void logout(String rawRefreshToken) {
        if (rawRefreshToken == null || rawRefreshToken.isBlank()) {
            return;
        }
        refreshTokenRepository.findByTokenHash(hash(rawRefreshToken)).ifPresent(token -> {
            token.revoke();
            refreshTokenRepository.save(token);
        });
    }

    public Duration refreshTtl() {
        return refreshTtl;
    }

    private AuthResult issue(User user) {
        return issue(user, UUID.randomUUID());
    }

    private AuthResult issue(User user, UUID familyId) {
        byte[] random = new byte[32];
        RANDOM.nextBytes(random);
        String rawToken = Base64.getUrlEncoder().withoutPadding().encodeToString(random);
        Instant expiresAt = Instant.now().plus(refreshTtl);
        refreshTokenRepository.save(new RefreshToken(user.getId(), hash(rawToken), familyId, expiresAt));
        String accessToken = jwtService.issueAccessToken(user.getId(), user.getRole());
        return new AuthResult(accessToken, jwtService.accessTtlSeconds(), UserView.from(user), rawToken, expiresAt);
    }

    private static String normalizeEmail(String email) {
        return email == null ? "" : email.trim().toLowerCase();
    }

    private static String hash(String raw) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(raw.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 not available", ex);
        }
    }
}
