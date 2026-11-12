package com.kuwy.ocr.auth.service;

import com.kuwy.ocr.auth.dto.*;
import com.kuwy.ocr.auth.model.User;
import com.kuwy.ocr.auth.model.UserToken;
import com.kuwy.ocr.auth.repository.UserRepository;
import com.kuwy.ocr.auth.repository.UserTokenRepository;
import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;

@Service
public class AuthService {

    private static final Logger log = LoggerFactory.getLogger(AuthService.class);

    private final UserRepository userRepository;
    private final UserTokenRepository tokenRepository;
    private final JwtTokenService jwtTokenService;
    private final BCryptPasswordEncoder passwordEncoder = new BCryptPasswordEncoder();

    public AuthService(UserRepository userRepository,
                       UserTokenRepository tokenRepository,
                       JwtTokenService jwtTokenService) {
        this.userRepository = userRepository;
        this.tokenRepository = tokenRepository;
        this.jwtTokenService = jwtTokenService;
    }

    /**
     * Pre-seed default demo accounts on startup.
     */
    @PostConstruct
    public void initDefaultUsers() {
        try {
            // Seed Demo User
            if (!userRepository.existsByEmail("demo@kuwy.com")) {
                User demoUser = User.builder()
                        .name("Kuwy Demo User")
                        .email("demo@kuwy.com")
                        .mobile("+91 9876543210")
                        .passwordHash(passwordEncoder.encode("Password@123"))
                        .role("ROLE_USER")
                        .isActive(true)
                        .build();
                userRepository.save(demoUser);
                log.info("Initialized default user: demo@kuwy.com / Password@123");
            }

            // Seed Admin User
            if (!userRepository.existsByEmail("admin@kuwy.com")) {
                User adminUser = User.builder()
                        .name("Kuwy Administrator")
                        .email("admin@kuwy.com")
                        .mobile("+91 9000000000")
                        .passwordHash(passwordEncoder.encode("Password@123"))
                        .role("ROLE_ADMIN")
                        .isActive(true)
                        .build();
                userRepository.save(adminUser);
                log.info("Initialized default admin: admin@kuwy.com / Password@123");
            }
        } catch (Exception e) {
            log.warn("Could not pre-seed default users: {}", e.getMessage());
        }
    }

    /**
     * Register a new user with email, name, mobile, and password.
     */
    public AuthResponse register(SignUpRequest req) {
        if (!req.getPassword().equals(req.getConfirmPassword())) {
            throw new IllegalArgumentException("Passwords do not match");
        }

        String cleanEmail = req.getEmail().trim().toLowerCase();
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
        String cleanEmail = req.getEmail().trim().toLowerCase();
        User user = userRepository.findByEmail(cleanEmail)
                .orElseThrow(() -> new IllegalArgumentException("Invalid email or password"));

        if (!passwordEncoder.matches(req.getPassword(), user.getPasswordHash())) {
            throw new IllegalArgumentException("Invalid email or password");
        }

        if (Boolean.FALSE.equals(user.getIsActive())) {
            throw new IllegalStateException("Your account has been deactivated. Please contact support.");
        }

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

    /**
     * Get user profile by JWT token.
     */
    public UserDto getCurrentUser(String token) {
        String email = jwtTokenService.extractEmail(token);
        if (email == null) {
            throw new IllegalArgumentException("Invalid token");
        }
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new IllegalArgumentException("User not found: " + email));
        return mapToDto(user);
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

