package com.kuwy.ocr.extractor;

import com.kuwy.ocr.dto.ExtractedFieldsDto;
import com.kuwy.ocr.dto.OcrPageDto;
import com.kuwy.ocr.dto.TextBlockDto;
import com.kuwy.ocr.model.DocumentType;
import org.springframework.stereotype.Component;

import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Component
public class DocumentFieldParser {

    // Flexible Date Patterns: DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY, YYYY-MM-DD, DD MMM YYYY, or spaces around separators
    private static final Pattern DATE_PATTERN = Pattern.compile(
            "\\b(\\d{2}\\s*[/.\\-]\\s*\\d{2}\\s*[/.\\-]\\s*\\d{4}|\\d{4}\\s*[/.\\-]\\s*\\d{2}\\s*[/.\\-]\\s*\\d{2}|\\d{1,2}\\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*[,\\s]+\\d{4})\\b",
            Pattern.CASE_INSENSITIVE
    );
    private static final Pattern YOB_PATTERN = Pattern.compile(
            "(?i)(?:year\\s*of\\s*birth|yob|birth\\s*year)\\s*[:\\-]?\\s*((?:19|20)\\d{2})\\b"
    );
    private static final Pattern GENDER_PATTERN = Pattern.compile(
            "(?i)\\b(FEMALE|MALE|TRANSGENDER)\\b|(?:sex|gender)\\s*[:\\-/]?\\s*\\b(M|F|T)\\b"
    );

    // Document ID Patterns across all 9 document types
    private static final Pattern PAN_PATTERN = Pattern.compile("\\b([A-Z]{5}\\s*[0-9]{4}\\s*[A-Z]{1})\\b");
    private static final Pattern AADHAR_PATTERN = Pattern.compile("\\b([0-9]{4}\\s+[0-9]{4}\\s+[0-9]{4}|[0-9]{4}-[0-9]{4}-[0-9]{4}|[2-9][0-9]{11})\\b");
    private static final Pattern VID_PATTERN = Pattern.compile("(?i)(?:vid)[:\\s]*([0-9]{4}\\s*[0-9]{4}\\s*[0-9]{4}\\s*[0-9]{4})");
    private static final Pattern VOTER_PATTERN = Pattern.compile("\\b([A-Z]{3}\\s*[0-9]{7}|[A-Z]{2,3}/[0-9]{2}/[0-9]{3}/[0-9]{5,7})\\b");
    private static final Pattern PASSPORT_PATTERN = Pattern.compile("\\b([A-Z]{1,2}[0-9]{6,8})\\b");
    private static final Pattern RC_PATTERN = Pattern.compile("\\b([A-Z]{2}[\\s\\-]?[0-9]{1,2}[\\s\\-]?[A-Z]{1,3}[\\s\\-]?[0-9]{4})\\b");
    private static final Pattern DL_PATTERN = Pattern.compile(
            "(?i)(?:driving\\s*licen[cs]e\\s*(?:number|num|no|#)?|licen[cs]e\\s*(?:number|num|no|#)|dl\\s*(?:number|num|no|#))[:\\s.\\-]*([A-Z]{2}[A-Z0-9\\-_/ ]{7,22})|\\b([A-Z]{2}[\\s\\-]?[0-9]{2}[\\s\\-]?(?:19|20)?[0-9]{2}[\\s\\-]?[0-9]{6,8})\\b"
    );
    private static final Pattern INVOICE_NO_PATTERN = Pattern.compile(
            "(?i)(?:invoice\\s*(?:number|num|no|#)|inv\\s*(?:number|num|no|#)|bill\\s*(?:number|num|no|#)|receipt\\s*(?:number|num|no|#))[:\\s.\\-]*([A-Z0-9][A-Z0-9\\-_/]{1,28})"
    );
    private static final Pattern DO_NO_PATTERN = Pattern.compile(
            "(?i)(?:delivery\\s*order\\s*(?:number|num|no|#)|d\\.?o\\.?\\s*(?:number|num|no|#)|order\\s*(?:number|num|no|#))[:\\s.\\-]*([A-Z0-9][A-Z0-9\\-_/]{1,28})"
    );

