package com.kuwy.ocr.auth.service;

import com.kuwy.ocr.auth.dto.*;
import com.kuwy.ocr.auth.model.User;
import com.kuwy.ocr.auth.model.UserToken;
import com.kuwy.ocr.auth.repository.UserRepository;
import com.kuwy.ocr.auth.repository.UserTokenRepository;
import com.kuwy.ocr.exception.TooManyRequestsException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.time.LocalDateTime;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Pattern;

@Service
public class AuthService {

    private static final Logger log = LoggerFactory.getLogger(AuthService.class);
    private static final int MAX_LOGIN_FAILURES = 10;
    private static final long LOGIN_WINDOW_SECONDS = 300;
    private static final Pattern KUWY_IN_EMAIL_PATTERN =
            Pattern.compile("^[A-Za-z0-9._%+\\-]+@kuwy\\.in$", Pattern.CASE_INSENSITIVE);

    private final UserRepository userRepository;
    private final UserTokenRepository tokenRepository;
    private final JwtTokenService jwtTokenService;
    private final BCryptPasswordEncoder passwordEncoder = new BCryptPasswordEncoder();
    private final Map<String, Deque<Long>> failedLoginAttempts = new ConcurrentHashMap<>();

    public AuthService(UserRepository userRepository,
                       UserTokenRepository tokenRepository,
                       JwtTokenService jwtTokenService) {
        this.userRepository = userRepository;
        this.tokenRepository = tokenRepository;
        this.jwtTokenService = jwtTokenService;
    }

    public static boolean isAllowedKuwyInEmail(String email) {
        return email != null && KUWY_IN_EMAIL_PATTERN.matcher(email.trim()).matches();
    }

    private void requireKuwyInEmail(String email) {
        if (!isAllowedKuwyInEmail(email)) {
            throw new IllegalArgumentException("Only official @kuwy.in email addresses are allowed for sign-up and login");
        }
    }

    /**
     * Register a new user with email, name, mobile, and password.
     */
    public AuthResponse register(SignUpRequest req) {
        if (req.getEmail() == null || req.getEmail().isBlank()) {
            throw new IllegalArgumentException("Email is required");
        }
        String cleanEmail = req.getEmail().trim().toLowerCase();
        requireKuwyInEmail(cleanEmail);

        if (!req.getPassword().equals(req.getConfirmPassword())) {
            throw new IllegalArgumentException("Passwords do not match");
        }

        if (userRepository.existsByEmail(cleanEmail)) {
            throw new IllegalArgumentException("An account with email " + cleanEmail + " already exists");
        }

        User user = User.builder()
                .name(req.getName().trim())
                .email(cleanEmail)
                .mobile(req.getMobile() != null && !req.getMobile().isBlank() ? req.getMobile().trim() : null)
                .passwordHash(passwordEncoder.encode(req.getPassword()))
                .role("ROLE_USER")
                .isActive(true)
                .build();

        user = userRepository.save(user);

        // Generate JWT token
        String token = jwtTokenService.generateToken(user);

        // Store token record
        UserToken userToken = UserToken.builder()
                .userId(user.getId())
                .token(token)
                .tokenType("BEARER")
                .expiresAt(LocalDateTime.now().plusSeconds(jwtTokenService.getExpirationSeconds()))
                .revoked(false)
                .build();
        tokenRepository.save(userToken);

        return AuthResponse.builder()
                .token(token)
                .tokenType("Bearer")
                .expiresInSeconds(jwtTokenService.getExpirationSeconds())
                .user(mapToDto(user))
                .build();
    }

    /**
     * Sign in existing user with email and password.
     */
    public AuthResponse login(LoginRequest req) {
        return login(req, "direct");
    }

