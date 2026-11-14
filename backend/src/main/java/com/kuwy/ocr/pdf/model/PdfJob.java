package com.kuwy.ocr.pdf.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PdfJob {
    private Long id;
    private String jobUuid;
    private String toolName;
    private String status; // QUEUED, PROCESSING, COMPLETED, FAILED
    private int progress;
    private String source;
    private String ownerEmail;
    private int inputFileCount;
    private String outputFileName;
    private String outputFilePath;
    private long outputFileSize;
    private long processingTimeMs;
    private String parametersJson;
    private String errorMessage;
    private LocalDateTime createdAt;
    private LocalDateTime completedAt;
}

