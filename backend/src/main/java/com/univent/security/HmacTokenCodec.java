package com.univent.security;

import com.univent.common.error.ApiException;
import com.univent.common.error.ErrorCode;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Base64;

/**
 * Compact HS256 token codec: header.payload.signature, base64url without padding.
 * Used for access tokens and event tickets. Nothing secret goes into the payload.
 */
public final class HmacTokenCodec {

    private static final Base64.Encoder ENCODER = Base64.getUrlEncoder().withoutPadding();
    private static final Base64.Decoder DECODER = Base64.getUrlDecoder();
    private static final String HEADER =
            ENCODER.encodeToString("{\"alg\":\"HS256\",\"typ\":\"JWT\"}".getBytes(StandardCharsets.UTF_8));

    private HmacTokenCodec() {
    }

    public static String sign(String payload, byte[] secret) {
        String unsigned = HEADER + "." + ENCODER.encodeToString(payload.getBytes(StandardCharsets.UTF_8));
        return unsigned + "." + ENCODER.encodeToString(hmac(unsigned, secret));
    }

    public static String decode(String token, byte[] secret, ErrorCode invalidCode) {
        if (token == null || token.isBlank()) {
            throw new ApiException(invalidCode, "Token is missing.");
        }
        String[] parts = token.split("\\.");
        if (parts.length != 3) {
            throw new ApiException(invalidCode, "Malformed token.");
        }
        byte[] expected = hmac(parts[0] + "." + parts[1], secret);
        byte[] actual;
        try {
            actual = DECODER.decode(parts[2]);
        } catch (IllegalArgumentException ex) {
            throw new ApiException(invalidCode, "Malformed token signature.");
        }
        if (!MessageDigest.isEqual(expected, actual)) {
            throw new ApiException(invalidCode, "Token signature is not valid.");
        }
        String payload;
        try {
            payload = new String(DECODER.decode(parts[1]), StandardCharsets.UTF_8);
        } catch (IllegalArgumentException ex) {
            throw new ApiException(invalidCode, "Malformed token payload.");
        }
        return payload;
    }

    private static byte[] hmac(String data, byte[] secret) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret, "HmacSHA256"));
            return mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
        } catch (Exception ex) {
            throw new IllegalStateException("HMAC-SHA256 is not available", ex);
        }
    }
}