    // Explicit Field Label Patterns
    private static final Pattern NAME_LINE_PATTERN = Pattern.compile(
            "(?i)(?:customer\\s*name|holder\\s*name|cardholder\\s*name|borrower\\s*name|applicant\\s*name|elector'?s?\\s*name|registered\\s*owner|owner\\s*name|buyer\\s*name|passenger\\s*name|given\\s*name|full\\s*name|billed\\s*to|customer|borrower|owner|name)\\s*[:\\-]\\s*([A-Za-z][A-Za-z .']{2,45})"
    );
    private static final Pattern NAME_SPACE_LABEL_PATTERN = Pattern.compile(
            "(?i)\\b(?:customer\\s*name|holder\\s*name|borrower\\s*name|elector'?s?\\s*name|owner\\s*name|full\\s*name|name)\\s*[:\\-]?\\s+([A-Z][a-zA-Z]+(?:\\s+[A-Z][a-zA-Z.]+){0,3})"
    );
    private static final Pattern FATHER_PATTERN = Pattern.compile(
            "(?i)(?:father'?s?\\s*name|husband'?s?\\s*name|mother'?s?\\s*name|guardian'?s?\\s*name|care\\s*of|son\\s*of|daughter\\s*of|wife\\s*of|\\b(?:s/o|d/o|w/o|c/o)\\b|father|husband)\\s*[:\\-.]?\\s*([A-Za-z][A-Za-z .']{2,45})"
    );
    private static final Pattern ADDRESS_PATTERN = Pattern.compile(
            "(?i)(?:permanent\\s*address|present\\s*address|shipping\\s*address|billing\\s*address|address)\\s*[:\\-]\\s*([^\\n\\r]{5,140})"
    );
    private static final Pattern AMOUNT_PATTERN = Pattern.compile(
            "(?i)(?:grand\\s*total|total\\s*amount(?:\\s*due)?|net\\s*(?:amount|payable|disbursement)|amount\\s*due|invoice\\s*total|total|balance\\s*due|loan\\s*amount)\\s*[:\\-\\s]*(?:Rs\\.?|INR|USD|\\$|€|£|₹)?\\s*([0-9,]+(?:\\.[0-9]{1,2})?)"
    );
    private static final Pattern CHASSIS_PATTERN = Pattern.compile(
            "(?i)(?:chassis\\s*(?:number|num|no|#)?|vin)\\s*[:\\-.]?\\s*([A-HJ-NPR-Z0-9]{10,20})"
    );
    private static final Pattern ENGINE_PATTERN = Pattern.compile(
            "(?i)(?:engine\\s*(?:number|num|no|#)?)\\s*[:\\-.]?\\s*([A-Z0-9\\-_]{6,20})"
    );

    // Words that are institutional headers or field labels, NEVER a person's name
    private static final Set<String> NON_NAME_WORDS = new HashSet<>(Arrays.asList(
            "GOVERNMENT", "GOVT", "INDIA", "UNIQUE", "IDENTIFICATION", "AUTHORITY", "UIDAI",
            "AADHAAR", "AADHAR", "MERA", "PEHCHAN", "ENROLMENT", "ENROLLMENT", "INCOME",
            "TAX", "DEPARTMENT", "PERMANENT", "ACCOUNT", "NUMBER", "CARD", "PAN", "ELECTION",
            "COMMISSION", "ELECTOR", "ELECTORS", "PHOTO", "IDENTITY", "VOTER", "EPIC",
            "REPUBLIC", "PASSPORT", "TYPE", "COUNTRY", "CODE", "NATIONALITY", "INDIAN",
            "DRIVING", "LICENCE", "LICENSE", "TRANSPORT", "MOTOR", "VEHICLE", "VEHICLES",
            "REGISTRATION", "CERTIFICATE", "FORM", "RULE", "OWNER", "CHASSIS", "ENGINE",
            "INVOICE", "BILL", "SUPPLY", "RECEIPT", "DELIVERY", "ORDER", "COPY", "TOTAL",
            "SUBTOTAL", "AMOUNT", "TAXABLE", "GST", "GSTIN", "CGST", "SGST", "IGST",
            "MALE", "FEMALE", "TRANSGENDER", "SEX", "GENDER", "DOB", "BIRTH", "DATE",
            "YEAR", "YOB", "ADDRESS", "ISSUE", "ISSUED", "EXPIRY", "VALID", "VALIDITY",
            "TILL", "UNTIL", "FROM", "TO", "SIGNATURE", "HOLDER", "CUSTOMER", "BORROWER",
            "DEALER", "VENDOR", "SELLER", "BUYER", "FATHER", "MOTHER", "HUSBAND", "WIFE",
            "SON", "DAUGHTER", "CARE", "NAME", "SURNAME", "GIVEN", "FIRST", "LAST",
            "BLOOD", "GROUP", "CLASS", "FUEL", "PETROL", "DIESEL", "MODEL", "MAKER"
    ));

