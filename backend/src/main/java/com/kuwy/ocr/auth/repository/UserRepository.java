package com.kuwy.ocr.auth.repository;

import com.kuwy.ocr.auth.model.User;
import org.springframework.dao.EmptyResultDataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Repository;

import java.sql.PreparedStatement;
import java.sql.Statement;
import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.Optional;

@Repository
public class UserRepository {

    private final JdbcTemplate jdbcTemplate;

    private final RowMapper<User> userRowMapper = (rs, rowNum) -> {
        Boolean emailVerified = true;
        String otpHash = null;
        LocalDateTime otpExp = null;
        String resetHash = null;
        LocalDateTime resetExp = null;
        try {
            emailVerified = rs.getObject("email_verified") != null ? rs.getBoolean("email_verified") : true;
            otpHash = rs.getString("otp_code_hash");
            Timestamp otpTs = rs.getTimestamp("otp_expires_at");
            otpExp = otpTs != null ? otpTs.toLocalDateTime() : null;
            resetHash = rs.getString("reset_token_hash");
            Timestamp resetTs = rs.getTimestamp("reset_expires_at");
            resetExp = resetTs != null ? resetTs.toLocalDateTime() : null;
        } catch (Exception ignored) {
            // Backward-compatible if queried before V7 columns exist in unit test mocks
        }
        return User.builder()
                .id(rs.getLong("id"))
                .name(rs.getString("name"))
                .email(rs.getString("email"))
                .mobile(rs.getString("mobile"))
                .passwordHash(rs.getString("password_hash"))
                .role(rs.getString("role"))
                .isActive(rs.getBoolean("is_active"))
                .emailVerified(emailVerified)
                .otpCodeHash(otpHash)
                .otpExpiresAt(otpExp)
                .resetTokenHash(resetHash)
                .resetExpiresAt(resetExp)
                .createdAt(rs.getTimestamp("created_at") != null ? rs.getTimestamp("created_at").toLocalDateTime() : null)
                .updatedAt(rs.getTimestamp("updated_at") != null ? rs.getTimestamp("updated_at").toLocalDateTime() : null)
                .build();
    };

    public UserRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public User save(User user) {
        String sql = "INSERT INTO users (name, email, mobile, password_hash, role, is_active, created_at, updated_at) " +
                     "VALUES (?, ?, ?, ?, ?, ?, ?, ?)";

        LocalDateTime now = LocalDateTime.now();
        KeyHolder keyHolder = new GeneratedKeyHolder();

        jdbcTemplate.update(connection -> {
            PreparedStatement ps = connection.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS);
            ps.setString(1, user.getName());
            ps.setString(2, user.getEmail().trim().toLowerCase());
            ps.setString(3, user.getMobile());
            ps.setString(4, user.getPasswordHash());
            ps.setString(5, user.getRole() != null ? user.getRole() : "ROLE_USER");
            ps.setBoolean(6, user.getIsActive() != null ? user.getIsActive() : true);
            ps.setTimestamp(7, Timestamp.valueOf(now));
            ps.setTimestamp(8, Timestamp.valueOf(now));
            return ps;
        }, keyHolder);

        if (keyHolder.getKey() != null) {
            user.setId(keyHolder.getKey().longValue());
        }
        user.setCreatedAt(now);
        user.setUpdatedAt(now);
        return user;
    }

    public Optional<User> findByEmail(String email) {
        if (email == null) return Optional.empty();
        String sql = "SELECT * FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1";
        try {
            User user = jdbcTemplate.queryForObject(sql, userRowMapper, email.trim().toLowerCase());
            return Optional.ofNullable(user);
        } catch (EmptyResultDataAccessException e) {
            return Optional.empty();
        }
    }

    public Optional<User> findById(Long id) {
        if (id == null) return Optional.empty();
        String sql = "SELECT * FROM users WHERE id = ? LIMIT 1";
        try {
            User user = jdbcTemplate.queryForObject(sql, userRowMapper, id);
            return Optional.ofNullable(user);
        } catch (EmptyResultDataAccessException e) {
            return Optional.empty();
        }
    }

    public boolean existsByEmail(String email) {
        if (email == null) return false;
        String sql = "SELECT COUNT(*) FROM users WHERE LOWER(email) = LOWER(?)";
        Integer count = jdbcTemplate.queryForObject(sql, Integer.class, email.trim().toLowerCase());
        return count != null && count > 0;
    }

    public java.util.List<User> findAll() {
        return jdbcTemplate.query("SELECT * FROM users ORDER BY id ASC", userRowMapper);
    }

    public void saveOtp(Long userId, String otpHash, LocalDateTime expiresAt, boolean emailVerified) {
        String sql = "UPDATE users SET otp_code_hash = ?, otp_expires_at = ?, email_verified = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?";
        jdbcTemplate.update(sql, otpHash, expiresAt != null ? Timestamp.valueOf(expiresAt) : null, emailVerified, userId);
    }

    public void markEmailVerified(Long userId) {
        String sql = "UPDATE users SET email_verified = TRUE, otp_code_hash = NULL, otp_expires_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?";
        jdbcTemplate.update(sql, userId);
    }

    public void saveResetOtp(Long userId, String resetHash, LocalDateTime expiresAt) {
        String sql = "UPDATE users SET reset_token_hash = ?, reset_expires_at = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?";
        jdbcTemplate.update(sql, resetHash, expiresAt != null ? Timestamp.valueOf(expiresAt) : null, userId);
    }

    public void updatePassword(Long userId, String passwordHash) {
        String sql = "UPDATE users SET password_hash = ?, reset_token_hash = NULL, reset_expires_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?";
        jdbcTemplate.update(sql, passwordHash, userId);
    }

    public void updateActiveStatus(Long userId, boolean isActive) {
        String sql = "UPDATE users SET is_active = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?";
        jdbcTemplate.update(sql, isActive, userId);
    }

    public void updateRole(Long userId, String role) {
        String sql = "UPDATE users SET role = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?";
        jdbcTemplate.update(sql, role, userId);
    }
}

