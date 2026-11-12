package com.kuwy.ocr.auth.controller;

import com.kuwy.ocr.auth.dto.*;
import com.kuwy.ocr.auth.service.AuthService;
import com.kuwy.ocr.auth.service.JwtTokenService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/auth")
@Tag(name = "Authentication & User Management", description = "User registration, login, JWT token issuance, and default credentials")
public class AuthController {

    private final AuthService authService;
    private final JwtTokenService jwtTokenService;

    public AuthController(AuthService authService, JwtTokenService jwtTokenService) {
        this.authService = authService;
        this.jwtTokenService = jwtTokenService;
    }

    @PostMapping("/signup")
    @Operation(summary = "Register a new user account with Name, Email, optional Mobile, and Password")
    public ResponseEntity<AuthResponse> signup(@Valid @RequestBody SignUpRequest request) {
        AuthResponse response = authService.register(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @PostMapping("/login")
    @Operation(summary = "Authenticate user with Email & Password to receive JWT Bearer token")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest request) {
        AuthResponse response = authService.login(request);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/me")
    @Operation(summary = "Get currently authenticated user details via Authorization: Bearer <token>")
    public ResponseEntity<UserDto> getProfile(@RequestHeader(value = "Authorization", required = false) String authHeader) {
        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        String token = authHeader.substring(7).trim();
        UserDto profile = authService.getCurrentUser(token);
        return ResponseEntity.ok(profile);
    }

    @GetMapping("/default-credentials")
    @Operation(summary = "Retrieve default demo credentials and testing master JWT token")
    public ResponseEntity<Map<String, Object>> getDefaultCredentials() {
        Map<String, Object> details = new HashMap<>();
        details.put("status", "ACTIVE");
        details.put("defaultUser", Map.of(
                "email", "demo@kuwy.com",
                "password", "Password@123",
                "role", "ROLE_USER"
        ));
        details.put("defaultAdmin", Map.of(
                "email", "admin@kuwy.com",
                "password", "Password@123",
                "role", "ROLE_ADMIN"
        ));
        details.put("masterDevToken", JwtTokenService.MASTER_DEV_TOKEN);
        details.put("tokenHeaderFormat", "Authorization: Bearer <token>");
        details.put("message", "Use demo@kuwy.com / Password@123 at POST /api/v1/auth/login or use masterDevToken directly in Authorization header.");
        return ResponseEntity.ok(details);
    }
}