    public ExtractedFieldsDto parse(String fullText, DocumentType declaredType) {
        return parse(fullText, null, declaredType);
    }

    public ExtractedFieldsDto parse(String fullText, List<OcrPageDto> pages, DocumentType declaredType) {
        if (fullText == null) fullText = "";

        // Reconstruct spatial multi-line text from word bounding boxes if available
        String spatialText = reconstructSpatialLines(pages);
        String effectiveText = buildEffectiveText(fullText, spatialText);

        DocumentType type = (declaredType != null && declaredType != DocumentType.OTHERS)
                ? declaredType
                : detectType(effectiveText);

        ExtractedFieldsDto fields = new ExtractedFieldsDto();
        fields.setDocumentType(type);
        Map<String, Object> extra = new LinkedHashMap<>();

        switch (type) {
            case AADHAR_CARD -> parseAadhar(effectiveText, fields, extra);
            case PAN_CARD -> parsePan(effectiveText, fields, extra);
            case RC_COPY -> parseRc(effectiveText, fields, extra);
            case VOTER_ID -> parseVoter(effectiveText, fields, extra);
            case PASSPORT -> parsePassport(effectiveText, fields, extra);
            case LICENCE_COPY -> parseDrivingLicence(effectiveText, fields, extra);
            case INVOICE_BILL -> parseInvoice(effectiveText, fields, extra);
            case DO_COPY -> parseDeliveryOrder(effectiveText, fields, extra);
            default -> parseGeneric(effectiveText, fields, extra);
        }

        // Universal fallback: ensure common fields (dob, gender, fatherName, address, name) are populated if present
        applyUniversalFallbacks(effectiveText, type, fields, extra);

        // Normalize and split full name into firstName and lastName
        if (fields.getName() != null && !fields.getName().isBlank()) {
            fields.setName(cleanPersonName(fields.getName()));
            splitNames(fields);
        }

        // Normalize gender to "Male", "Female", "Transgender"
        if (fields.getGender() != null) {
            fields.setGender(normalizeGender(fields.getGender()));
        }

        // Normalize date whitespace
        if (fields.getDob() != null) {
            fields.setDob(fields.getDob().replaceAll("\\s+", ""));
        }
        if (fields.getIssueDate() != null) {
            fields.setIssueDate(fields.getIssueDate().replaceAll("\\s+", ""));
        }
        if (fields.getExpiryDate() != null) {
            fields.setExpiryDate(fields.getExpiryDate().replaceAll("\\s+", ""));
        }

        fields.setExtraFields(extra);
        return fields;
    }

    /**
     * Reconstructs multi-line text from OCR word bounding boxes (y-coordinates),
     * filtering out low-confidence non-alphanumeric noise tokens from regional script headers.
     */
    private String reconstructSpatialLines(List<OcrPageDto> pages) {
        if (pages == null || pages.isEmpty()) return "";
        StringBuilder sb = new StringBuilder();

        for (OcrPageDto page : pages) {
            List<TextBlockDto> blocks = page.getBlocks();
            if (blocks == null || blocks.isEmpty()) continue;

            // Sort primarily by vertical line (y), secondarily by x
            List<TextBlockDto> sorted = new ArrayList<>(blocks);
            int lastCenterY = -1;
            int lastHeight = 0;

            for (TextBlockDto b : sorted) {
                String txt = b.getText() != null ? b.getText().trim() : "";
                if (txt.isEmpty()) continue;

                // Skip pure-symbol or low-confidence 1-3 char OCR noise (e.g. "(", "=<)", "Se", "a", "ahs")
                boolean isLowConfNoise = b.getConfidence() < 60.0
                        && txt.length() <= 3
                        && !txt.matches(".*\\d.*");
                boolean isPureSymbol = !txt.matches(".*[A-Za-z0-9].*");
                if (isLowConfNoise || isPureSymbol) {
                    continue;
                }

                int centerY = b.getY() + (b.getHeight() / 2);
                int tolerance = Math.max(18, (int) (Math.max(b.getHeight(), lastHeight) * 0.65));

                if (sb.length() > 0) {
                    if (lastCenterY >= 0 && Math.abs(centerY - lastCenterY) > tolerance) {
                        sb.append("\n");
                    } else {
                        sb.append(" ");
                    }
                }
                sb.append(txt);
                lastCenterY = centerY;
                lastHeight = b.getHeight();
            }
            sb.append("\n");
        }
        return sb.toString().trim();
    }

