package com.kuwy.ocr.extractor;

import com.kuwy.ocr.dto.ExtractedFieldsDto;
import com.kuwy.ocr.model.DocumentType;
import org.springframework.stereotype.Component;

import java.util.HashMap;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Component
public class DocumentFieldParser {

    private static final Pattern DATE_PATTERN = Pattern.compile("\\b(\\d{2}[/-]\\d{2}[/-]\\d{4}|\\d{4}[/-]\\d{2}[/-]\\d{2})\\b");
    private static final Pattern GENDER_PATTERN = Pattern.compile("(?i)\\b(MALE|FEMALE|TRANSGENDER|M|F)\\b");

    // Standard Document Patterns
    private static final Pattern PAN_PATTERN = Pattern.compile("\\b([A-Z]{5}[0-9]{4}[A-Z]{1})\\b");
    private static final Pattern AADHAR_PATTERN = Pattern.compile("\\b([0-9]{4}\\s[0-9]{4}\\s[0-9]{4}|[0-9]{12})\\b");
    private static final Pattern VOTER_PATTERN = Pattern.compile("\\b([A-Z]{3}[0-9]{7}|[A-Z]{2}/[0-9]{2}/[0-9]{3}/[0-9]{6})\\b");
    private static final Pattern PASSPORT_PATTERN = Pattern.compile("\\b([A-Z][0-9]{7})\\b");
    private static final Pattern RC_PATTERN = Pattern.compile("\\b([A-Z]{2}[0-9]{1,2}[A-Z]{0,3}[0-9]{4})\\b");

    // Field Label Patterns (excluding newlines so names don't bleed across lines)
    private static final Pattern NAME_LINE_PATTERN = Pattern.compile("(?i)(?:customer\\s*name|customer|holder\\s*name|holder|borrower\\s*name|borrower|elector'?s?\\s*name|owner\\s*name|owner|given\\s*name|full\\s*name|name)\\s*[:\\-]?\\s*([A-Za-z .]{2,40})");
    private static final Pattern FATHER_PATTERN = Pattern.compile("(?i)(?:father'?s?\\s*name|father|husband|c/o|s/o|d/o|w/o|son\\s*of|daughter\\s*of|wife\\s*of)\\s*[:\\-]?\\s*([A-Za-z .]{2,40})");
    private static final Pattern AMOUNT_PATTERN = Pattern.compile("(?i)(?:total\\s*(?:amount(?:\\s*due)?)?|amount\\s*due|net\\s*payable|subtotal|balance)\\s*[:$€£₹Rs.]*\\s*([0-9,]+(?:\\.[0-9]{2})?)");
    private static final Pattern CHASSIS_PATTERN = Pattern.compile("(?i)(?:chassis\\s*(?:number|num|no)?|vin)[:\\s]*([A-HJ-NPR-Z0-9]{17}|[A-Z0-9]{10,20})");
    private static final Pattern ENGINE_PATTERN = Pattern.compile("(?i)(?:engine\\s*(?:number|num|no)?)[:\\s]*([A-Z0-9\\-_]{6,18})");
    private static final Pattern DL_PATTERN = Pattern.compile("(?i)(?:licence\\s*(?:number|num|no)|license\\s*(?:number|num|no)|dl\\s*(?:number|num|no)|dl)[:\\s]*([A-Z0-9\\-_/ ]{8,25})|\\b([A-Z]{2}[- ]?[0-9]{2}[- ]?[0-9]{11})\\b");
    private static final Pattern INVOICE_NO_PATTERN = Pattern.compile("(?i)(?:invoice\\s*(?:number|num|no|#)|bill\\s*(?:number|num|no|#)|receipt\\s*(?:number|num|no|#))[:\\s]*([A-Z0-9\\-_/]+)");
    private static final Pattern DO_NO_PATTERN = Pattern.compile("(?i)(?:delivery\\s*order\\s*(?:number|num|no|#)|do\\s*(?:number|num|no|#))[:\\s]*([A-Z0-9\\-_/]+)");

