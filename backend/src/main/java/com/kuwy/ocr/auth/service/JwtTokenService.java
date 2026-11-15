package com.kuwy.ocr.auth.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.kuwy.ocr.auth.model.User;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.Base64;
import java.util.HashMap;
import java.util.Map;

@Service
public class JwtTokenService {

    private static final Logger log = LoggerFactory.getLogger(JwtTokenService.class);
    private static final String HMAC_ALGORITHM = "HmacSHA256";

    private final ObjectMapper objectMapper;
    private final byte[] secretKeyBytes;
    private final long expirationSeconds;

    public JwtTokenService(
            ObjectMapper objectMapper,
            @Value("${app.jwt.secret}") String secret,
            @Value("${app.jwt.expiration-seconds:86400}") long expirationSeconds) {
        if (secret == null || secret.length() < 32) {
            throw new IllegalStateException("JWT_SECRET must be configured with at least 32 characters");
        }
        this.objectMapper = objectMapper;
        this.secretKeyBytes = secret.getBytes(StandardCharsets.UTF_8);
        this.expirationSeconds = expirationSeconds;
    }

    public long getExpirationSeconds() {
        return expirationSeconds;
    }

    /**
     * Generate signed HS256 JWT Token for a User.
     */
    public String generateToken(User user) {
        try {
            long now = Instant.now().getEpochSecond();
            long exp = now + expirationSeconds;

            // Header
            Map<String, Object> header = new HashMap<>();
            header.put("alg", "HS256");
            header.put("typ", "JWT");
            String encodedHeader = base64UrlEncode(objectMapper.writeValueAsString(header).getBytes(StandardCharsets.UTF_8));

            // Payload
            Map<String, Object> payload = new HashMap<>();
            payload.put("sub", user.getEmail());
            payload.put("uid", user.getId());
            payload.put("name", user.getName());
            payload.put("role", user.getRole() != null ? user.getRole() : "ROLE_USER");
            payload.put("iat", now);
            payload.put("exp", exp);
            String encodedPayload = base64UrlEncode(objectMapper.writeValueAsString(payload).getBytes(StandardCharsets.UTF_8));

            // Signature
            String contentToSign = encodedHeader + "." + encodedPayload;
            String signature = sign(contentToSign);

            return contentToSign + "." + signature;
        } catch (Exception e) {
            log.error("Failed to generate JWT token: {}", e.getMessage(), e);
            throw new RuntimeException("Error generating authentication token", e);
        }
    }

    /**
     * Validate token signature and check expiration strictly.
     */
    public boolean validateToken(String token) {
        if (token == null || token.isBlank()) return false;

        String[] parts = token.split("\\.");
        if (parts.length != 3) return false;

        Map<String, Object> header = parseJsonMap(parts[0]);
        if (header == null
                || !"HS256".equals(header.get("alg"))
                || !"JWT".equals(header.get("typ"))) {
            return false;
        }

        String contentToSign = parts[0] + "." + parts[1];
        String expectedSignature = sign(contentToSign);

        // Constant-time comparison to prevent timing attacks
        if (!MessageDigest.isEqual(expectedSignature.getBytes(StandardCharsets.UTF_8), parts[2].getBytes(StandardCharsets.UTF_8))) {
            return false;
        }

        // Check expiration and subject presence
        Map<String, Object> claims = parseJsonMap(parts[1]);
        if (claims == null || !claims.containsKey("exp") || !(claims.get("sub") instanceof String sub) || sub.isBlank()) {
            return false;
        }

        try {
            long exp = ((Number) claims.get("exp")).longValue();
            return Instant.now().getEpochSecond() < exp;
        } catch (Exception e) {
            return false;
        }
    }

    /**
     * Extract email (sub) claim from JWT token.
     */
    public String extractEmail(String token) {
        Map<String, Object> claims = extractClaims(token);
        if (claims == null) return null;
        Object sub = claims.get("sub");
        return sub instanceof String s ? s : null;
    }

    /**
     * Extract all claims from token.
     */
    public Map<String, Object> extractClaims(String token) {
        if (token == null || token.isBlank()) return null;
        String[] parts = token.split("\\.");
        if (parts.length != 3) return null;
        return parseJsonMap(parts[1]);
    }

    private String sign(String content) {
        try {
            Mac mac = Mac.getInstance(HMAC_ALGORITHM);
            mac.init(new SecretKeySpec(secretKeyBytes, HMAC_ALGORITHM));
            byte[] rawHmac = mac.doFinal(content.getBytes(StandardCharsets.UTF_8));
            return base64UrlEncode(rawHmac);
        } catch (Exception e) {
            throw new RuntimeException("HMAC computation failed", e);
        }
    }

    private Map<String, Object> parseJsonMap(String base64Part) {
        try {
            byte[] decoded = Base64.getUrlDecoder().decode(base64Part);
            return objectMapper.readValue(decoded, new TypeReference<Map<String, Object>>() {});
        } catch (Exception e) {
            log.warn("Failed to parse JWT segment: {}", e.getMessage());
            return null;
        }
    }

    private String base64UrlEncode(byte[] bytes) {
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }
}