    private String buildEffectiveText(String fullText, String spatialText) {
        if (spatialText != null && !spatialText.isBlank()) {
            // If fullText had no line breaks (single flat line), prefer spatial multi-line reconstruction + fullText
            if (!fullText.contains("\n")) {
                return spatialText + "\n" + fullText;
            }
            return fullText + "\n" + spatialText;
        }
        return fullText;
    }

    private DocumentType detectType(String text) {
        String lower = text.toLowerCase();
        if (lower.contains("aadhaar") || lower.contains("aadhar") || lower.contains("uidai")
                || lower.contains("unique identification") || AADHAR_PATTERN.matcher(text).find()) {
            return DocumentType.AADHAR_CARD;
        }
        if (lower.contains("income tax department") || lower.contains("permanent account number")
                || PAN_PATTERN.matcher(text).find()) {
            return DocumentType.PAN_CARD;
        }
        if (lower.contains("driving licen") || lower.contains("driver licen")
                || lower.contains("transport department") || DL_PATTERN.matcher(text).find()) {
            return DocumentType.LICENCE_COPY;
        }
        if (lower.contains("election commission") || lower.contains("elector")
                || lower.contains("epic") || VOTER_PATTERN.matcher(text).find()) {
            return DocumentType.VOTER_ID;
        }
        if (lower.contains("passport") || lower.contains("republic of india")
                || PASSPORT_PATTERN.matcher(text).find()) {
            return DocumentType.PASSPORT;
        }
        if (lower.contains("registration certificate") || lower.contains("chassis")
                || lower.contains("engine no") || RC_PATTERN.matcher(text).find()) {
            return DocumentType.RC_COPY;
        }
        if (lower.contains("delivery order") || lower.contains("d.o.") || lower.contains("do copy")
                || DO_NO_PATTERN.matcher(text).find()) {
            return DocumentType.DO_COPY;
        }
        if (lower.contains("invoice") || lower.contains("tax invoice") || lower.contains("bill of supply")
                || INVOICE_NO_PATTERN.matcher(text).find()) {
            return DocumentType.INVOICE_BILL;
        }
        return DocumentType.OTHERS;
    }

    private void parseAadhar(String text, ExtractedFieldsDto dto, Map<String, Object> extra) {
        dto.setId(findMatch(AADHAR_PATTERN, text));
        String vid = findMatch(VID_PATTERN, text);
        if (vid != null) extra.put("virtualId", vid);

        String dob = findMatch(Pattern.compile("(?i)(?:dob|date\\s*of\\s*birth|birth)[:\\s/\\-]*([0-9]{2}\\s*[/.\\-]\\s*[0-9]{2}\\s*[/.\\-]\\s*[0-9]{4})"), text);
        if (dob == null) {
            dob = findMatch(DATE_PATTERN, text);
        }
        if (dob == null) {
            dob = findMatch(YOB_PATTERN, text);
        }
        dto.setDob(dob);

        dto.setGender(extractGender(text));
        dto.setFatherName(extractFatherName(text));
        dto.setName(extractExplicitName(text));

        if (dto.getName() == null) {
            List<String> candidates = extractUnlabeledPersonNames(text);
            if (!candidates.isEmpty()) {
                dto.setName(candidates.get(0));
            }
        }

        dto.setAddress(findMatch(ADDRESS_PATTERN, text));
    }

    private void parsePan(String text, ExtractedFieldsDto dto, Map<String, Object> extra) {
        String pan = findMatch(PAN_PATTERN, text);
        if (pan != null) dto.setId(pan.replaceAll("\\s+", ""));

        dto.setDob(findMatch(DATE_PATTERN, text));
        dto.setName(extractExplicitName(text));
        dto.setFatherName(extractFatherName(text));

        if (dto.getName() == null || dto.getFatherName() == null) {
            List<String> candidates = extractUnlabeledPersonNames(text);
            if (dto.getName() == null && !candidates.isEmpty()) {
                dto.setName(candidates.get(0));
            }
            if (dto.getFatherName() == null && candidates.size() >= 2) {
                dto.setFatherName(candidates.get(1));
            }
        }
    }

