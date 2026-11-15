package com.kuwy.ocr.auth.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LoginRequest {

    @NotBlank(message = "Email is required")
    @Email(message = "Invalid email format")
    @Pattern(
            regexp = "^[A-Za-z0-9._%+\\-]+@kuwy\\.in$",
            flags = Pattern.Flag.CASE_INSENSITIVE,
            message = "Only official @kuwy.in email addresses are allowed"
    )
    private String email;

    @NotBlank(message = "Password is required")
    private String password;
}

