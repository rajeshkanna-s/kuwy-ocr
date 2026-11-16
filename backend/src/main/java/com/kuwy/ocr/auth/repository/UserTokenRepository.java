package com.kuwy.ocr.auth.repository;

import com.kuwy.ocr.auth.model.UserToken;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.sql.Timestamp;
import java.time.LocalDateTime;

@Repository
public class UserTokenRepository {

    private final JdbcTemplate jdbcTemplate;

    public UserTokenRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public void save(UserToken userToken) {
        String sql = "INSERT INTO user_tokens (user_id, token, token_type, expires_at, revoked, created_at) " +
                     "VALUES (?, ?, ?, ?, ?, ?)";
        jdbcTemplate.update(sql,
                userToken.getUserId(),
                userToken.getToken(),
                userToken.getTokenType() != null ? userToken.getTokenType() : "BEARER",
                Timestamp.valueOf(userToken.getExpiresAt()),
                userToken.getRevoked() != null ? userToken.getRevoked() : false,
                Timestamp.valueOf(LocalDateTime.now())
        );
    }

    public void revokeToken(String token) {
        String sql = "UPDATE user_tokens SET revoked = TRUE WHERE token = ?";
        jdbcTemplate.update(sql, token);
    }

    public boolean isTokenRevoked(String token) {
        if (token == null || token.isBlank()) {
            return true;
        }
        Integer count = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM user_tokens WHERE token = ? AND revoked = TRUE",
                Integer.class,
                token
        );
        return count != null && count > 0;
    }

    public int revokeAllTokensForUser(Long userId) {
        if (userId == null) return 0;
        return jdbcTemplate.update("UPDATE user_tokens SET revoked = TRUE WHERE user_id = ? AND revoked = FALSE", userId);
    }

    public int countActiveTokensForUser(Long userId) {
        if (userId == null) return 0;
        Integer count = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM user_tokens WHERE user_id = ? AND revoked = FALSE AND expires_at > CURRENT_TIMESTAMP",
                Integer.class,
                userId
        );
        return count != null ? count : 0;
    }
}

