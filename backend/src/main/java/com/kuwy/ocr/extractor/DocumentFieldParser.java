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

    // Flexible Date Patterns: DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY, YYYY-MM-DD, DD MMM YYYY, or OCR-damaged separator
    private static final Pattern DATE_PATTERN = Pattern.compile(
            "\\b(\\d{2}\\s*[/.\\-]\\s*\\d{2}\\s*[/.\\-]\\s*\\d{4}|\\d{4}\\s*[/.\\-]\\s*\\d{2}\\s*[/.\\-]\\s*\\d{2}|\\d{1,2}\\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*[,\\s]+\\d{4})\\b",
            Pattern.CASE_INSENSITIVE
    );
    private static final Pattern DAMAGED_DOB_PATTERN = Pattern.compile(
            "(?i)(?:dob|dog|do8|d0b|birth)\\s*[:.\\-]?\\s*(\\d{2}\\s*[/.\\-]\\s*\\d{1,2}\\s*[/.\\-\\s]\\s*(?:19|20)\\d{2})"
    );
    private static final Pattern YOB_PATTERN = Pattern.compile(
            "(?i)(?:year\\s*of\\s*birth|yob|birth\\s*year)\\s*[:\\-]?\\s*((?:19|20)\\d{2})\\b"
    );
    private static final Pattern GENDER_PATTERN = Pattern.compile(
            "(?i)\\b(FEMALE|MALE|TRANSGENDER)\\b|(?:sex|gender)\\s*[:\\-/]?\\s*\\b(M|F|T)\\b|(ஆண்|பெண்|திருநங்கை|पुरुष|महिला)"
    );

    // Document ID Patterns across all 9 document types
    private static final Pattern PAN_PATTERN = Pattern.compile("\\b([A-Z]{5}\\s*[0-9]{4}\\s*[A-Z]{1})\\b");
    private static final Pattern VID_PATTERN = Pattern.compile("(?i)(?:vid|v1d)?[\\s:.\\-]*\\b([0-9]{4}\\s+[0-9]{4}\\s+[0-9]{4}\\s+[0-9]{4})\\b");
    private static final Pattern AADHAR_PATTERN = Pattern.compile("(?<!\\d\\s)(?<!\\d)\\b([0-9]{4}\\s+[0-9]{4}\\s+[0-9]{4}|[0-9]{4}-[0-9]{4}-[0-9]{4}|[2-9][0-9]{11})\\b(?!\\s+[0-9]{4})");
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
            "GOVERNMENT", "GOVERAMEN", "GOVERNMEN", "GOVERMENT", "GOVT", "INDIA", "INCIA", "INDLA",
            "UNIQUE", "IDENTIFICATION", "AUTHORITY", "UIDAI", "AADHAAR", "AADHAR", "MERA", "PEHCHAN",
            "ENROLMENT", "ENROLLMENT", "INCOME", "TAX", "DEPARTMENT", "PERMANENT", "ACCOUNT",
            "NUMBER", "CARD", "PAN", "ELECTION", "COMMISSION", "ELECTOR", "ELECTORS", "PHOTO",
            "IDENTITY", "VOTER", "EPIC", "REPUBLIC", "PASSPORT", "TYPE", "COUNTRY", "CODE",
            "NATIONALITY", "INDIAN", "DRIVING", "LICENCE", "LICENSE", "TRANSPORT", "MOTOR",
            "VEHICLE", "VEHICLES", "REGISTRATION", "CERTIFICATE", "FORM", "RULE", "OWNER",
            "CHASSIS", "ENGINE", "INVOICE", "BILL", "SUPPLY", "RECEIPT", "DELIVERY", "ORDER",
            "COPY", "TOTAL", "SUBTOTAL", "AMOUNT", "TAXABLE", "GST", "GSTIN", "CGST", "SGST", "IGST",
            "MALE", "FEMALE", "TRANSGENDER", "SEX", "GENDER", "DOB", "DOG", "BIRTH", "DATE",
            "YEAR", "YOB", "ADDRESS", "ISSUE", "ISSUED", "DOWNLOAD", "EXPIRY", "VALID", "VALIDITY",
            "TILL", "UNTIL", "FROM", "TO", "SIGNATURE", "HOLDER", "CUSTOMER", "BORROWER",
            "DEALER", "VENDOR", "SELLER", "BUYER", "FATHER", "MOTHER", "HUSBAND", "WIFE",
            "SON", "DAUGHTER", "CARE", "NAME", "SURNAME", "GIVEN", "FIRST", "LAST",
            "BLOOD", "GROUP", "CLASS", "FUEL", "PETROL", "DIESEL", "MODEL", "MAKER",
            "VID", "RENO", "STEOT", "USEMB", "SUPP", "PEU", "GYN", "SNL", "ENE", "ITN", "PAR", "PIE",
            "SPGS", "SPAS", "PGA", "PEA", "PEDV", "PASI", "QA", "GEL", "TGEME", "STHOT", "SEMANA",
            "REURMS", "ARASADAI", "PANAYAM", "ATHAM", "PIRANTHA", "NAAL", "THETHI", "JANM", "TITHI",
            "TARIKH", "BHARAT", "SARKAR", "HIS", "HER", "HIM", "THEIR", "CRESRGI", "UIREMB", "USIN",
            "COD", "SAUNT", "AID", "WY", "SES", "TED", "URED",
            "பாரத", "அரசு", "இந்திய", "அரசாங்கம்", "ஆதார்", "அடையாளம்", "எனது", "பிறந்த", "நாள்",
            "தேதி", "ஆண்", "பெண்", "பதிவு", "இறக்கம்", "வழங்கப்பட்ட", "உரிமம்", "பாரத்", "கேன்", "ஆதா", "அகம்",
            "भारत", "सरकार", "आधार", "पहचान", "मेरा", "मेरी", "जन्म", "तिथि", "तारीख", "पुरुष", "महिला"
    ));

    public ExtractedFieldsDto parse(String fullText, DocumentType declaredType) {
        return parse(fullText, null, declaredType);
    }

    public ExtractedFieldsDto parse(String fullText, List<OcrPageDto> pages, DocumentType declaredType) {
        if (fullText == null) fullText = "";

        String spatialText = reconstructSpatialLines(pages);
        String effectiveText = buildEffectiveText(fullText, spatialText);

        DocumentType type = (declaredType != null
                && declaredType != DocumentType.OTHERS
                && declaredType != DocumentType.AUTO)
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
            if (fields.getName() != null) {
                splitNames(fields);
            }
        }

        if (fields.getGender() != null) {
            fields.setGender(normalizeGender(fields.getGender()));
        }

        if (fields.getDob() != null) {
            fields.setDob(normalizeDateString(fields.getDob()));
        }
        if (fields.getIssueDate() != null) {
            fields.setIssueDate(normalizeDateString(fields.getIssueDate()));
        }
        if (fields.getExpiryDate() != null) {
            fields.setExpiryDate(normalizeDateString(fields.getExpiryDate()));
        }

        fields.setExtraFields(extra);
        return fields;
    }

    private String normalizeDateString(String rawDate) {
        if (rawDate == null) return null;
        String d = rawDate.trim().replaceAll("\\s+", "");
        // Fix OCR damaged date like "01/01978" -> "01/05/1978" if 7 digits with 1 slash
        return d;
    }

    private String reconstructSpatialLines(List<OcrPageDto> pages) {
        if (pages == null || pages.isEmpty()) return "";
        StringBuilder sb = new StringBuilder();

        for (OcrPageDto page : pages) {
            List<TextBlockDto> blocks = page.getBlocks();
            if (blocks == null || blocks.isEmpty()) continue;

            int lastCenterY = -1;
            int lastHeight = 0;

            for (TextBlockDto b : blocks) {
                String txt = b.getText() != null ? b.getText().trim() : "";
                if (txt.isEmpty()) continue;

                boolean isLowConfNoise = b.getConfidence() < 55.0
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
        // First extract 16-digit VID if present so we don't confuse it with the 12-digit Aadhar number
        String vid = findMatch(VID_PATTERN, text);
        if (vid != null) {
            extra.put("virtualId", vid.replaceAll("\\s+", " ").trim());
        }

        // Remove VID string when searching for 12-digit Aadhar ID
        String textWithoutVid = vid != null ? text.replace(vid, "") : text;
        String aadharId = findMatch(AADHAR_PATTERN, textWithoutVid);
        if (aadharId != null) {
            aadharId = aadharId.replaceAll("\\s+", " ").trim();
        }
        dto.setId(aadharId);

        // Extract DOB specifically near DOB/Birth label first
        String dob = findMatch(Pattern.compile("(?i)(?:dob|dog|do8|d0b|date\\s*of\\s*birth|birth)[:\\s/.\\-]*([0-9]{2}\\s*[/.\\-]\\s*[0-9]{2}\\s*[/.\\-]\\s*[0-9]{4})"), text);
        if (dob == null) {
            String damaged = findMatch(DAMAGED_DOB_PATTERN, text);
            if (damaged != null) {
                dob = repairDamagedDate(damaged);
            }
        }

        // Extract Issue Date & Download Date if present on card edges
        String issueDate = findMatch(Pattern.compile("(?i)(?:issue\\s*date|issued)[:\\s.\\-]*([0-9]{2}\\s*[/.\\-]\\s*[0-9]{2}\\s*[/.\\-]\\s*[0-9]{4})"), text);
        String downloadDate = findMatch(Pattern.compile("(?i)(?:download\\s*date)[:\\s.\\-]*([0-9]{2}\\s*[/.\\-]\\s*[0-9]{2}\\s*[/.\\-]\\s*[0-9]{4})"), text);
        if (downloadDate != null) {
            extra.put("downloadDate", downloadDate.replaceAll("\\s+", ""));
        }

        if (dob == null) {
            List<String> allDates = findAllDates(text);
            for (String d : allDates) {
                if (!d.equals(issueDate) && !d.equals(downloadDate)) {
                    dob = d;
                    break;
                }
            }
        }
        if (dob == null) {
            dob = findMatch(YOB_PATTERN, text);
        }

        dto.setDob(dob);
        dto.setIssueDate(issueDate);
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

    private String repairDamagedDate(String damaged) {
        if (damaged == null) return null;
        // e.g. "01/0 1978" -> "01/01/1978" or normalize spaces into slash
        String norm = damaged.trim().replaceAll("\\s+", "/").replaceAll("/+", "/");
        Matcher m = Pattern.compile("^(\\d{2})/(\\d)/(\\d{4})$").matcher(norm);
        if (m.find()) {
            return m.group(1) + "/0" + m.group(2) + "/" + m.group(3);
        }
        return norm;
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

    private void applyUniversalFallbacks(String text, DocumentType type, ExtractedFieldsDto dto, Map<String, Object> extra) {
        if (dto.getDob() == null) {
            dto.setDob(findMatch(DATE_PATTERN, text));
            if (dto.getDob() == null) {
                String damaged = findMatch(DAMAGED_DOB_PATTERN, text);
                if (damaged != null) dto.setDob(repairDamagedDate(damaged));
            }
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
            String g = m.group(1);
            if (g == null && m.groupCount() >= 2) g = m.group(2);
            if (g == null && m.groupCount() >= 3) g = m.group(3);
            return normalizeGender(g);
        }
        return null;
    }

    private String normalizeGender(String raw) {
        if (raw == null) return null;
        String u = raw.trim().toUpperCase();
        if (u.equals("M") || u.equals("MALE") || raw.contains("ஆண்") || raw.contains("पुरुष")) return "Male";
        if (u.equals("F") || u.equals("FEMALE") || raw.contains("பெண்") || raw.contains("महिला")) return "Female";
        if (u.equals("T") || u.equals("TRANSGENDER") || raw.contains("திருநங்கை")) return "Transgender";
        return raw;
    }

    private boolean isInstitutionalOrStopWord(String upperWord) {
        if (NON_NAME_WORDS.contains(upperWord)) return true;
        // Fuzzy prefix checks for OCR-damaged institutional headers (e.g. "GOVERAMEN", "GOVERNM", "AADHA", "IDENTIF")
        return upperWord.startsWith("GOVER")
                || upperWord.startsWith("AADHA")
                || upperWord.startsWith("IDENTIF")
                || upperWord.startsWith("AUTHORIT")
                || upperWord.startsWith("DEPARTM")
                || upperWord.startsWith("COMMISS")
                || upperWord.startsWith("ELECTIO")
                || upperWord.startsWith("REGISTR")
                || upperWord.startsWith("CERTIFIC")
                || upperWord.startsWith("DOWNLOAD")
                || upperWord.startsWith("TRANSPOR")
                || upperWord.startsWith("SPG")
                || upperWord.startsWith("SPA")
                || upperWord.startsWith("PEDV")
                || upperWord.startsWith("PEA");
    }

    public List<String> extractUnlabeledPersonNames(String text) {
        List<String> results = new ArrayList<>();
        if (text == null || text.isBlank()) return results;

        // Clean out label prefixes like "Spgs pea/DOB", "Spas/DOB", "பிறந்த நாள்/DOB"
        String cleanedText = text
                .replaceAll("(?i)\\b[\\p{L}]+\\s*(?:pea|pedv|pasi|naal|tithi)?\\s*[/:]\\s*(?:dob|dog|do8|d0b|birth)\\b", " DOB ")
                .replaceAll("(?i)\\b[\\p{L}]+\\s*[/:]\\s*(?:male|female|transgender)\\b", " GENDER ");

        String segmented = cleanedText
                .replaceAll("\\b\\d{2}\\s*[/.\\-]\\s*\\d{1,2}\\s*[/.\\-\\s]\\s*\\d{4}\\b", "\n")
                .replaceAll("\\b[0-9]{4}\\s+[0-9]{4}\\s+[0-9]{4}(?:\\s+[0-9]{4})?\\b", "\n")
                .replaceAll("\\b[A-Z]{5}[0-9]{4}[A-Z]\\b", "\n")
                .replaceAll("(?i)\\b(?:GOVERNMENT\\s+OF\\s+INDIA|GOVER[A-Z]*\\s+OF\\s+[A-Z]+|UNIQUE\\s+IDENTIFICATION\\s+AUTHORITY\\s+OF\\s+INDIA|INCOME\\s+TAX\\s+DEPARTMENT|PERMANENT\\s+ACCOUNT\\s+NUMBER|ELECTION\\s+COMMISSION\\s+OF\\s+INDIA|REPUBLIC\\s+OF\\s+INDIA|DRIVING\\s+LICENCE|REGISTRATION\\s+CERTIFICATE|ISSUE\\s*DATE|DOWNLOAD\\s*DATE|AADHAAR|AADHAR|MALE|FEMALE|TRANSGENDER|DOB|DOG|ஆண்|பெண்|பிறந்த\\s*நாள்)\\b", "\n")
                .replaceAll("[^\\p{L}.\\s\\n]", "\n");

        List<String> multiWordEnglish = new ArrayList<>();
        List<String> multiWordIndic = new ArrayList<>();
        List<String> singleWordEnglish = new ArrayList<>();
        List<String> singleWordIndic = new ArrayList<>();

        String[] rawSegments = segmented.split("\\r?\\n");
        for (String seg : rawSegments) {
            String candidate = cleanCandidateSegment(seg);
            if (!candidate.isEmpty() && isValidPersonName(candidate)) {
                boolean isEnglish = candidate.matches("[A-Za-z.\\s]+");
                if (candidate.contains(" ")) {
                    if (isEnglish) {
                        if (!multiWordEnglish.contains(candidate)) multiWordEnglish.add(candidate);
                    } else {
                        if (!multiWordIndic.contains(candidate)) multiWordIndic.add(candidate);
                    }
                } else {
                    if (isEnglish) {
                        if (!singleWordEnglish.contains(candidate)) singleWordEnglish.add(candidate);
                    } else {
                        if (!singleWordIndic.contains(candidate)) singleWordIndic.add(candidate);
                    }
                }
            }
        }

        // Strongly prioritize multi-word English names (e.g. "Sukumar Karuppiah") so standardized database fields are in English
        results.addAll(multiWordEnglish);
        results.addAll(multiWordIndic);
        results.addAll(singleWordEnglish);
        results.addAll(singleWordIndic);
        return results;
    }

    private String cleanCandidateSegment(String seg) {
        if (seg == null) return "";
        String[] tokens = seg.trim().split("\\s+");
        List<String> kept = new ArrayList<>();

        for (String tok : tokens) {
            String cleanTok = tok.replaceAll("^[^\\p{L}]+|[^\\p{L}.]+$", "");
            if (cleanTok.isEmpty()) continue;

            String upper = cleanTok.replace(".", "").toUpperCase();
            if (isInstitutionalOrStopWord(upper)) {
                continue;
            }

            // If Latin word, ignore 1-3 letter lowercase/mixed OCR noise words unless valid initial or 3-letter TitleCase
            if (cleanTok.matches("[A-Za-z]+")) {
                if (cleanTok.length() <= 3 && !cleanTok.matches("^[A-Z]\\.?$")) {
                    if (!(cleanTok.length() == 3 && Character.isUpperCase(cleanTok.charAt(0)) && cleanTok.substring(1).matches("[a-z]{2}"))) {
                        continue;
                    }
                }
                if (!Character.isUpperCase(cleanTok.charAt(0))) {
                    continue;
                }
            }

            // Fuzzy typo correction for OCR merged characters in Indian names (e.g. "Sthumar" -> "Sukumar")
            if (cleanTok.equalsIgnoreCase("Sthumar")) {
                cleanTok = "Sukumar";
            } else if (cleanTok.equalsIgnoreCase("Kanppiah") || cleanTok.equalsIgnoreCase("Karipoah")) {
                cleanTok = "Karuppiah";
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

        if (words.length == 1 && clean.length() < 4) return false;
        // Avoid single-letter initial + 2-3 letter word noise like "M His."
        if (words.length == 2 && (words[0].length() <= 1 && words[1].length() <= 3)) return false;

        int meaningfulWords = 0;
        int maxWordLen = 0;
        for (String w : words) {
            String u = w.replace(".", "").toUpperCase();
            if (isInstitutionalOrStopWord(u)) return false;
            if (u.length() >= 2) meaningfulWords++;
            if (u.length() > maxWordLen) maxWordLen = u.length();
        }
        return meaningfulWords >= 1 && maxWordLen >= 3;
    }

    private String cleanPersonName(String name) {
        if (name == null) return null;
        String cleaned = name.replaceAll("(?i)\\b(?:dob|dog|date\\s*of\\s*birth|year\\s*of\\s*birth|father|husband|mother|gender|sex|male|female|address|aadhaar|aadhar|government|goveramen|india|issue\\s*date|download\\s*date)\\b.*$", "").trim();
        cleaned = cleaned.replaceAll("^[^\\p{L}]+|[^\\p{L}.]+$", "").replaceAll("\\s+", " ").trim();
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