    private void parseRc(String text, ExtractedFieldsDto dto, Map<String, Object> extra) {
        dto.setId(findMatch(RC_PATTERN, text));
        dto.setName(extractExplicitName(text));
        dto.setFatherName(extractFatherName(text));

        List<String> dates = findAllDates(text);
        String regDate = findMatch(Pattern.compile("(?i)(?:reg(?:istration|\\.)?\\s*date|date\\s*of\\s*reg(?:istration)?)[:\\s.\\-]*([0-9]{2}[/.\\-][0-9]{2}[/.\\-][0-9]{4})"), text);
        String expDate = findMatch(Pattern.compile("(?i)(?:reg(?:istration)?\\s*valid\\s*(?:upto|till|until)|fitness\\s*upto|valid\\s*(?:upto|till|until)|expiry\\s*date)[:\\s.\\-]*([0-9]{2}[/.\\-][0-9]{2}[/.\\-][0-9]{4})"), text);

        if (regDate == null && !dates.isEmpty()) regDate = dates.get(0);
        if (expDate == null && dates.size() >= 2) expDate = dates.get(dates.size() - 1);

        dto.setIssueDate(regDate);
        dto.setExpiryDate(expDate);
        dto.setDob(regDate);
        dto.setAddress(findMatch(ADDRESS_PATTERN, text));

        String chassis = findMatch(CHASSIS_PATTERN, text);
        if (chassis != null) extra.put("chassisNumber", chassis);
        String engine = findMatch(ENGINE_PATTERN, text);
        if (engine != null) extra.put("engineNumber", engine);
        String model = findMatch(Pattern.compile("(?i)(?:maker'?s?\\s*name|maker\\s*model|model\\s*name|vehicle\\s*class|model)[:\\s.\\-]*([^\\n\\r]+)"), text);
        if (model != null) extra.put("vehicleModel", model);
        String fuel = findMatch(Pattern.compile("(?i)(?:fuel\\s*(?:type|used)?|propulsion)[:\\s.\\-]*([A-Za-z/ ]{3,20})"), text);
        if (fuel != null) extra.put("fuelType", fuel);
    }

    private void parseVoter(String text, ExtractedFieldsDto dto, Map<String, Object> extra) {
        String voterId = findMatch(VOTER_PATTERN, text);
        if (voterId != null) dto.setId(voterId.replaceAll("\\s+", ""));

        dto.setName(extractExplicitName(text));
        dto.setFatherName(extractFatherName(text));
        dto.setDob(findMatch(DATE_PATTERN, text));
        if (dto.getDob() == null) {
            String age = findMatch(Pattern.compile("(?i)(?:age)\\s*[:\\-]?\\s*(\\d{2})\\b"), text);
            if (age != null) extra.put("age", age);
        }
        dto.setGender(extractGender(text));
        dto.setAddress(findMatch(ADDRESS_PATTERN, text));

        if (dto.getName() == null || dto.getFatherName() == null) {
            List<String> candidates = extractUnlabeledPersonNames(text);
            if (dto.getName() == null && !candidates.isEmpty()) {
                dto.setName(candidates.get(0));
            }
            if (dto.getFatherName() == null && candidates.size() >= 2) {
                dto.setFatherName(candidates.get(1));
            }
        }
    }

    private void parsePassport(String text, ExtractedFieldsDto dto, Map<String, Object> extra) {
        dto.setId(findMatch(PASSPORT_PATTERN, text));
        String surname = findMatch(Pattern.compile("(?i)(?:surname|last\\s*name)\\s*[:\\-/]?\\s*([A-Za-z][A-Za-z .']{1,35})"), text);
        String givenName = findMatch(Pattern.compile("(?i)(?:given\\s*names?|first\\s*name)\\s*[:\\-/]?\\s*([A-Za-z][A-Za-z .']{1,35})"), text);

        // Also check MRZ line: P<IND SURNAME<<GIVEN<NAMES
        if (surname == null && givenName == null) {
            Matcher mrz = Pattern.compile("P<[A-Z]{3}([A-Z]+)<<([A-Z<]+)").matcher(text);
            if (mrz.find()) {
                surname = mrz.group(1).replace("<", " ").trim();
                givenName = mrz.group(2).replace("<", " ").trim();
            }
        }

        if (givenName != null && surname != null) {
            dto.setName((givenName + " " + surname).trim());
            dto.setFirstName(givenName.trim());
            dto.setLastName(surname.trim());
        } else if (givenName != null) {
            dto.setName(givenName.trim());
        } else if (surname != null) {
            dto.setName(surname.trim());
        } else {
            dto.setName(extractExplicitName(text));
        }

        List<String> dates = findAllDates(text);
        String dob = findMatch(Pattern.compile("(?i)(?:date\\s*of\\s*birth|dob)[:\\s.\\-]*([0-9]{2}[/.\\-][0-9]{2}[/.\\-][0-9]{4})"), text);
        String issue = findMatch(Pattern.compile("(?i)(?:date\\s*of\\s*issue|issued|issue\\s*date)[:\\s.\\-]*([0-9]{2}[/.\\-][0-9]{2}[/.\\-][0-9]{4})"), text);
        String expiry = findMatch(Pattern.compile("(?i)(?:date\\s*of\\s*expiry|expiry\\s*date|valid\\s*(?:until|upto|till))[:\\s.\\-]*([0-9]{2}[/.\\-][0-9]{2}[/.\\-][0-9]{4})"), text);

        if (dob == null && !dates.isEmpty()) dob = dates.get(0);
        if (issue == null && dates.size() >= 2) issue = dates.get(1);
        if (expiry == null && dates.size() >= 3) expiry = dates.get(2);

        dto.setDob(dob);
        dto.setIssueDate(issue);
        dto.setExpiryDate(expiry);
        dto.setGender(extractGender(text));
        dto.setFatherName(extractFatherName(text));
        dto.setAddress(findMatch(ADDRESS_PATTERN, text));
    }

