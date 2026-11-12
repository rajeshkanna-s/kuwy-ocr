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
public class PdfJobFile {
    private Long id;
    private Long jobId;
    private String fileRole; // INPUT, OUTPUT
    private String originalName;
    private String storedPath;
    private long fileSize;
    private String mimeType;
    private int sortOrder;
    private LocalDateTime createdAt;
}

