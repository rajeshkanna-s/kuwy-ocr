package com.kuwy.ocr.pdf.model;

public enum PdfToolType {
    MERGE("Merge PDF", "Organize", "Combine multiple PDF files into one single document in your chosen order."),
    SPLIT("Split PDF", "Organize", "Separate pages or split ranges from a PDF document into independent files."),
    ROTATE("Rotate PDF", "Organize", "Rotate PDF pages 90, 180, or 270 degrees clockwise."),
    DELETE_PAGES("Remove Pages", "Organize", "Select and delete unwanted pages from your PDF document."),
    EXTRACT_PAGES("Extract Pages", "Organize", "Extract chosen pages from a PDF and create a new document."),
    COMPRESS("Compress PDF", "Optimize", "Reduce PDF file size while maintaining optimal visual document quality."),
    OCR("OCR PDF", "Optimize", "Convert scanned or image-based PDFs into searchable, selectable text."),
    WORD_TO_PDF("Word to PDF", "Convert", "Convert Microsoft Word DOC and DOCX documents into clean PDF files."),
    IMAGES_TO_PDF("Images to PDF", "Convert", "Convert JPG, PNG, and WebP images into a single polished PDF document."),
    PDF_TO_IMAGES("PDF to Images", "Convert", "Extract PDF pages as high-resolution JPG or PNG images."),
    WATERMARK("Add Watermark", "Edit", "Stamp custom text watermarks diagonally across your PDF pages."),
    PAGE_NUMBERS("Page Numbers", "Edit", "Insert professional page numbering at top or bottom positions."),
    PROTECT("Protect PDF", "Security", "Encrypt your PDF with a password to prevent unauthorized access."),
    UNLOCK("Unlock PDF", "Security", "Remove password security from your encrypted PDF documents.");

    private final String displayName;
    private final String category;
    private final String description;

    PdfToolType(String displayName, String category, String description) {
        this.displayName = displayName;
        this.category = category;
        this.description = description;
    }

    public String getDisplayName() {
        return displayName;
    }

    public String getCategory() {
        return category;
    }

    public String getDescription() {
        return description;
    }

    public static PdfToolType fromString(String val) {
        if (val == null || val.isBlank()) return MERGE;
        String clean = val.trim().toUpperCase().replace("-", "_").replace(" ", "_");
        for (PdfToolType t : values()) {
            if (t.name().equalsIgnoreCase(clean) || t.displayName.equalsIgnoreCase(val.trim())) {
                return t;
            }
        }
        return MERGE;
    }
}