    /**
     * Sign in existing user with email and password with per-IP/account brute-force protection.
     */
    public AuthResponse login(LoginRequest req, String clientIp) {
        if (req.getEmail() == null || req.getEmail().isBlank()) {
            throw new IllegalArgumentException("Email is required");
        }
        String cleanEmail = req.getEmail().trim().toLowerCase();
        requireKuwyInEmail(cleanEmail);

        String rateKey = (clientIp != null ? clientIp : "unknown") + "|" + cleanEmail;
        if (isRateLimited(rateKey)) {
            throw new TooManyRequestsException("Too many failed login attempts. Please wait a few minutes before retrying.");
        }

        User user = userRepository.findByEmail(cleanEmail).orElse(null);
        if (user == null || !passwordEncoder.matches(req.getPassword(), user.getPasswordHash())) {
            recordLoginFailure(rateKey);
            throw new IllegalArgumentException("Invalid email or password");
        }

        if (Boolean.FALSE.equals(user.getIsActive())) {
            throw new SecurityException("Your account has been deactivated. Please contact support.");
        }

        failedLoginAttempts.remove(rateKey);
        String token = jwtTokenService.generateToken(user);

        UserToken userToken = UserToken.builder()
                .userId(user.getId())
                .token(token)
                .tokenType("BEARER")
                .expiresAt(LocalDateTime.now().plusSeconds(jwtTokenService.getExpirationSeconds()))
                .revoked(false)
                .build();
        tokenRepository.save(userToken);

        return AuthResponse.builder()
                .token(token)
                .tokenType("Bearer")
                .expiresInSeconds(jwtTokenService.getExpirationSeconds())
                .user(mapToDto(user))
                .build();
    }

    private boolean isRateLimited(String key) {
        Deque<Long> timestamps = failedLoginAttempts.get(key);
        if (timestamps == null) {
            return false;
        }
        long cutoff = Instant.now().getEpochSecond() - LOGIN_WINDOW_SECONDS;
        synchronized (timestamps) {
            while (!timestamps.isEmpty() && timestamps.peekFirst() < cutoff) {
                timestamps.pollFirst();
            }
            return timestamps.size() >= MAX_LOGIN_FAILURES;
        }
    }

    private void recordLoginFailure(String key) {
        long now = Instant.now().getEpochSecond();
        long cutoff = now - LOGIN_WINDOW_SECONDS;
        Deque<Long> timestamps = failedLoginAttempts.computeIfAbsent(key, k -> new ArrayDeque<>());
        synchronized (timestamps) {
            while (!timestamps.isEmpty() && timestamps.peekFirst() < cutoff) {
                timestamps.pollFirst();
            }
            timestamps.addLast(now);
        }
    }

    /**
     * Get user profile by JWT token after full signature, expiry, and revocation verification.
     */
    public UserDto getCurrentUser(String token) {
        if (!jwtTokenService.validateToken(token) || tokenRepository.isTokenRevoked(token)) {
            throw new SecurityException("Invalid or expired authentication token");
        }
        String email = jwtTokenService.extractEmail(token);
        if (email == null || email.isBlank() || !isAllowedKuwyInEmail(email)) {
            throw new SecurityException("Invalid authentication token");
        }
        User user = userRepository.findByEmail(email.trim().toLowerCase())
                .orElseThrow(() -> new SecurityException("Invalid authentication token"));
        if (Boolean.FALSE.equals(user.getIsActive())) {
            throw new SecurityException("Your account has been deactivated. Please contact support.");
        }
        return mapToDto(user);
    }

    /**
     * Revoke a bearer token on sign-out.
     */
    public void logout(String token) {
        if (token != null && !token.isBlank()) {
            tokenRepository.revokeToken(token);
        }
    }

    public UserDto mapToDto(User user) {
        return UserDto.builder()
                .id(user.getId())
                .name(user.getName())
                .email(user.getEmail())
                .mobile(user.getMobile())
                .role(user.getRole())
                .isActive(user.getIsActive())
                .createdAt(user.getCreatedAt())
                .build();
    }
}