    public ExtractedFieldsDto parse(String fullText, DocumentType declaredType) {
        if (fullText == null) fullText = "";

        DocumentType type = declaredType != null && declaredType != DocumentType.OTHERS ? declaredType : detectType(fullText);

        ExtractedFieldsDto fields = new ExtractedFieldsDto();
        fields.setDocumentType(type);
        Map<String, Object> extra = new HashMap<>();

        switch (type) {
            case AADHAR_CARD -> parseAadhar(fullText, fields, extra);
            case PAN_CARD -> parsePan(fullText, fields, extra);
            case RC_COPY -> parseRc(fullText, fields, extra);
            case VOTER_ID -> parseVoter(fullText, fields, extra);
            case PASSPORT -> parsePassport(fullText, fields, extra);
            case LICENCE_COPY -> parseDrivingLicence(fullText, fields, extra);
            case INVOICE_BILL -> parseInvoice(fullText, fields, extra);
            case DO_COPY -> parseDeliveryOrder(fullText, fields, extra);
            default -> parseGeneric(fullText, fields, extra);
        }

        // Split first and last name if name exists
        if (fields.getName() != null && !fields.getName().isBlank()) {
            splitNames(fields);
        }

        fields.setExtraFields(extra);
        return fields;
    }

    private DocumentType detectType(String text) {
        String lower = text.toLowerCase();
        if (lower.contains("aadhar") || lower.contains("uidai") || lower.contains("unique identification") || AADHAR_PATTERN.matcher(text).find()) {
            return DocumentType.AADHAR_CARD;
        }
        if (lower.contains("income tax department") || lower.contains("permanent account number") || PAN_PATTERN.matcher(text).find()) {
            return DocumentType.PAN_CARD;
        }
        if (lower.contains("driving licence") || lower.contains("driver license") || lower.contains("transport department") || DL_PATTERN.matcher(text).find()) {
            return DocumentType.LICENCE_COPY;
        }
        if (lower.contains("election commission") || lower.contains("elector's photo") || lower.contains("epic") || VOTER_PATTERN.matcher(text).find()) {
            return DocumentType.VOTER_ID;
        }
        if (lower.contains("passport") || lower.contains("republic of india") || PASSPORT_PATTERN.matcher(text).find()) {
            return DocumentType.PASSPORT;
        }
        if (lower.contains("registration certificate") || lower.contains("chassis") || lower.contains("engine no") || RC_PATTERN.matcher(text).find()) {
            return DocumentType.RC_COPY;
        }
        if (lower.contains("delivery order") || lower.contains("d.o.") || lower.contains("do copy")) {
            return DocumentType.DO_COPY;
        }
        if (lower.contains("invoice") || lower.contains("tax invoice") || lower.contains("bill of supply")) {
            return DocumentType.INVOICE_BILL;
        }
        return DocumentType.OTHERS;
    }

    private void parseAadhar(String text, ExtractedFieldsDto dto, Map<String, Object> extra) {
        dto.setId(findMatch(AADHAR_PATTERN, text));
        String dob = findMatch(Pattern.compile("(?i)(?:dob|birth|year of birth)[:\\s]*([0-9]{2}[/-][0-9]{2}[/-][0-9]{4}|[0-9]{4})"), text);
        if (dob == null) {
            dob = findMatch(DATE_PATTERN, text);
        }
        dto.setDob(dob);
        dto.setGender(findMatch(GENDER_PATTERN, text));
        dto.setFatherName(findMatch(FATHER_PATTERN, text));
        dto.setName(findMatch(NAME_LINE_PATTERN, text));
        if (dto.getName() == null) {
            String[] lines = text.split("\\r?\\n");
            for (String rawLine : lines) {
                String line = rawLine.trim();
                String upper = line.toUpperCase();
                if (line.matches("^[A-Za-z][A-Za-z .]{3,35}$")
                        && line.contains(" ")
                        && !upper.contains("GOVERNMENT")
                        && !upper.contains("INDIA")
                        && !upper.contains("AADHAAR")
                        && !upper.contains("AADHAR")
                        && !upper.contains("UNIQUE")
                        && !upper.contains("AUTHORITY")
                        && !upper.contains("MALE")
                        && !upper.contains("FEMALE")
                        && !upper.contains("PEHCHAN")) {
                    dto.setName(line);
                    break;
                }
            }
        }
        dto.setAddress(findMatch(Pattern.compile("(?i)(?:address|to)[:\\s]*([^\\n\\r]+)"), text));
    }

