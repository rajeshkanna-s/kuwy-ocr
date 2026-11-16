package com.kuwy.ocr.auth.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class User {
    private Long id;
    private String name;
    private String email;
    private String mobile;
    private String passwordHash;
    private String role;
    private Boolean isActive;
    private Boolean emailVerified;
    private String otpCodeHash;
    private LocalDateTime otpExpiresAt;
    private String resetTokenHash;
    private LocalDateTime resetExpiresAt;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}

