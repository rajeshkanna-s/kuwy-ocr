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

    private static final java.util.Set<Character> VALID_PAN_HOLDER_TYPES = java.util.Set.of(
            'P', 'C', 'H', 'F', 'A', 'T', 'B', 'L', 'J', 'G'
    );

    private static final java.util.Set<String> VALID_INDIAN_STATE_CODES = java.util.Set.of(
            "AN", "AP", "AR", "AS", "BR", "CG", "CH", "DD", "DL", "DN",
            "GA", "GJ", "HP", "HR", "JH", "JK", "KA", "KL", "LA", "LD",
            "MH", "ML", "MN", "MP", "MZ", "NL", "OD", "OR", "PB", "PY",
            "RJ", "SK", "TN", "TR", "TS", "TG", "UK", "UA", "UP", "WB", "BH"
    );

    // Verhoeff multiplication table d(j, k)
    private static final int[][] VERHOEFF_D = {
            {0, 1, 2, 3, 4, 5, 6, 7, 8, 9},
            {1, 2, 3, 4, 0, 6, 7, 8, 9, 5},
            {2, 3, 4, 0, 1, 7, 8, 9, 5, 6},
            {3, 4, 0, 1, 2, 8, 9, 5, 6, 7},
            {4, 0, 1, 2, 3, 9, 5, 6, 7, 8},
            {5, 9, 8, 7, 6, 0, 4, 3, 2, 1},
            {6, 5, 9, 8, 7, 1, 0, 4, 3, 2},
            {7, 6, 5, 9, 8, 2, 1, 0, 4, 3},
            {8, 7, 6, 5, 9, 3, 2, 1, 0, 4},
            {9, 8, 7, 6, 5, 4, 3, 2, 1, 0}
    };

    // Verhoeff permutation table p(pos, num)
    private static final int[][] VERHOEFF_P = {
            {0, 1, 2, 3, 4, 5, 6, 7, 8, 9},
            {1, 5, 7, 6, 2, 8, 3, 0, 9, 4},
            {5, 8, 0, 3, 7, 9, 6, 1, 4, 2},
            {8, 9, 1, 6, 0, 4, 3, 5, 2, 7},
            {9, 4, 5, 3, 1, 2, 6, 8, 7, 0},
            {4, 2, 8, 6, 5, 7, 3, 9, 0, 1},
            {2, 7, 9, 3, 8, 0, 6, 4, 1, 5},
            {7, 0, 4, 6, 9, 1, 3, 2, 5, 8}
    };

    /**
     * Validates a 12-digit Aadhaar number using the UIDAI Verhoeff checksum algorithm
     * and checks that the leading digit is 2-9.
     */
    public static boolean isValidVerhoeffAadhaar(String rawAadhaar) {
        if (rawAadhaar == null) return false;
        String digits = rawAadhaar.replaceAll("[\\s\\-]", "");
        if (!digits.matches("^[2-9][0-9]{11}$")) {
            return false;
        }
        int c = 0;
        for (int i = 0; i < digits.length(); i++) {
            int num = digits.charAt(digits.length() - 1 - i) - '0';
            c = VERHOEFF_D[c][VERHOEFF_P[i % 8][num]];
        }
        return c == 0;
    }

    /**
     * Checks whether a PAN string conforms to ITD structure including the 4th-character holder status code.
     */
    public static boolean isValidPanStructure(String rawPan) {
        if (rawPan == null) return false;
        String clean = rawPan.replaceAll("\\s+", "").toUpperCase();
        if (!PAN_STRICT.matcher(clean).matches()) return false;
        return VALID_PAN_HOLDER_TYPES.contains(clean.charAt(3));
    }

    /**
     * Checks whether a DL or RC number starts with a valid 2-letter Indian State/UT RTO code (or BH series).
     */
    public static boolean hasValidIndianStateCode(String rawId) {
        if (rawId == null) return false;
        String clean = rawId.replaceAll("[\\s\\-_/]", "").toUpperCase();
        if (clean.length() < 4) return false;
        if (clean.matches("^[0-9]{2}BH[0-9]{4}[A-Z]{1,2}$")) {
            return true;
        }
        String prefix = clean.substring(0, 2);
        return VALID_INDIAN_STATE_CODES.contains(prefix);
    }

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
        if (f.getId() != null) {
            if (!AADHAR_STRICT.matcher(f.getId().trim()).matches()) {
                w.add("Aadhar number format may be incomplete: '" + f.getId() + "' (expected 12 digits).");
            } else if (!isValidVerhoeffAadhaar(f.getId())) {
                w.add("Aadhaar number '" + f.getId() + "' failed UIDAI Verhoeff checksum or leading-digit validation.");
            }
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
        if (f.getId() != null) {
            String cleanPan = f.getId().trim().toUpperCase().replaceAll("\\s+", "");
            if (!PAN_STRICT.matcher(cleanPan).matches()) {
                w.add("PAN format may be invalid: '" + f.getId() + "' (expected 5 letters, 4 digits, 1 letter).");
            } else if (!isValidPanStructure(cleanPan)) {
                w.add("PAN 4th character '" + cleanPan.charAt(3) + "' is not a standard ITD holder status code (P, C, H, F, A, T, B, L, J, G).");
            }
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
            String clean = f.getId().replaceAll("[\\s\\-]", "").toUpperCase();
            if (!RC_STRICT.matcher(clean).matches() && !clean.matches("^[0-9]{2}BH[0-9]{4}[A-Z]{1,2}$")) {
                w.add("Registration number '" + f.getId() + "' does not match standard state RTO syntax.");
            } else if (!hasValidIndianStateCode(clean)) {
                w.add("Registration number '" + f.getId() + "' does not start with a recognized Indian State/UT RTO code.");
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
        if (f.getId() != null && !hasValidIndianStateCode(f.getId())) {
            w.add("Driving Licence '" + f.getId() + "' does not begin with a recognized Indian State/UT code.");
        }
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