    private void parsePan(String text, ExtractedFieldsDto dto, Map<String, Object> extra) {
        dto.setId(findMatch(PAN_PATTERN, text));
        dto.setDob(findMatch(DATE_PATTERN, text));
        dto.setFatherName(findMatch(FATHER_PATTERN, text));
        dto.setName(findMatch(NAME_LINE_PATTERN, text));

        if (dto.getName() == null) {
            // Heuristic for PAN: First line of alphabets below "INCOME TAX DEPARTMENT"
            String[] lines = text.split("\\r?\\n");
            for (int i = 0; i < lines.length; i++) {
                String line = lines[i].trim();
                if (line.matches("^[A-Z\\s.]{4,30}$") && !line.contains("INCOME") && !line.contains("PERMANENT") && !line.contains("INDIA")) {
                    dto.setName(line);
                    if (i + 1 < lines.length && lines[i + 1].trim().matches("^[A-Z\\s.]{4,30}$")) {
                        dto.setFatherName(lines[i + 1].trim());
                    }
                    break;
                }
            }
        }
    }

    private void parseRc(String text, ExtractedFieldsDto dto, Map<String, Object> extra) {
        dto.setId(findMatch(RC_PATTERN, text));
        dto.setName(findMatch(NAME_LINE_PATTERN, text));
        dto.setFatherName(findMatch(FATHER_PATTERN, text));
        dto.setIssueDate(findMatch(Pattern.compile("(?i)(?:reg\\.?\\s*date|registration date)[:\\s]*([0-9]{2}[/-][0-9]{2}[/-][0-9]{4})"), text));
        dto.setDob(dto.getIssueDate());

        String chassis = findMatch(CHASSIS_PATTERN, text);
        if (chassis != null) extra.put("chassisNumber", chassis);
        String engine = findMatch(ENGINE_PATTERN, text);
        if (engine != null) extra.put("engineNumber", engine);

        String model = findMatch(Pattern.compile("(?i)(?:maker\\s*model|model|vehicle class|maker)[:\\s]*([^\\n\\r]+)"), text);
        if (model != null) extra.put("vehicleModel", model);
    }

    private void parseVoter(String text, ExtractedFieldsDto dto, Map<String, Object> extra) {
        dto.setId(findMatch(VOTER_PATTERN, text));
        dto.setName(findMatch(NAME_LINE_PATTERN, text));
        dto.setFatherName(findMatch(FATHER_PATTERN, text));
        dto.setDob(findMatch(DATE_PATTERN, text));
        dto.setGender(findMatch(GENDER_PATTERN, text));
        dto.setAddress(findMatch(Pattern.compile("(?i)(?:address)[:\\s]*([^\\n\\r]+)"), text));
    }

    private void parsePassport(String text, ExtractedFieldsDto dto, Map<String, Object> extra) {
        dto.setId(findMatch(PASSPORT_PATTERN, text));
        String surname = findMatch(Pattern.compile("(?i)(?:surname)[:\\s]*([A-Za-z .]{2,40})"), text);
        String givenName = findMatch(Pattern.compile("(?i)(?:given\\s*name|first\\s*name)[:\\s]*([A-Za-z .]{2,40})"), text);
        if (givenName != null && surname != null) {
            dto.setName(givenName + " " + surname);
            dto.setFirstName(givenName);
            dto.setLastName(surname);
        } else if (givenName != null) {
            dto.setName(givenName);
        } else if (surname != null) {
            dto.setName(surname);
        } else {
            dto.setName(findMatch(NAME_LINE_PATTERN, text));
        }

        dto.setDob(findMatch(Pattern.compile("(?i)(?:date of birth|dob)[:\\s]*([0-9]{2}[/-][0-9]{2}[/-][0-9]{4})"), text));
        dto.setGender(findMatch(GENDER_PATTERN, text));
        dto.setIssueDate(findMatch(Pattern.compile("(?i)(?:date of issue|issued)[:\\s]*([0-9]{2}[/-][0-9]{2}[/-][0-9]{4})"), text));
        dto.setExpiryDate(findMatch(Pattern.compile("(?i)(?:date of expiry|valid until)[:\\s]*([0-9]{2}[/-][0-9]{2}[/-][0-9]{4})"), text));
    }

