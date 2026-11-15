package com.kuwy.ocr.pdf.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PdfJobResponse {
    private String jobId;
    private String toolName;
    private String toolDisplayName;
    private String category;
    private String status;
    private int progress;
    private int inputFileCount;
    private long inputFileSize;
    private String inputFileFormattedSize;
    private String outputFileName;
    private long outputFileSize;
    private String outputFileFormattedSize;
    private String downloadUrl;
    private long processingTimeMs;
    private String processingDuration;
    private String errorMessage;
    private LocalDateTime createdAt;
    private LocalDateTime completedAt;

    public static String formatFileSize(long bytes) {
        if (bytes <= 0) return "0 B";
        if (bytes < 1024) return bytes + " B";
        if (bytes < 1024 * 1024) return String.format("%.2f KB", bytes / 1024.0);
        return String.format("%.2f MB", bytes / (1024.0 * 1024.0));
    }
}