    private void parseDrivingLicence(String text, ExtractedFieldsDto dto, Map<String, Object> extra) {
        Matcher dlMatcher = DL_PATTERN.matcher(text);
        if (dlMatcher.find()) {
            String g1 = dlMatcher.group(1);
            String g2 = dlMatcher.group(2);
            dto.setId((g1 != null ? g1 : g2).trim());
        }

        dto.setName(extractExplicitName(text));
        dto.setFatherName(extractFatherName(text));

        List<String> dates = findAllDates(text);
        String dob = findMatch(Pattern.compile("(?i)(?:dob|date\\s*of\\s*birth)[:\\s.\\-]*([0-9]{2}[/.\\-][0-9]{2}[/.\\-][0-9]{4})"), text);
        String issue = findMatch(Pattern.compile("(?i)(?:doi|date\\s*of\\s*issue|issued|issue\\s*date)[:\\s.\\-]*([0-9]{2}[/.\\-][0-9]{2}[/.\\-][0-9]{4})"), text);
        String expiry = findMatch(Pattern.compile("(?i)(?:validity|valid\\s*(?:till|upto|until)|expiry\\s*date|non-transport)[:\\s.\\-]*([0-9]{2}[/.\\-][0-9]{2}[/.\\-][0-9]{4})"), text);

        if (dob == null && !dates.isEmpty()) dob = dates.get(0);
        if (issue == null && dates.size() >= 2) issue = dates.get(1);
        if (expiry == null && dates.size() >= 3) expiry = dates.get(dates.size() - 1);

        dto.setDob(dob);
        dto.setIssueDate(issue);
        dto.setExpiryDate(expiry);
        dto.setGender(extractGender(text));
        dto.setAddress(findMatch(ADDRESS_PATTERN, text));

        String bg = findMatch(Pattern.compile("(?i)(?:blood\\s*group|b\\.?g\\.?)[:\\s.\\-]*([ABO]{1,2}[+\\-]|U)"), text);
        if (bg != null) extra.put("bloodGroup", bg);
    }

    private void parseInvoice(String text, ExtractedFieldsDto dto, Map<String, Object> extra) {
        dto.setId(findMatch(INVOICE_NO_PATTERN, text));
        dto.setName(extractExplicitName(text));
        dto.setIssueDate(findMatch(DATE_PATTERN, text));
        dto.setDob(dto.getIssueDate());
        dto.setAddress(findMatch(ADDRESS_PATTERN, text));

        String total = findMatch(AMOUNT_PATTERN, text);
        if (total != null) extra.put("totalAmount", total);

        String gstin = findMatch(Pattern.compile("\\b([0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1})\\b"), text);
        if (gstin != null) extra.put("gstin", gstin);

        String vendor = findMatch(Pattern.compile("(?i)(?:seller|vendor|billed\\s*by|company\\s*name|merchant)[:\\s.\\-]*([^\\n\\r]+)"), text);
        if (vendor == null) {
            String[] lines = text.split("\\r?\\n");
            for (String line : lines) {
                String t = line.trim();
                if (t.length() > 3 && !t.toUpperCase().contains("INVOICE") && !t.toUpperCase().contains("BILL")) {
                    vendor = t;
                    break;
                }
            }
        }
        if (vendor != null) extra.put("vendorName", vendor);
    }

