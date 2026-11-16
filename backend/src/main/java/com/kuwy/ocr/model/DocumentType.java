package com.kuwy.ocr.model;

public enum DocumentType {
    AUTO("Auto-Detect"),
    AADHAR_CARD("Aadhar Card"),
    PAN_CARD("PAN Card"),
    RC_COPY("RC Copy"),
    VOTER_ID("Voter ID"),
    PASSPORT("Passport"),
    LICENCE_COPY("Licence Copy"),
    INVOICE_BILL("Invoice Bill"),
    DO_COPY("DO Copy"),
    OTHERS("Others");

    private final String displayName;

    DocumentType(String displayName) {
        this.displayName = displayName;
    }

    public String getDisplayName() {
        return displayName;
    }

    public static DocumentType fromString(String value) {
        if (value == null || value.isBlank()) {
            return OTHERS;
        }
        String clean = value.trim().toUpperCase().replace(" ", "_").replace("-", "_");
        for (DocumentType type : values()) {
            if (type.name().equalsIgnoreCase(clean) || type.displayName.equalsIgnoreCase(value.trim())) {
                return type;
            }
        }
        return OTHERS;
    }
}

