package com.kuwy.ocr.pdf.controller;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.kuwy.ocr.pdf.service.DirectConverterService;
import com.kuwy.ocr.pdf.service.DirectConverterService.DirectConversionResult;
import com.kuwy.ocr.security.SecuritySanitizer;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.File;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;

@RestController
@RequestMapping("/api/v1")
@Tag(name = "Mobile & Direct Converter API", description = "High-performance direct conversion endpoints for Mobile Apps (iOS, Android, Flutter, React Native). Accepts multipart requests and immediately streams converted files.")
public class MobileConverterController {

    private static final Logger log = LoggerFactory.getLogger(MobileConverterController.class);

    private static final Set<String> ALLOWED_HASH_ALGORITHMS = Set.of("MD5", "SHA-1", "SHA-256", "SHA-384", "SHA-512");

    private final DirectConverterService directConverter;
    private final ObjectMapper objectMapper;

    public MobileConverterController(DirectConverterService directConverter, ObjectMapper objectMapper) {
        this.directConverter = directConverter;
        this.objectMapper = objectMapper;
    }

    private ResponseEntity<Resource> toFileResponse(DirectConversionResult res) {
        String safeName = SecuritySanitizer.sanitizeFilenameForHeader(res.fileName(), "converted.bin");
        return ResponseEntity.ok()
                .contentType(res.mediaType())
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + safeName + "\"")
                .header("X-Conversion-Time-Ms", String.valueOf(res.durationMs()))
                .body(new FileSystemResource(res.file()));
    }

    private List<MultipartFile> normalizeFiles(MultipartFile file, List<MultipartFile> files) {
        if (files != null && !files.isEmpty()) {
            return files.stream().filter(f -> f != null && !f.isEmpty()).toList();
        }
        if (file != null && !file.isEmpty()) {
            return List.of(file);
        }
        return List.of();
    }

    /* =========================================================================
       1. Document & File Converters (Direct Stream)
       ========================================================================= */

    @PostMapping(value = "/convert/direct/word-to-pdf", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Convert Word (.docx, .doc) to PDF directly")
    public ResponseEntity<Resource> wordToPdf(
            @Parameter(description = "Word document file (.docx or .doc)")
            @RequestParam("file") MultipartFile file) throws IOException {
        return toFileResponse(directConverter.wordToPdf(file));
    }

    @PostMapping(value = {"/convert/direct/images-to-pdf", "/convert/direct/image-to-pdf", "/convert/direct/jpg-to-pdf"}, consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Convert images (JPG, PNG, WebP) into a single PDF directly")
    public ResponseEntity<Resource> imagesToPdf(
            @RequestParam(value = "files", required = false) List<MultipartFile> files,
            @RequestParam(value = "file", required = false) MultipartFile file) throws IOException {
        List<MultipartFile> input = normalizeFiles(file, files);
        return toFileResponse(directConverter.imagesToPdf(input));
    }

    @PostMapping(value = {"/convert/direct/pdf-to-images", "/convert/direct/pdf-to-image", "/convert/direct/pdf-to-jpg"}, consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Convert PDF to JPG/PNG image(s) or ZIP directly")
    public ResponseEntity<Resource> pdfToImages(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "format", defaultValue = "jpg") String format,
            @RequestParam(value = "dpi", defaultValue = "150") Integer dpi) throws IOException {
        return toFileResponse(directConverter.pdfToImages(file, format, dpi));
    }

    @PostMapping(value = "/convert/direct/html-to-pdf", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Convert HTML file or raw HTML string to PDF directly")
    public ResponseEntity<Resource> htmlToPdf(
            @RequestParam(value = "file", required = false) MultipartFile file,
            @RequestParam(value = "html", required = false) String html) throws IOException {
        return toFileResponse(directConverter.htmlToPdf(file, html));
    }

    @PostMapping(value = "/convert/direct/compress-pdf", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Compress PDF to reduce file size directly")
    public ResponseEntity<Resource> compressPdf(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "level", defaultValue = "MEDIUM") String level,
            @RequestParam(value = "compressionPercent", required = false) Integer compressionPercent) throws IOException {
        return toFileResponse(directConverter.compressPdf(file, level, compressionPercent));
    }

    @PostMapping(value = "/convert/direct/compress-image", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Compress JPG, PNG, WebP images directly")
    public ResponseEntity<Resource> compressImage(
            @RequestParam(value = "files", required = false) List<MultipartFile> files,
            @RequestParam(value = "file", required = false) MultipartFile file,
            @RequestParam(value = "quality", defaultValue = "0.7") Float quality) throws IOException {
        List<MultipartFile> input = normalizeFiles(file, files);
        return toFileResponse(directConverter.compressImages(input, quality));
    }

    @PostMapping(value = "/convert/direct/merge", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Merge multiple PDFs into a single document directly")
    public ResponseEntity<Resource> mergePdfs(
            @RequestParam("files") List<MultipartFile> files) throws IOException {
        return toFileResponse(directConverter.mergePdfs(files));
    }

    @PostMapping(value = "/convert/direct/split", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Split PDF pages or extract custom ranges directly")
    public ResponseEntity<Resource> splitPdf(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "pageRanges", required = false) String pageRanges) throws IOException {
        return toFileResponse(directConverter.splitPdf(file, pageRanges));
    }

    @PostMapping(value = "/convert/direct/crop", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Crop PDF margins directly")
    public ResponseEntity<Resource> cropPdf(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "top", required = false) Float top,
            @RequestParam(value = "bottom", required = false) Float bottom,
            @RequestParam(value = "left", required = false) Float left,
            @RequestParam(value = "right", required = false) Float right) throws IOException {
        return toFileResponse(directConverter.cropPdf(file, top, bottom, left, right));
    }

    @PostMapping(value = "/convert/direct/rotate", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Rotate PDF pages by 90, 180, or 270 degrees directly")
    public ResponseEntity<Resource> rotatePdf(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "degrees", defaultValue = "90") int degrees) throws IOException {
        return toFileResponse(directConverter.rotatePdf(file, degrees));
    }

    @PostMapping(value = "/convert/direct/delete-pages", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Delete specified pages from PDF directly")
    public ResponseEntity<Resource> deletePages(
            @RequestParam("file") MultipartFile file,
            @RequestParam("pages") List<Integer> pages) throws IOException {
        return toFileResponse(directConverter.deletePages(file, pages));
    }

    @PostMapping(value = "/convert/direct/extract-pages", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Extract specified pages from PDF directly")
    public ResponseEntity<Resource> extractPages(
            @RequestParam("file") MultipartFile file,
            @RequestParam("pages") List<Integer> pages) throws IOException {
        return toFileResponse(directConverter.extractPages(file, pages));
    }

    @PostMapping(value = "/convert/direct/organize", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Reorder and organize PDF pages directly")
    public ResponseEntity<Resource> organizePdf(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "pageOrder", required = false) String pageOrder,
            @RequestParam(value = "degrees", required = false) Integer degrees) throws IOException {
        return toFileResponse(directConverter.organizePdf(file, pageOrder, degrees));
    }

    @PostMapping(value = "/convert/direct/protect", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Encrypt PDF with password protection directly")
    public ResponseEntity<Resource> protectPdf(
            @RequestParam("file") MultipartFile file,
            @RequestParam("password") String password,
            @RequestParam(value = "ownerPassword", required = false) String ownerPassword) throws IOException {
        return toFileResponse(directConverter.protectPdf(file, password, ownerPassword));
    }

    @PostMapping(value = "/convert/direct/unlock", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Decrypt and remove password from PDF directly")
    public ResponseEntity<Resource> unlockPdf(
            @RequestParam("file") MultipartFile file,
            @RequestParam("password") String password) throws IOException {
        return toFileResponse(directConverter.unlockPdf(file, password));
    }

    @PostMapping(value = "/convert/direct/watermark", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Add text watermark across PDF directly")
    public ResponseEntity<Resource> watermarkPdf(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "text", defaultValue = "CONFIDENTIAL") String text,
            @RequestParam(value = "opacity", defaultValue = "0.35") Float opacity,
            @RequestParam(value = "fontSize", defaultValue = "50") Integer fontSize) throws IOException {
        return toFileResponse(directConverter.watermarkPdf(file, text, opacity, fontSize));
    }

    @PostMapping(value = "/convert/direct/page-numbers", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Add page numbers to PDF directly")
    public ResponseEntity<Resource> addPageNumbers(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "position", defaultValue = "BOTTOM_CENTER") String position,
            @RequestParam(value = "format", defaultValue = "PAGE_X_OF_Y") String format) throws IOException {
        return toFileResponse(directConverter.addPageNumbers(file, position, format));
    }

    @PostMapping(value = "/convert/direct/edit-pdf", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Add text and signature to PDF directly")
    public ResponseEntity<Resource> editPdf(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "text", required = false) String text,
            @RequestParam(value = "x", required = false) Float x,
            @RequestParam(value = "y", required = false) Float y,
            @RequestParam(value = "fontSize", required = false) Integer fontSize,
            @RequestParam(value = "color", required = false) String color,
            @RequestParam(value = "signature", required = false) MultipartFile signature) throws IOException {
        return toFileResponse(directConverter.editPdf(file, text, x, y, fontSize, color, signature));
    }

    @PostMapping(value = "/convert/direct/image-to-text", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Extract text from images using OCR (JSON or plain text)")
    public ResponseEntity<?> imageToText(
            @RequestParam(value = "files", required = false) List<MultipartFile> files,
            @RequestParam(value = "file", required = false) MultipartFile file,
            @RequestParam(value = "language", defaultValue = "eng") String language,
            @RequestParam(value = "format", defaultValue = "json") String responseFormat) throws Exception {
        List<MultipartFile> input = normalizeFiles(file, files);
        DirectConversionResult res = directConverter.imageToText(input, language);

        if ("text".equalsIgnoreCase(responseFormat)) {
            return toFileResponse(res);
        }

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("success", true);
        body.put("tool", "IMAGE_TO_TEXT");
        body.put("language", language);
        body.put("characterCount", res.textContent() != null ? res.textContent().length() : 0);
        body.put("extractedText", res.textContent());
        body.put("durationMs", res.durationMs());

        return ResponseEntity.ok(body);
    }

    @PostMapping(value = "/convert/direct/ocr", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Extract searchable text from PDF using OCR (JSON or text)")
    public ResponseEntity<?> ocrPdf(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "language", defaultValue = "eng") String language,
            @RequestParam(value = "format", defaultValue = "json") String responseFormat) throws Exception {
        DirectConversionResult res = directConverter.ocrPdf(file, language);

        if ("text".equalsIgnoreCase(responseFormat)) {
            return toFileResponse(res);
        }

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("success", true);
        body.put("tool", "OCR_PDF");
        body.put("language", language);
        body.put("characterCount", res.textContent() != null ? res.textContent().length() : 0);
        body.put("extractedText", res.textContent());
        body.put("durationMs", res.durationMs());

        return ResponseEntity.ok(body);
    }

    /* =========================================================================
       2. Developer Data Converters (JSON, CSV, XML, Base64, Hash)
       ========================================================================= */

    @PostMapping(value = "/converters/json-to-csv", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    @Operation(summary = "Convert JSON array to CSV format")
    public ResponseEntity<?> jsonToCsv(@RequestBody Map<String, Object> body) {
        try {
            Object raw = body.get("json");
            List<Map<String, Object>> list;

            if (raw instanceof List) {
                list = (List<Map<String, Object>>) raw;
            } else if (raw instanceof String str) {
                list = objectMapper.readValue(str, new TypeReference<>() {});
            } else {
                return ResponseEntity.badRequest().body(Map.of("error", "Invalid 'json' payload: must be a JSON array or JSON string array"));
            }

            if (list.isEmpty()) {
                return ResponseEntity.ok(Map.of("success", true, "csv", ""));
            }

            Set<String> headers = new LinkedHashSet<>();
            for (Map<String, Object> map : list) {
                headers.addAll(map.keySet());
            }

            StringBuilder csv = new StringBuilder();
            List<String> safeHeaders = headers.stream()
                    .map(SecuritySanitizer::formatCsvCell)
                    .toList();
            csv.append(String.join(",", safeHeaders)).append("\n");

            for (Map<String, Object> map : list) {
                List<String> row = new ArrayList<>();
                for (String h : headers) {
                    row.add(SecuritySanitizer.formatCsvCell(map.get(h)));
                }
                csv.append(String.join(",", row)).append("\n");
            }

            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "rowCount", list.size(),
                    "columnCount", headers.size(),
                    "csv", csv.toString()
            ));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", "JSON to CSV conversion error: " + SecuritySanitizer.sanitizeErrorMessage(e.getMessage(), "Invalid JSON payload")));
        }
    }

    @PostMapping(value = "/converters/csv-to-json", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    @Operation(summary = "Convert CSV format string to JSON array")
    public ResponseEntity<?> csvToJson(@RequestBody Map<String, String> body) {
        String csv = body.get("csv");
        if (csv == null || csv.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "'csv' field is required."));
        }

        try {
            String[] lines = csv.split("\\r?\\n");
            if (lines.length == 0) {
                return ResponseEntity.ok(Map.of("success", true, "json", List.of()));
            }

            List<String> headers = SecuritySanitizer.parseCsvLine(lines[0]);
            List<Map<String, String>> result = new ArrayList<>();

            for (int i = 1; i < lines.length; i++) {
                String line = lines[i].trim();
                if (line.isEmpty()) continue;
                List<String> values = SecuritySanitizer.parseCsvLine(lines[i]);
                Map<String, String> row = new LinkedHashMap<>();
                for (int j = 0; j < headers.size(); j++) {
                    String h = headers.get(j).trim();
                    String v = j < values.size() ? values.get(j).trim() : "";
                    row.put(h, v);
                }
                result.add(row);
            }

            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "rowCount", result.size(),
                    "json", result
            ));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", "CSV to JSON conversion error: " + e.getMessage()));
        }
    }

    @PostMapping(value = "/converters/base64-encode", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    @Operation(summary = "Base64 encode a string or data")
    public ResponseEntity<?> base64Encode(@RequestBody Map<String, String> body) {
        String text = body.get("text");
        if (text == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "'text' field is required."));
        }
        String encoded = Base64.getEncoder().encodeToString(text.getBytes(StandardCharsets.UTF_8));
        return ResponseEntity.ok(Map.of("success", true, "encoded", encoded));
    }

    @PostMapping(value = "/converters/base64-decode", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    @Operation(summary = "Base64 decode a string")
    public ResponseEntity<?> base64Decode(@RequestBody Map<String, String> body) {
        String encoded = body.get("base64") != null ? body.get("base64") : body.get("encoded");
        if (encoded == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "'encoded' or 'base64' field is required."));
        }
        try {
            byte[] decoded = Base64.getDecoder().decode(encoded.replaceAll("\\s+", ""));
            return ResponseEntity.ok(Map.of("success", true, "decoded", new String(decoded, StandardCharsets.UTF_8)));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", "Invalid Base64 input string: " + e.getMessage()));
        }
    }

    @PostMapping(value = "/converters/hash", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    @Operation(summary = "Generate cryptographic hash (MD5, SHA-1, SHA-256, SHA-384, SHA-512)")
    public ResponseEntity<?> generateHash(@RequestBody Map<String, String> body) {
        String text = body.get("text");
        String algo = body.getOrDefault("algorithm", "SHA-256").trim().toUpperCase(Locale.ROOT);
        if (text == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "'text' field is required."));
        }
        if (!ALLOWED_HASH_ALGORITHMS.contains(algo)) {
            return ResponseEntity.badRequest().body(Map.of("error", "Unsupported algorithm. Allowed: MD5, SHA-1, SHA-256, SHA-384, SHA-512"));
        }

        try {
            MessageDigest md = MessageDigest.getInstance(algo);
            byte[] hash = md.digest(text.getBytes(StandardCharsets.UTF_8));
            StringBuilder hexString = new StringBuilder();
            for (byte b : hash) {
                String hex = Integer.toHexString(0xff & b);
                if (hex.length() == 1) hexString.append('0');
                hexString.append(hex);
            }
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "algorithm", algo,
                    "inputLength", text.length(),
                    "hash", hexString.toString()
            ));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", "Unsupported algorithm: " + algo));
        }
    }

    /* =========================================================================
       3. Catalog / Mobile Discovery Endpoint
       ========================================================================= */

    @GetMapping(value = "/converters", produces = MediaType.APPLICATION_JSON_VALUE)
    @Operation(summary = "List all available direct and asynchronous converter endpoints for mobile integration")
    public ResponseEntity<?> getConverterCatalog() {
        List<Map<String, Object>> converters = List.of(
                Map.of("id", "word-to-pdf", "name", "Word to PDF", "method", "POST", "endpoint", "/api/v1/convert/direct/word-to-pdf", "contentType", "multipart/form-data", "fileField", "file", "accepts", ".docx, .doc", "output", "application/pdf"),
                Map.of("id", "image-to-pdf", "name", "Image to PDF", "method", "POST", "endpoint", "/api/v1/convert/direct/image-to-pdf", "contentType", "multipart/form-data", "fileField", "files", "accepts", ".jpg, .png, .webp", "output", "application/pdf"),
                Map.of("id", "pdf-to-images", "name", "PDF to Images", "method", "POST", "endpoint", "/api/v1/convert/direct/pdf-to-images", "contentType", "multipart/form-data", "fileField", "file", "accepts", ".pdf", "output", "image/jpeg, application/zip"),
                Map.of("id", "html-to-pdf", "name", "HTML to PDF", "method", "POST", "endpoint", "/api/v1/convert/direct/html-to-pdf", "contentType", "multipart/form-data", "fileField", "file or text param 'html'", "accepts", ".html, HTML text", "output", "application/pdf"),
                Map.of("id", "compress-pdf", "name", "Compress PDF", "method", "POST", "endpoint", "/api/v1/convert/direct/compress-pdf", "contentType", "multipart/form-data", "fileField", "file", "accepts", ".pdf", "output", "application/pdf"),
                Map.of("id", "compress-image", "name", "Compress Image", "method", "POST", "endpoint", "/api/v1/convert/direct/compress-image", "contentType", "multipart/form-data", "fileField", "files", "accepts", ".jpg, .png, .webp", "output", "image/jpeg, application/zip"),
                Map.of("id", "merge-pdf", "name", "Merge PDF", "method", "POST", "endpoint", "/api/v1/convert/direct/merge", "contentType", "multipart/form-data", "fileField", "files", "accepts", "multiple .pdf", "output", "application/pdf"),
                Map.of("id", "split-pdf", "name", "Split PDF", "method", "POST", "endpoint", "/api/v1/convert/direct/split", "contentType", "multipart/form-data", "fileField", "file", "accepts", ".pdf", "output", "application/pdf, application/zip"),
                Map.of("id", "crop-pdf", "name", "Crop PDF", "method", "POST", "endpoint", "/api/v1/convert/direct/crop", "contentType", "multipart/form-data", "fileField", "file", "accepts", ".pdf", "output", "application/pdf"),
                Map.of("id", "rotate-pdf", "name", "Rotate PDF", "method", "POST", "endpoint", "/api/v1/convert/direct/rotate", "contentType", "multipart/form-data", "fileField", "file", "accepts", ".pdf", "output", "application/pdf"),
                Map.of("id", "delete-pages", "name", "Delete PDF Pages", "method", "POST", "endpoint", "/api/v1/convert/direct/delete-pages", "contentType", "multipart/form-data", "fileField", "file", "accepts", ".pdf", "output", "application/pdf"),
                Map.of("id", "extract-pages", "name", "Extract PDF Pages", "method", "POST", "endpoint", "/api/v1/convert/direct/extract-pages", "contentType", "multipart/form-data", "fileField", "file", "accepts", ".pdf", "output", "application/pdf"),
                Map.of("id", "organize-pdf", "name", "Organize PDF", "method", "POST", "endpoint", "/api/v1/convert/direct/organize", "contentType", "multipart/form-data", "fileField", "file", "accepts", ".pdf", "output", "application/pdf"),
                Map.of("id", "protect-pdf", "name", "Protect PDF", "method", "POST", "endpoint", "/api/v1/convert/direct/protect", "contentType", "multipart/form-data", "fileField", "file", "accepts", ".pdf", "output", "application/pdf"),
                Map.of("id", "unlock-pdf", "name", "Unlock PDF", "method", "POST", "endpoint", "/api/v1/convert/direct/unlock", "contentType", "multipart/form-data", "fileField", "file", "accepts", ".pdf", "output", "application/pdf"),
                Map.of("id", "watermark-pdf", "name", "Watermark PDF", "method", "POST", "endpoint", "/api/v1/convert/direct/watermark", "contentType", "multipart/form-data", "fileField", "file", "accepts", ".pdf", "output", "application/pdf"),
                Map.of("id", "page-numbers", "name", "Add Page Numbers", "method", "POST", "endpoint", "/api/v1/convert/direct/page-numbers", "contentType", "multipart/form-data", "fileField", "file", "accepts", ".pdf", "output", "application/pdf"),
                Map.of("id", "edit-pdf", "name", "Edit PDF", "method", "POST", "endpoint", "/api/v1/convert/direct/edit-pdf", "contentType", "multipart/form-data", "fileField", "file", "accepts", ".pdf", "output", "application/pdf"),
                Map.of("id", "image-to-text", "name", "Image to Text (OCR)", "method", "POST", "endpoint", "/api/v1/convert/direct/image-to-text", "contentType", "multipart/form-data", "fileField", "files", "accepts", ".jpg, .png", "output", "application/json, text/plain"),
                Map.of("id", "ocr-pdf", "name", "OCR PDF", "method", "POST", "endpoint", "/api/v1/convert/direct/ocr", "contentType", "multipart/form-data", "fileField", "file", "accepts", ".pdf", "output", "application/json, text/plain"),
                Map.of("id", "json-to-csv", "name", "JSON to CSV", "method", "POST", "endpoint", "/api/v1/converters/json-to-csv", "contentType", "application/json", "output", "application/json"),
                Map.of("id", "csv-to-json", "name", "CSV to JSON", "method", "POST", "endpoint", "/api/v1/converters/csv-to-json", "contentType", "application/json", "output", "application/json"),
                Map.of("id", "base64-encode", "name", "Base64 Encode", "method", "POST", "endpoint", "/api/v1/converters/base64-encode", "contentType", "application/json", "output", "application/json"),
                Map.of("id", "base64-decode", "name", "Base64 Decode", "method", "POST", "endpoint", "/api/v1/converters/base64-decode", "contentType", "application/json", "output", "application/json"),
                Map.of("id", "hash-generator", "name", "Cryptographic Hash", "method", "POST", "endpoint", "/api/v1/converters/hash", "contentType", "application/json", "output", "application/json")
        );

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("platform", "Kuwy Mobile Converter Hub");
        response.put("version", "v1");
        response.put("totalConverters", converters.size());
        response.put("authHeader", "Authorization: Bearer <token>");
        response.put("converters", converters);

        return ResponseEntity.ok(response);
    }
}
