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
    private Float watermarkXPercent; // 0-100 from left (default 50)
    private Float watermarkYPercent; // 0-100 from bottom (default 50)
    private Float watermarkAngle; // degrees counter-clockwise (default 45)
    private String watermarkColor; // hex e.g. #9ca3af
    private Boolean cropEnabled; // optional crop before watermark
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

    // Edit PDF (Text, Signature Canvas/Stamp, Redaction Blackout Boxes)
    private String customText;
    private Float xPosition;
    private Float yPosition;
    private Integer customFontSize;
    private String textColor; // hex e.g. #000000
    private String textAnnotations; // JSON array: [{"page":1,"text":"...","x":50,"y":700,"fontSize":14,"color":"#000000"}]
    private String signatureDataUrl; // Base64 PNG data URL from interactive signature pad
    private Integer signaturePage; // 1-indexed page for signature (defaults to targetPage)
    private Float signatureX;
    private Float signatureY;
    private Float signatureWidth;
    private Float signatureHeight;
    private Integer targetPage; // 1-indexed page for edit/signature (default 1)
    private String redactionBoxes; // Semicolon-separated "page,x,y,w,h;..." in PDF points or normalized %

    // Organize PDF (supports per-page rotation suffix e.g. "3:90,1:0,2:180,4:0" or "3,1,2,4")
    private String pageOrder; // e.g. "3,1,2,4"

    // Multi-Step PDF Pipeline
    private String pipelineSteps; // e.g. "MERGE,COMPRESS,WATERMARK,PAGE_NUMBERS,PROTECT"

    // HTML to PDF
    private String htmlContent;
}

