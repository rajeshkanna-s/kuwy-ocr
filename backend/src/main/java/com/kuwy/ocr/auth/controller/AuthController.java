package com.kuwy.ocr.auth.controller;

import com.kuwy.ocr.auth.dto.*;
import com.kuwy.ocr.auth.service.AuthService;
import com.kuwy.ocr.auth.service.JwtTokenService;
import com.kuwy.ocr.security.SecuritySanitizer;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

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
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest request, HttpServletRequest httpRequest) {
        String clientIp = SecuritySanitizer.resolveTrustedClientIp(httpRequest);
        AuthResponse response = authService.login(request, clientIp);
        return ResponseEntity.ok(response);
    }

    @PostMapping("/logout")
    @Operation(summary = "Revoke current Bearer token")
    public ResponseEntity<Map<String, Object>> logout(@RequestHeader(value = "Authorization", required = false) String authHeader) {
        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        String token = authHeader.substring(7).trim();
        authService.logout(token);
        return ResponseEntity.ok(Map.of("message", "Signed out successfully"));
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

    @PostMapping("/verify-otp")
    @Operation(summary = "Verify 6-digit email OTP code for a @kuwy.in account")
    public ResponseEntity<Map<String, Object>> verifyOtp(@RequestBody Map<String, String> payload) {
        return ResponseEntity.ok(authService.verifyEmailOtp(payload.get("email"), payload.get("otp")));
    }

    @PostMapping("/resend-otp")
    @Operation(summary = "Resend 6-digit email verification OTP code")
    public ResponseEntity<Map<String, Object>> resendOtp(@RequestBody Map<String, String> payload) {
        return ResponseEntity.ok(authService.resendVerificationOtp(payload.get("email")));
    }

    @PostMapping("/forgot-password")
    @Operation(summary = "Request a 6-digit password reset OTP for a @kuwy.in email address")
    public ResponseEntity<Map<String, Object>> forgotPassword(@RequestBody Map<String, String> payload) {
        return ResponseEntity.ok(authService.initiateForgotPassword(payload.get("email")));
    }

    @PostMapping("/reset-password")
    @Operation(summary = "Reset password using 6-digit OTP sent to @kuwy.in email")
    public ResponseEntity<Map<String, Object>> resetPassword(@RequestBody Map<String, String> payload) {
        String otpOrCode = payload.get("otp") != null ? payload.get("otp") : payload.get("code");
        String newPwd = payload.get("newPassword");
        String confirmPwd = payload.get("confirmPassword") != null ? payload.get("confirmPassword") : newPwd;
        return ResponseEntity.ok(authService.resetPasswordWithOtp(
                payload.get("email"),
                otpOrCode,
                newPwd,
                confirmPwd
        ));
    }

    @PostMapping("/change-password")
    @Operation(summary = "Change password for the currently authenticated user")
    public ResponseEntity<Map<String, Object>> changePassword(
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @RequestBody Map<String, String> payload) {
        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        String token = authHeader.substring(7).trim();
        String newPwd = payload.get("newPassword");
        String confirmPwd = payload.get("confirmPassword") != null ? payload.get("confirmPassword") : newPwd;
        return ResponseEntity.ok(authService.changePassword(
                token,
                payload.get("currentPassword"),
                newPwd,
                confirmPwd
        ));
    }

}

