package com.kuwy.ocr.validator;

import com.kuwy.ocr.dto.ExtractedFieldsDto;
import com.kuwy.ocr.model.DocumentType;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;

@Component
public class DocumentValidator {

    private static final Pattern PAN_STRICT = Pattern.compile("^[A-Z]{5}[0-9]{4}[A-Z]$");
    private static final Pattern AADHAR_STRICT = Pattern.compile("^([0-9]{4}\\s[0-9]{4}\\s[0-9]{4}|[0-9]{12})$");
    private static final Pattern VOTER_STRICT = Pattern.compile("^[A-Z]{3}[0-9]{7}$");
    private static final Pattern PASSPORT_STRICT = Pattern.compile("^[A-Z][0-9]{7}$");
    private static final Pattern RC_STRICT = Pattern.compile("^[A-Z]{2}[0-9]{1,2}[A-Z]{0,3}[0-9]{4}$");
    private static final Pattern DATE_FORMAT = Pattern.compile("^(\\d{2}[/-]\\d{2}[/-]\\d{4}|\\d{4}[/-]\\d{2}[/-]\\d{2})$");

    public ValidationResult validate(ExtractedFieldsDto fields, double averageConfidence) {
        List<String> warnings = new ArrayList<>();
        boolean requiresReview = false;

        // Confidence threshold check
        if (averageConfidence > 0 && averageConfidence < 75.0) {
            warnings.add(String.format("Low OCR confidence detected (%.1f%%). Manual verification recommended.", averageConfidence));
            requiresReview = true;
        }

        if (fields == null) {
            warnings.add("No structured fields could be extracted from this document.");
            return new ValidationResult(true, warnings);
        }

        DocumentType type = fields.getDocumentType() != null ? fields.getDocumentType() : DocumentType.OTHERS;

        // ID presence check
        if (fields.getId() == null || fields.getId().isBlank()) {
            warnings.add("Primary Document ID/Number was not detected.");
            requiresReview = true;
        }

        // Type specific validation rules
        switch (type) {
            case AADHAR_CARD -> validateAadhar(fields, warnings);
            case PAN_CARD -> validatePan(fields, warnings);
            case RC_COPY -> validateRc(fields, warnings);
            case VOTER_ID -> validateVoter(fields, warnings);
            case PASSPORT -> validatePassport(fields, warnings);
            case LICENCE_COPY -> validateLicence(fields, warnings);
            case INVOICE_BILL -> validateInvoice(fields, warnings);
            case DO_COPY -> validateDo(fields, warnings);
            default -> validateGeneric(fields, warnings);
        }

        if (!warnings.isEmpty()) {
            requiresReview = true;
        }

        return new ValidationResult(requiresReview, warnings);
    }

    private void validateAadhar(ExtractedFieldsDto f, List<String> w) {
        if (f.getId() != null && !AADHAR_STRICT.matcher(f.getId().trim()).matches()) {
            w.add("Aadhar number format may be incomplete: '" + f.getId() + "' (expected 12 digits).");
        }
        if (f.getName() == null || f.getName().isBlank()) {
            w.add("Cardholder name was not found.");
        }
        if (f.getDob() == null || f.getDob().isBlank()) {
            w.add("Date of Birth is missing.");
        }
        if (f.getAddress() == null || f.getAddress().isBlank()) {
            w.add("Address line could not be detected (often on the back of card).");
        }
    }

    private void validatePan(ExtractedFieldsDto f, List<String> w) {
        if (f.getId() != null && !PAN_STRICT.matcher(f.getId().trim().toUpperCase()).matches()) {
            w.add("PAN format may be invalid: '" + f.getId() + "' (expected 5 letters, 4 digits, 1 letter).");
        }
        if (f.getName() == null || f.getName().isBlank()) {
            w.add("PAN cardholder name was not found.");
        }
        if (f.getFatherName() == null || f.getFatherName().isBlank()) {
            w.add("Father's name was not found.");
        }
        if (f.getDob() == null || f.getDob().isBlank()) {
            w.add("Date of birth was not found.");
        }
    }

    private void validateRc(ExtractedFieldsDto f, List<String> w) {
        if (f.getId() != null) {
            String clean = f.getId().replaceAll("\\s+", "").toUpperCase();
            if (!RC_STRICT.matcher(clean).matches()) {
                w.add("Registration number '" + f.getId() + "' does not match standard state RTO syntax.");
            }
        }
        if (!f.getExtraFields().containsKey("chassisNumber")) {
            w.add("Chassis/VIN number was not detected.");
        }
        if (!f.getExtraFields().containsKey("engineNumber")) {
            w.add("Engine number was not detected.");
        }
        if (f.getName() == null || f.getName().isBlank()) {
            w.add("Registered owner name was not found.");
        }
    }

    private void validateVoter(ExtractedFieldsDto f, List<String> w) {
        if (f.getId() != null && !VOTER_STRICT.matcher(f.getId().trim().toUpperCase()).matches()) {
            w.add("EPIC number format '" + f.getId() + "' may need review (typically 3 letters + 7 digits).");
        }
        if (f.getName() == null || f.getName().isBlank()) {
            w.add("Elector name was not detected.");
        }
    }

    private void validatePassport(ExtractedFieldsDto f, List<String> w) {
        if (f.getId() != null && !PASSPORT_STRICT.matcher(f.getId().trim().toUpperCase()).matches()) {
            w.add("Passport number '" + f.getId() + "' may need review (typically 1 letter + 7 digits).");
        }
        if (f.getExpiryDate() == null || f.getExpiryDate().isBlank()) {
            w.add("Passport expiry date was not detected.");
        }
        if (f.getName() == null || f.getName().isBlank()) {
            w.add("Passport holder name was not detected.");
        }
    }

    private void validateLicence(ExtractedFieldsDto f, List<String> w) {
        if (f.getName() == null || f.getName().isBlank()) {
            w.add("Driver name was not detected.");
        }
        if (f.getExpiryDate() == null || f.getExpiryDate().isBlank()) {
            w.add("Licence validity / expiry date was not detected.");
        }
    }

    private void validateInvoice(ExtractedFieldsDto f, List<String> w) {
        if (!f.getExtraFields().containsKey("totalAmount")) {
            w.add("Total payable amount could not be confidently identified.");
        }
        if (f.getIssueDate() == null || f.getIssueDate().isBlank()) {
            w.add("Invoice date was not identified.");
        }
    }

    private void validateDo(ExtractedFieldsDto f, List<String> w) {
        if (!f.getExtraFields().containsKey("dealerName")) {
            w.add("Dealership / showroom name was not detected.");
        }
        if (f.getName() == null || f.getName().isBlank()) {
            w.add("Customer / Buyer name was not detected.");
        }
    }

    private void validateGeneric(ExtractedFieldsDto f, List<String> w) {
        if (f.getName() == null && f.getId() == null) {
            w.add("Neither document ID nor holder name could be identified.");
        }
    }

    public static class ValidationResult {
        private final boolean requiresReview;
        private final List<String> warnings;

        public ValidationResult(boolean requiresReview, List<String> warnings) {
            this.requiresReview = requiresReview;
            this.warnings = warnings;
        }

        public boolean isRequiresReview() {
            return requiresReview;
        }

        public List<String> getWarnings() {
            return warnings;
        }
    }
}

