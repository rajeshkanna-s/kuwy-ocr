package com.kuwy.ocr.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Contact;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.info.License;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class OpenApiConfig {

    @Bean
    public OpenAPI kuwyOcrOpenApi() {
        return new OpenAPI()
                .info(new Info()
                        .title("Kuwy OCR Document Processing Service API")
                        .description("High-accuracy document text extraction and OCR engine supporting JPG, PNG, PDF, TXT, DOC, and DOCX files with confidence scoring and audit tracking.")
                        .version("1.0.0")
                        .contact(new Contact().name("Kuwy OCR Engineering").email("support@kuwy.com"))
                        .license(new License().name("Apache 2.0")));
    }
}

