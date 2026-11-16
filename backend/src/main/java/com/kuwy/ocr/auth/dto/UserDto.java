package com.kuwy.ocr.auth.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UserDto {
    private Long id;
    private String name;
    private String email;
    private String mobile;
    private String role;
    private Boolean isActive;
    private Boolean emailVerified;
    private Integer activeSessionCount;
    private Integer activeSessions;
    private String otpDeliveryHint;
    private String devOtpPreview;
    private String devOtpHint;
    private LocalDateTime createdAt;
}

