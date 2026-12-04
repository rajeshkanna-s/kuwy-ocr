package com.kuwy.ocr.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.kuwy.ocr.model.DocumentType;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.List;

/**
 * Standard unified JSON response returned synchronously by all OCR API endpoints.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UnifiedOcrResponse {
    private boolean success;
    private Long id;
    private Long documentId;
    private String uniqueId;
    private String fileName;
    private String fileType;
    private DocumentType documentType;
    private String language;
    private String status;
    private int totalPages;
    private double confidence;
    private boolean requiresReview;
    private List<String> warnings;
    private long processingTimeMs;
    private String processingDuration;
    private ExtractedFieldsDto extractedFields;
    private String extractedText;
    private LocalDateTime createdAt;

    @JsonInclude(JsonInclude.Include.NON_NULL)
    private String errorMessage;
}
