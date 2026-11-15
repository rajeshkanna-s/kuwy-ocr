package com.kuwy.ocr.pdf.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@JsonIgnoreProperties(ignoreUnknown = true)
public class PdfToolParams {
    private Integer degrees; // 90, 180, 270
    private String pageRanges; // e.g. "1-2, 4"
    private List<Integer> pages; // page numbers (1-indexed)
    private String watermarkText;
    private Float watermarkOpacity;
    private Integer watermarkFontSize;
    private String pageNumberPosition; // BOTTOM_CENTER, BOTTOM_RIGHT, TOP_CENTER
    private String pageNumberFormat; // PAGE_X_OF_Y, PAGE_X
    private String password;
    private String ownerPassword;
    private Integer encryptionBits; // 40, 128, 256
    private String imageFormat; // JPG, PNG
    private Integer dpi; // 150, 300
    private String ocrLanguage; // eng, tam, hin

    // Crop PDF
    private Float cropMarginTop;
    private Float cropMarginBottom;
    private Float cropMarginLeft;
    private Float cropMarginRight;

    // Compress Image
    private Float imageQuality; // 0.1 to 1.0 (default 0.7)

    // Compress PDF
    private String compressionLevel; // LOW, MEDIUM, HIGH
    private Integer compressionPercent; // 10 to 90

    // Edit PDF
    private String customText;
    private Float xPosition;
    private Float yPosition;
    private Integer customFontSize;
    private String textColor; // hex e.g. #000000

    // Organize PDF
    private String pageOrder; // e.g. "3,1,2,4"

    // HTML to PDF
    private String htmlContent;
}