    private void parseDeliveryOrder(String text, ExtractedFieldsDto dto, Map<String, Object> extra) {
        dto.setId(findMatch(DO_NO_PATTERN, text));
        dto.setName(extractExplicitName(text));
        dto.setFatherName(extractFatherName(text));
        dto.setIssueDate(findMatch(DATE_PATTERN, text));
        dto.setDob(dto.getIssueDate());
        dto.setAddress(findMatch(ADDRESS_PATTERN, text));

        String dealer = findMatch(Pattern.compile("(?i)(?:dealer\\s*name|dealership|showroom|dealer|to\\s*m/s)[:\\s.\\-]*([^\\n\\r]+)"), text);
        if (dealer != null) extra.put("dealerName", dealer);
        String chassis = findMatch(CHASSIS_PATTERN, text);
        if (chassis != null) extra.put("chassisNumber", chassis);
        String engine = findMatch(ENGINE_PATTERN, text);
        if (engine != null) extra.put("engineNumber", engine);
        String amount = findMatch(AMOUNT_PATTERN, text);
        if (amount != null) extra.put("netDisbursementAmount", amount);
    }

    private void parseGeneric(String text, ExtractedFieldsDto dto, Map<String, Object> extra) {
        dto.setId(findMatch(Pattern.compile("(?i)(?:document\\s*id|reference\\s*no|id\\s*no|id|number|num|no|#)\\s*[:\\-]?\\s*([A-Z0-9][A-Z0-9\\-_/]{3,25})"), text));
        dto.setName(extractExplicitName(text));
        dto.setFatherName(extractFatherName(text));
        dto.setDob(findMatch(DATE_PATTERN, text));
        dto.setGender(extractGender(text));
        dto.setIssueDate(dto.getDob());
        dto.setAddress(findMatch(ADDRESS_PATTERN, text));
    }

    /**
     * Ensures that if any standard field (name, dob, gender, fatherName, id) was missed by a specific parser,
     * universal heuristics fill it in cleanly.
     */
    private void applyUniversalFallbacks(String text, DocumentType type, ExtractedFieldsDto dto, Map<String, Object> extra) {
        if (dto.getDob() == null) {
            dto.setDob(findMatch(DATE_PATTERN, text));
            if (dto.getDob() == null) {
                dto.setDob(findMatch(YOB_PATTERN, text));
            }
        }
        if (dto.getGender() == null) {
            dto.setGender(extractGender(text));
        }
        if (dto.getFatherName() == null) {
            dto.setFatherName(extractFatherName(text));
        }
        if (dto.getName() == null) {
            List<String> unlabeledNames = extractUnlabeledPersonNames(text);
            if (!unlabeledNames.isEmpty()) {
                dto.setName(unlabeledNames.get(0));
            }
        }
    }

    private String extractExplicitName(String text) {
        String name = findMatch(NAME_LINE_PATTERN, text);
        if (name != null && isValidPersonName(name)) {
            return cleanPersonName(name);
        }
        name = findMatch(NAME_SPACE_LABEL_PATTERN, text);
        if (name != null && isValidPersonName(name)) {
            return cleanPersonName(name);
        }
        return null;
    }

    private String extractFatherName(String text) {
        String fname = findMatch(FATHER_PATTERN, text);
        if (fname != null && isValidPersonName(fname)) {
            return cleanPersonName(fname);
        }
        return null;
    }

    private String extractGender(String text) {
        Matcher m = GENDER_PATTERN.matcher(text);
        if (m.find()) {
            String g = m.group(1) != null ? m.group(1) : m.group(2);
            return normalizeGender(g);
        }
        return null;
    }

    private String normalizeGender(String raw) {
        if (raw == null) return null;
        String u = raw.trim().toUpperCase();
        if (u.equals("M") || u.equals("MALE")) return "Male";
        if (u.equals("F") || u.equals("FEMALE")) return "Female";
        if (u.equals("T") || u.equals("TRANSGENDER")) return "Transgender";
        return raw;
    }

