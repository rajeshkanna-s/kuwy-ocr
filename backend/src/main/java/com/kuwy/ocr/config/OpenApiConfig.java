package com.kuwy.ocr.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Contact;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.info.License;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class OpenApiConfig {

    @Bean
    public OpenAPI kuwyOcrOpenApi() {
        final String securitySchemeName = "BearerAuth";
        return new OpenAPI()
                .info(new Info()
                        .title("Kuwy OCR & PDF Utility Hub API")
                        .description("High-precision KYC Document OCR, iLovePDF-style Processing Hub, and JWT Authentication Platform. Authenticate at /api/v1/auth/login or use demo credentials (demo@kuwy.com / Password@123).")
                        .version("1.0.0")
                        .contact(new Contact().name("Kuwy Engineering").email("support@kuwy.com"))
                        .license(new License().name("Apache 2.0")))
                .addSecurityItem(new SecurityRequirement().addList(securitySchemeName))
                .components(new Components()
                        .addSecuritySchemes(securitySchemeName, new SecurityScheme()
                                .name(securitySchemeName)
                                .type(SecurityScheme.Type.HTTP)
                                .scheme("bearer")
                                .bearerFormat("JWT")
                                .description("Input your JWT token obtained from POST /api/v1/auth/login or use 'kuwy_jwt_master_token_dev_mode_2026'")));
    }
}


