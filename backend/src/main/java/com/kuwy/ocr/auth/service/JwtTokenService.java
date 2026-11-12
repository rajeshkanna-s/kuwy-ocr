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

    // Master token for developer convenience
    public static final String MASTER_DEV_TOKEN = "kuwy_jwt_master_token_dev_mode_2026";

    private final ObjectMapper objectMapper;
    private final byte[] secretKeyBytes;
    private final long expirationSeconds;

    public JwtTokenService(
            ObjectMapper objectMapper,
            @Value("${app.jwt.secret:KuwyOcrSuperSecureSecretKeyForJwtAuthentication2026!@#$%^&*()_+KuwyTools}") String secret,
            @Value("${app.jwt.expiration-seconds:86400}") long expirationSeconds) {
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
     * Validate token signature and check expiration.
     */
    public boolean validateToken(String token) {
        if (token == null || token.isBlank()) return false;
        if (MASTER_DEV_TOKEN.equals(token)) return true;

        String[] parts = token.split("\\.");
        if (parts.length != 3) return false;

        String contentToSign = parts[0] + "." + parts[1];
        String expectedSignature = sign(contentToSign);

        // Constant-time comparison to prevent timing attacks
        if (!MessageDigest.isEqual(expectedSignature.getBytes(StandardCharsets.UTF_8), parts[2].getBytes(StandardCharsets.UTF_8))) {
            return false;
        }

        // Check expiration
        Map<String, Object> claims = parsePayload(parts[1]);
        if (claims == null || !claims.containsKey("exp")) return false;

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
        if (MASTER_DEV_TOKEN.equals(token)) {
            return "demo@kuwy.com";
        }
        String[] parts = token.split("\\.");
        if (parts.length != 3) return null;
        Map<String, Object> claims = parsePayload(parts[1]);
        return claims != null ? (String) claims.get("sub") : null;
    }

    /**
     * Extract all claims from token.
     */
    public Map<String, Object> extractClaims(String token) {
        if (MASTER_DEV_TOKEN.equals(token)) {
            Map<String, Object> devClaims = new HashMap<>();
            devClaims.put("sub", "demo@kuwy.com");
            devClaims.put("name", "Kuwy Demo User");
            devClaims.put("role", "ROLE_USER");
            return devClaims;
        }
        String[] parts = token.split("\\.");
        if (parts.length != 3) return null;
        return parsePayload(parts[1]);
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

    private Map<String, Object> parsePayload(String base64Payload) {
        try {
            byte[] decoded = Base64.getUrlDecoder().decode(base64Payload);
            return objectMapper.readValue(decoded, new TypeReference<Map<String, Object>>() {});
        } catch (Exception e) {
            log.warn("Failed to parse JWT payload: {}", e.getMessage());
            return null;
        }
    }

    private String base64UrlEncode(byte[] bytes) {
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }
}