    /**
     * Extracts unlabeled person names from OCR text (works on both multi-line text AND single-line flattened text
     * such as "Se AADHAAR John Smith ( =<) 06/07/1978 a Male ahs 1234 5678 9012 GOVERNMENT OF INDIA").
     */
    public List<String> extractUnlabeledPersonNames(String text) {
        List<String> results = new ArrayList<>();
        if (text == null || text.isBlank()) return results;

        // Break text into candidate segments around newlines, dates, IDs, genders, and non-letter symbols
        String segmented = text
                .replaceAll("\\b\\d{2}\\s*[/.\\-]\\s*\\d{2}\\s*[/.\\-]\\s*\\d{4}\\b", "\n")
                .replaceAll("\\b[0-9]{4}\\s+[0-9]{4}\\s+[0-9]{4}\\b", "\n")
                .replaceAll("\\b[A-Z]{5}[0-9]{4}[A-Z]\\b", "\n")
                .replaceAll("(?i)\\b(?:GOVERNMENT\\s+OF\\s+INDIA|UNIQUE\\s+IDENTIFICATION\\s+AUTHORITY\\s+OF\\s+INDIA|INCOME\\s+TAX\\s+DEPARTMENT|PERMANENT\\s+ACCOUNT\\s+NUMBER|ELECTION\\s+COMMISSION\\s+OF\\s+INDIA|REPUBLIC\\s+OF\\s+INDIA|DRIVING\\s+LICENCE|REGISTRATION\\s+CERTIFICATE|AADHAAR|AADHAR|MALE|FEMALE|TRANSGENDER)\\b", "\n")
                .replaceAll("[^A-Za-z.\\s\\n]", "\n");

        String[] rawSegments = segmented.split("\\r?\\n");
        for (String seg : rawSegments) {
            String candidate = cleanCandidateSegment(seg);
            if (!candidate.isEmpty() && isValidPersonName(candidate) && !results.contains(candidate)) {
                results.add(candidate);
            }
        }
        return results;
    }

    private String cleanCandidateSegment(String seg) {
        if (seg == null) return "";
        String[] tokens = seg.trim().split("\\s+");
        List<String> kept = new ArrayList<>();

        for (String tok : tokens) {
            String cleanTok = tok.replaceAll("^[^A-Za-z]+|[^A-Za-z.]+$", "");
            if (cleanTok.isEmpty()) continue;

            String upper = cleanTok.replace(".", "").toUpperCase();
            if (NON_NAME_WORDS.contains(upper)) {
                continue;
            }

            // Ignore 1-3 letter lowercase OCR noise words like "Se", "a", "ahs", "oe", "ee"
            if (cleanTok.length() <= 3 && !cleanTok.matches("^[A-Z]\\.?$") && !cleanTok.matches("^[A-Z]{2,3}$")) {
                // Allow real 3-letter TitleCase names like "Raj", "ram", "Dev", "Roy", "Ali", "Sam", "Joy", "Tom", "Lee"
                if (!(cleanTok.length() == 3 && Character.isUpperCase(cleanTok.charAt(0)) && cleanTok.substring(1).matches("[a-z]{2}"))) {
                    continue;
                }
            }

            // Must start with uppercase letter (Title Case or UPPERCASE)
            if (!Character.isUpperCase(cleanTok.charAt(0))) {
                continue;
            }

            kept.add(cleanTok);
        }

        return String.join(" ", kept).trim();
    }

    private boolean isValidPersonName(String candidate) {
        if (candidate == null) return false;
        String clean = candidate.trim().replaceAll("\\s+", " ");
        if (clean.length() < 3 || clean.length() > 45) return false;

        String[] words = clean.split(" ");
        if (words.length < 1 || words.length > 5) return false;

        // If single word, must be at least 4 chars; multi-word names (e.g. "John Smith", "R. Kanna") are strongly preferred
        if (words.length == 1 && clean.length() < 4) return false;

        int meaningfulWords = 0;
        for (String w : words) {
            String u = w.replace(".", "").toUpperCase();
            if (NON_NAME_WORDS.contains(u)) return false;
            if (u.length() >= 2) meaningfulWords++;
        }
        return meaningfulWords >= 1;
    }

    private String cleanPersonName(String name) {
        if (name == null) return null;
        // Strip trailing labels that might have been on the same line (e.g. "John Smith DOB", "John Smith Father")
        String cleaned = name.replaceAll("(?i)\\b(?:dob|date\\s*of\\s*birth|year\\s*of\\s*birth|father|husband|mother|gender|sex|male|female|address|aadhaar|aadhar|government|india)\\b.*$", "").trim();
        cleaned = cleaned.replaceAll("^[^A-Za-z]+|[^A-Za-z.]+$", "").replaceAll("\\s+", " ").trim();
        return cleaned.isEmpty() ? null : cleaned;
    }

    private List<String> findAllDates(String text) {
        List<String> list = new ArrayList<>();
        Matcher m = DATE_PATTERN.matcher(text);
        while (m.find()) {
            String d = m.group(1).replaceAll("\\s+", "");
            if (!list.contains(d)) {
                list.add(d);
            }
        }
        return list;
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
            String val = matcher.group(1);
            if (val == null && matcher.groupCount() >= 2) {
                val = matcher.group(2);
            }
            if (val == null) return null;
            val = val.trim();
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