    private void parseDrivingLicence(String text, ExtractedFieldsDto dto, Map<String, Object> extra) {
        dto.setId(findMatch(DL_PATTERN, text));
        dto.setName(findMatch(NAME_LINE_PATTERN, text));
        dto.setFatherName(findMatch(FATHER_PATTERN, text));
        dto.setDob(findMatch(DATE_PATTERN, text));
        dto.setIssueDate(findMatch(Pattern.compile("(?i)(?:issued|issue date)[:\\s]*([0-9]{2}[/-][0-9]{2}[/-][0-9]{4})"), text));
        dto.setExpiryDate(findMatch(Pattern.compile("(?i)(?:validity|valid till|expiry)[:\\s]*([0-9]{2}[/-][0-9]{2}[/-][0-9]{4})"), text));
        dto.setAddress(findMatch(Pattern.compile("(?i)(?:address)[:\\s]*([^\\n\\r]+)"), text));
    }

    private void parseInvoice(String text, ExtractedFieldsDto dto, Map<String, Object> extra) {
        dto.setId(findMatch(INVOICE_NO_PATTERN, text));
        dto.setName(findMatch(NAME_LINE_PATTERN, text));
        dto.setIssueDate(findMatch(DATE_PATTERN, text));
        dto.setDob(dto.getIssueDate());

        String total = findMatch(AMOUNT_PATTERN, text);
        if (total != null) extra.put("totalAmount", total);

        String vendor = findMatch(Pattern.compile("(?i)(?:seller|vendor|from|billed by)[:\\s]*([^\\n\\r]+)"), text);
        if (vendor == null) {
            String[] lines = text.split("\\r?\\n");
            if (lines.length > 0 && lines[0].trim().length() > 3 && !lines[0].toUpperCase().contains("INVOICE")) {
                vendor = lines[0].trim();
            }
        }
        if (vendor != null) extra.put("vendorName", vendor);
    }

    private void parseDeliveryOrder(String text, ExtractedFieldsDto dto, Map<String, Object> extra) {
        dto.setId(findMatch(DO_NO_PATTERN, text));
        dto.setName(findMatch(NAME_LINE_PATTERN, text));
        dto.setIssueDate(findMatch(DATE_PATTERN, text));
        dto.setDob(dto.getIssueDate());

        String dealer = findMatch(Pattern.compile("(?i)(?:dealer\\s*name|dealership|dealer)[:\\s]*([^\\n\\r]+)"), text);
        if (dealer != null) extra.put("dealerName", dealer);
        String chassis = findMatch(CHASSIS_PATTERN, text);
        if (chassis != null) extra.put("chassisNumber", chassis);
    }

    private void parseGeneric(String text, ExtractedFieldsDto dto, Map<String, Object> extra) {
        dto.setId(findMatch(Pattern.compile("(?i)(?:id|no|num|number|#)[:\\s]*([A-Z0-9\\-_/]{4,25})"), text));
        dto.setName(findMatch(NAME_LINE_PATTERN, text));
        dto.setDob(findMatch(DATE_PATTERN, text));
        dto.setGender(findMatch(GENDER_PATTERN, text));
        dto.setFatherName(findMatch(FATHER_PATTERN, text));
        dto.setIssueDate(dto.getDob());
    }

    private void splitNames(ExtractedFieldsDto dto) {
        String clean = dto.getName().trim().replaceAll("\\s+", " ");
        String[] parts = clean.split(" ");
        if (parts.length == 1) {
            dto.setFirstName(parts[0]);
            dto.setLastName("");
        } else if (parts.length >= 2) {
            dto.setFirstName(parts[0]);
            dto.setLastName(clean.substring(parts[0].length()).trim());
        }
    }

    private String findMatch(Pattern pattern, String text) {
        Matcher matcher = pattern.matcher(text);
        if (matcher.find()) {
            String val = matcher.group(1).trim();
            if (val.contains("\n")) {
                val = val.substring(0, val.indexOf("\n")).trim();
            }
            if (val.contains("\r")) {
                val = val.substring(0, val.indexOf("\r")).trim();
            }
            return val.isEmpty() ? null : val;
        }
        return null;
    }
}
