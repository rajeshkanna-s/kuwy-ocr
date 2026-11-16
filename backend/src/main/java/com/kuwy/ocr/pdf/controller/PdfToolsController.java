package com.kuwy.ocr.pdf.controller;

import com.kuwy.ocr.pdf.dto.PdfJobResponse;
import com.kuwy.ocr.pdf.dto.PdfToolParams;
import com.kuwy.ocr.pdf.model.PdfToolType;
import com.kuwy.ocr.pdf.service.PdfJobService;
import com.kuwy.ocr.security.SecuritySanitizer;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.File;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1")
@Tag(name = "PDF Utility Platform API", description = "Endpoints for PDF operations (merge, split, rotate, compress, convert, watermark, protect, ocr)")
public class PdfToolsController {

    private final PdfJobService jobService;

    public PdfToolsController(PdfJobService jobService) {
        this.jobService = jobService;
    }

    private String resolveSource(HttpServletRequest request) {
        return SecuritySanitizer.sanitizeClientSource(request.getHeader("X-Client-Source"), "API");
    }

    /* -------------------------------------------------------------
       Module 1 Ã¢â‚¬â€ Organize PDF
       ------------------------------------------------------------- */

    @PostMapping(value = "/organize/merge", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Merge multiple PDF files into a single document")
    public ResponseEntity<PdfJobResponse> mergePdfs(
            @Parameter(description = "Two or more PDF files to merge")
            @RequestParam("files") List<MultipartFile> files,
            HttpServletRequest request) {
        PdfJobResponse res = jobService.submitJob(PdfToolType.MERGE, files, null, resolveSource(request), authenticatedEmail(request));
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(res);
    }

    @PostMapping(value = "/organize/split", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Split PDF into individual pages or specific page ranges")
    public ResponseEntity<PdfJobResponse> splitPdf(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "pageRanges", required = false) String pageRanges,
            HttpServletRequest request) {
        PdfToolParams params = PdfToolParams.builder().pageRanges(pageRanges).build();
        PdfJobResponse res = jobService.submitJob(PdfToolType.SPLIT, List.of(file), params, resolveSource(request), authenticatedEmail(request));
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(res);
    }

    @PostMapping(value = "/organize/rotate", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Rotate PDF pages by 90, 180, or 270 degrees")
    public ResponseEntity<PdfJobResponse> rotatePdf(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "degrees", defaultValue = "90") int degrees,
            HttpServletRequest request) {
        PdfToolParams params = PdfToolParams.builder().degrees(degrees).build();
        PdfJobResponse res = jobService.submitJob(PdfToolType.ROTATE, List.of(file), params, resolveSource(request), authenticatedEmail(request));
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(res);
    }

    @PostMapping(value = "/organize/delete-pages", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Delete specific pages from a PDF")
    public ResponseEntity<PdfJobResponse> deletePages(
            @RequestParam("file") MultipartFile file,
            @RequestParam("pages") List<Integer> pages,
            HttpServletRequest request) {
        PdfToolParams params = PdfToolParams.builder().pages(pages).build();
        PdfJobResponse res = jobService.submitJob(PdfToolType.DELETE_PAGES, List.of(file), params, resolveSource(request), authenticatedEmail(request));
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(res);
    }

    @PostMapping(value = "/organize/extract-pages", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Extract specific pages from a PDF into a new document")
    public ResponseEntity<PdfJobResponse> extractPages(
            @RequestParam("file") MultipartFile file,
            @RequestParam("pages") List<Integer> pages,
            HttpServletRequest request) {
        PdfToolParams params = PdfToolParams.builder().pages(pages).build();
        PdfJobResponse res = jobService.submitJob(PdfToolType.EXTRACT_PAGES, List.of(file), params, resolveSource(request), authenticatedEmail(request));
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(res);
    }

    /* -------------------------------------------------------------
       Module 2 Ã¢â‚¬â€ Optimize PDF
       ------------------------------------------------------------- */

    @PostMapping(value = "/optimize/compress", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Compress PDF document to reduce file size")
    public ResponseEntity<PdfJobResponse> compressPdf(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "level", defaultValue = "MEDIUM") String level,
            @RequestParam(value = "compressionPercent", required = false) Integer compressionPercent,
            HttpServletRequest request) {
        PdfToolParams params = PdfToolParams.builder()
                .compressionLevel(level)
                .compressionPercent(compressionPercent)
                .build();
        PdfJobResponse res = jobService.submitJob(PdfToolType.COMPRESS, List.of(file), params, resolveSource(request), authenticatedEmail(request));
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(res);
    }

    @PostMapping(value = "/optimize/ocr", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Perform high-precision OCR on scanned PDF pages")
    public ResponseEntity<PdfJobResponse> ocrPdf(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "language", defaultValue = "eng") String language,
            @RequestParam(value = "dpi", defaultValue = "200") int dpi,
            HttpServletRequest request) {
        PdfToolParams params = PdfToolParams.builder().ocrLanguage(language).dpi(dpi).build();
        PdfJobResponse res = jobService.submitJob(PdfToolType.OCR, List.of(file), params, resolveSource(request), authenticatedEmail(request));
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(res);
    }

    /* -------------------------------------------------------------
       Module 3 Ã¢â‚¬â€ Convert to / from PDF
       ------------------------------------------------------------- */

    @PostMapping(value = "/convert/word-to-pdf", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Convert Word documents (DOC, DOCX) to PDF")
    public ResponseEntity<PdfJobResponse> wordToPdf(
            @RequestParam("file") MultipartFile file,
            HttpServletRequest request) {
        PdfJobResponse res = jobService.submitJob(PdfToolType.WORD_TO_PDF, List.of(file), null, resolveSource(request), authenticatedEmail(request));
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(res);
    }

    @PostMapping(value = "/convert/images-to-pdf", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Convert JPG, PNG, and WebP images into a single PDF")
    public ResponseEntity<PdfJobResponse> imagesToPdf(
            @RequestParam("files") List<MultipartFile> files,
            HttpServletRequest request) {
        PdfJobResponse res = jobService.submitJob(PdfToolType.IMAGES_TO_PDF, files, null, resolveSource(request), authenticatedEmail(request));
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(res);
    }

    @PostMapping(value = "/convert/pdf-to-images", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Convert PDF pages to high-resolution JPG or PNG images")
    public ResponseEntity<PdfJobResponse> pdfToImages(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "format", defaultValue = "jpg") String format,
            @RequestParam(value = "dpi", defaultValue = "150") int dpi,
            HttpServletRequest request) {
        PdfToolParams params = PdfToolParams.builder().imageFormat(format).dpi(dpi).build();
        PdfJobResponse res = jobService.submitJob(PdfToolType.PDF_TO_IMAGES, List.of(file), params, resolveSource(request), authenticatedEmail(request));
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(res);
    }

    /* -------------------------------------------------------------
       Module 4 Ã¢â‚¬â€ Edit PDF
       ------------------------------------------------------------- */

    @PostMapping(value = "/edit/watermark", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Add text watermark across PDF pages")
    public ResponseEntity<PdfJobResponse> watermarkPdf(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "text", defaultValue = "CONFIDENTIAL") String text,
            @RequestParam(value = "opacity", defaultValue = "0.35") float opacity,
            @RequestParam(value = "fontSize", defaultValue = "50") int fontSize,
            @RequestParam(value = "xPercent", required = false) Float xPercent,
            @RequestParam(value = "yPercent", required = false) Float yPercent,
            @RequestParam(value = "angle", required = false) Float angle,
            @RequestParam(value = "color", required = false) String color,
            @RequestParam(value = "cropEnabled", required = false) Boolean cropEnabled,
            @RequestParam(value = "top", required = false) Float cropTop,
            @RequestParam(value = "bottom", required = false) Float cropBottom,
            @RequestParam(value = "left", required = false) Float cropLeft,
            @RequestParam(value = "right", required = false) Float cropRight,
            HttpServletRequest request) {
        PdfToolParams params = PdfToolParams.builder()
                .watermarkText(text)
                .watermarkOpacity(opacity)
                .watermarkFontSize(fontSize)
                .watermarkXPercent(xPercent)
                .watermarkYPercent(yPercent)
                .watermarkAngle(angle)
                .watermarkColor(color)
                .cropEnabled(cropEnabled)
                .cropMarginTop(cropTop)
                .cropMarginBottom(cropBottom)
                .cropMarginLeft(cropLeft)
                .cropMarginRight(cropRight)
                .build();
        PdfJobResponse res = jobService.submitJob(PdfToolType.WATERMARK, List.of(file), params, resolveSource(request), authenticatedEmail(request));
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(res);
    }

    @PostMapping(value = "/edit/page-numbers", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Add page numbers to PDF")
    public ResponseEntity<PdfJobResponse> addPageNumbers(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "position", defaultValue = "BOTTOM_CENTER") String position,
            @RequestParam(value = "format", defaultValue = "PAGE_X_OF_Y") String format,
            HttpServletRequest request) {
        PdfToolParams params = PdfToolParams.builder()
                .pageNumberPosition(position)
                .pageNumberFormat(format)
                .build();
        PdfJobResponse res = jobService.submitJob(PdfToolType.PAGE_NUMBERS, List.of(file), params, resolveSource(request), authenticatedEmail(request));
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(res);
    }

    /* -------------------------------------------------------------
       Module 5 Ã¢â‚¬â€ Security
       ------------------------------------------------------------- */

    @PostMapping(value = "/security/protect", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Encrypt PDF with password protection")
    public ResponseEntity<PdfJobResponse> protectPdf(
            @RequestParam("file") MultipartFile file,
            @RequestParam("password") String password,
            @RequestParam(value = "ownerPassword", required = false) String ownerPassword,
            @RequestParam(value = "encryptionBits", defaultValue = "128") int encryptionBits,
            HttpServletRequest request) {
        PdfToolParams params = PdfToolParams.builder()
                .password(password)
                .ownerPassword(ownerPassword)
                .encryptionBits(encryptionBits)
                .build();
        PdfJobResponse res = jobService.submitJob(PdfToolType.PROTECT, List.of(file), params, resolveSource(request), authenticatedEmail(request));
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(res);
    }

    @PostMapping(value = "/security/unlock", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Remove password security from PDF")
    public ResponseEntity<PdfJobResponse> unlockPdf(
            @RequestParam("file") MultipartFile file,
            @RequestParam("password") String password,
            HttpServletRequest request) {
        PdfToolParams params = PdfToolParams.builder().password(password).build();
        PdfJobResponse res = jobService.submitJob(PdfToolType.UNLOCK, List.of(file), params, resolveSource(request), authenticatedEmail(request));
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(res);
    }

    @PostMapping(value = "/security/check-encrypted", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Verify whether an uploaded PDF is password-protected / encrypted")
    public ResponseEntity<Map<String, Object>> checkEncrypted(
            @RequestParam("file") MultipartFile file,
            HttpServletRequest request) {
        authenticatedEmail(request);
        return ResponseEntity.ok(jobService.checkPdfEncrypted(file));
    }

    private List<MultipartFile> resolveFiles(MultipartFile file, List<MultipartFile> files) {
        if (files != null && !files.isEmpty()) {
            List<MultipartFile> valid = files.stream().filter(f -> f != null && !f.isEmpty()).toList();
            if (!valid.isEmpty()) return valid;
        }
        if (file != null && !file.isEmpty()) {
            return List.of(file);
        }
        return List.of();
    }

    /* -------------------------------------------------------------
       Module 6 Ã¢â‚¬â€ Extended Tools (Crop, Compress Image, Edit PDF, Image to Text, Organize, HTML to PDF)
       ------------------------------------------------------------- */

    @PostMapping(value = "/edit/crop", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Crop PDF margins and resize pages")
    public ResponseEntity<PdfJobResponse> cropPdf(
            @RequestParam(value = "file", required = false) MultipartFile file,
            @RequestParam(value = "files", required = false) List<MultipartFile> files,
            @RequestParam(value = "top", required = false) Float top,
            @RequestParam(value = "bottom", required = false) Float bottom,
            @RequestParam(value = "left", required = false) Float left,
            @RequestParam(value = "right", required = false) Float right,
            HttpServletRequest request) {
        PdfToolParams params = PdfToolParams.builder()
                .cropMarginTop(top)
                .cropMarginBottom(bottom)
                .cropMarginLeft(left)
                .cropMarginRight(right)
                .build();
        List<MultipartFile> inputFiles = resolveFiles(file, files);
        PdfJobResponse res = jobService.submitJob(PdfToolType.CROP_PDF, inputFiles, params, resolveSource(request), authenticatedEmail(request));
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(res);
    }

    @PostMapping(value = "/optimize/compress-image", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Compress JPG, PNG, and WebP images")
    public ResponseEntity<PdfJobResponse> compressImage(
            @RequestParam(value = "file", required = false) MultipartFile file,
            @RequestParam(value = "files", required = false) List<MultipartFile> files,
            @RequestParam(value = "quality", defaultValue = "0.7") float quality,
            HttpServletRequest request) {
        PdfToolParams params = PdfToolParams.builder().imageQuality(quality).build();
        List<MultipartFile> inputFiles = resolveFiles(file, files);
        PdfJobResponse res = jobService.submitJob(PdfToolType.COMPRESS_IMAGE, inputFiles, params, resolveSource(request), authenticatedEmail(request));
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(res);
    }

    @PostMapping(value = "/edit/edit-pdf", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Add text, signatures, and redaction blackout boxes to PDF")
    public ResponseEntity<PdfJobResponse> editPdf(
            @RequestParam(value = "file", required = false) MultipartFile file,
            @RequestParam(value = "files", required = false) List<MultipartFile> files,
            @RequestParam(value = "signature", required = false) MultipartFile signature,
            @RequestParam(value = "text", required = false) String text,
            @RequestParam(value = "x", required = false) Float x,
            @RequestParam(value = "y", required = false) Float y,
            @RequestParam(value = "fontSize", required = false) Integer fontSize,
            @RequestParam(value = "color", required = false) String color,
            @RequestParam(value = "textAnnotations", required = false) String textAnnotations,
            @RequestParam(value = "signatureDataUrl", required = false) String signatureDataUrl,
            @RequestParam(value = "signaturePage", required = false) Integer signaturePage,
            @RequestParam(value = "signatureX", required = false) Float signatureX,
            @RequestParam(value = "signatureY", required = false) Float signatureY,
            @RequestParam(value = "signatureWidth", required = false) Float signatureWidth,
            @RequestParam(value = "signatureHeight", required = false) Float signatureHeight,
            @RequestParam(value = "targetPage", required = false) Integer targetPage,
            @RequestParam(value = "redactionBoxes", required = false) String redactionBoxes,
            HttpServletRequest request) {
        PdfToolParams params = PdfToolParams.builder()
                .customText(text)
                .xPosition(x)
                .yPosition(y)
                .customFontSize(fontSize)
                .textColor(color)
                .textAnnotations(textAnnotations)
                .signatureDataUrl(signatureDataUrl)
                .signaturePage(signaturePage)
                .signatureX(signatureX)
                .signatureY(signatureY)
                .signatureWidth(signatureWidth)
                .signatureHeight(signatureHeight)
                .targetPage(targetPage)
                .redactionBoxes(redactionBoxes)
                .build();
        List<MultipartFile> inputFiles = new ArrayList<>(resolveFiles(file, files));
        if (signature != null && !signature.isEmpty()) {
            inputFiles.add(signature);
        }
        PdfJobResponse res = jobService.submitJob(PdfToolType.EDIT_PDF, inputFiles, params, resolveSource(request), authenticatedEmail(request));
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(res);
    }

    @PostMapping(value = "/pipeline/execute", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Execute a multi-step PDF workflow pipeline (Merge -> Compress -> Watermark -> Page Numbers -> AES Protect)")
    public ResponseEntity<PdfJobResponse> executePipeline(
            @RequestParam(value = "file", required = false) MultipartFile file,
            @RequestParam(value = "files", required = false) List<MultipartFile> files,
            @RequestParam(value = "pipelineSteps", defaultValue = "MERGE,COMPRESS,WATERMARK,PAGE_NUMBERS") String pipelineSteps,
            @RequestParam(value = "compressionLevel", defaultValue = "MEDIUM") String compressionLevel,
            @RequestParam(value = "compressionPercent", required = false) Integer compressionPercent,
            @RequestParam(value = "watermarkText", defaultValue = "KUWY VERIFIED") String watermarkText,
            @RequestParam(value = "watermarkOpacity", defaultValue = "0.28") Float watermarkOpacity,
            @RequestParam(value = "watermarkFontSize", required = false) Integer watermarkFontSize,
            @RequestParam(value = "watermarkXPercent", required = false) Float watermarkXPercent,
            @RequestParam(value = "watermarkYPercent", required = false) Float watermarkYPercent,
            @RequestParam(value = "watermarkAngle", required = false) Float watermarkAngle,
            @RequestParam(value = "watermarkColor", required = false) String watermarkColor,
            @RequestParam(value = "pageNumberPosition", defaultValue = "BOTTOM_RIGHT") String pageNumberPosition,
            @RequestParam(value = "pageNumberFormat", defaultValue = "PAGE_X_OF_Y") String pageNumberFormat,
            @RequestParam(value = "password", required = false) String password,
            @RequestParam(value = "encryptionBits", defaultValue = "256") Integer encryptionBits,
            @RequestParam(value = "pageOrder", required = false) String pageOrder,
            @RequestParam(value = "degrees", required = false) Integer degrees,
            HttpServletRequest request) {
        PdfToolParams params = PdfToolParams.builder()
                .pipelineSteps(pipelineSteps)
                .compressionLevel(compressionLevel)
                .compressionPercent(compressionPercent)
                .watermarkText(watermarkText)
                .watermarkOpacity(watermarkOpacity)
                .watermarkFontSize(watermarkFontSize)
                .watermarkXPercent(watermarkXPercent)
                .watermarkYPercent(watermarkYPercent)
                .watermarkAngle(watermarkAngle)
                .watermarkColor(watermarkColor)
                .pageNumberPosition(pageNumberPosition)
                .pageNumberFormat(pageNumberFormat)
                .password(password)
                .encryptionBits(encryptionBits)
                .pageOrder(pageOrder)
                .degrees(degrees)
                .build();
        List<MultipartFile> inputFiles = resolveFiles(file, files);
        PdfJobResponse res = jobService.submitJob(PdfToolType.PIPELINE, inputFiles, params, resolveSource(request), authenticatedEmail(request));
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(res);
    }

    @PostMapping(value = "/preview-thumbnails", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Render interactive visual page thumbnails for a PDF document")
    public ResponseEntity<Map<String, Object>> previewThumbnails(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "maxPages", defaultValue = "24") int maxPages,
            HttpServletRequest request) {
        authenticatedEmail(request);
        return ResponseEntity.ok(jobService.renderThumbnailsForUpload(file, maxPages));
    }

    @PostMapping(value = "/optimize/image-to-text", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Extract text from images using OCR")
    public ResponseEntity<PdfJobResponse> imageToText(
            @RequestParam(value = "file", required = false) MultipartFile file,
            @RequestParam(value = "files", required = false) List<MultipartFile> files,
            @RequestParam(value = "language", defaultValue = "eng") String language,
            HttpServletRequest request) {
        PdfToolParams params = PdfToolParams.builder().ocrLanguage(language).build();
        List<MultipartFile> inputFiles = resolveFiles(file, files);
        PdfJobResponse res = jobService.submitJob(PdfToolType.IMAGE_TO_TEXT, inputFiles, params, resolveSource(request), authenticatedEmail(request));
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(res);
    }

    @PostMapping(value = "/organize/organize-pdf", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Reorder, rotate, and organize PDF pages")
    public ResponseEntity<PdfJobResponse> organizePdf(
            @RequestParam(value = "file", required = false) MultipartFile file,
            @RequestParam(value = "files", required = false) List<MultipartFile> files,
            @RequestParam(value = "pageOrder", required = false) String pageOrder,
            @RequestParam(value = "degrees", required = false) Integer degrees,
            HttpServletRequest request) {
        PdfToolParams params = PdfToolParams.builder()
                .pageOrder(pageOrder)
                .degrees(degrees)
                .build();
        List<MultipartFile> inputFiles = resolveFiles(file, files);
        PdfJobResponse res = jobService.submitJob(PdfToolType.ORGANIZE_PDF, inputFiles, params, resolveSource(request), authenticatedEmail(request));
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(res);
    }

    @PostMapping(value = "/convert/html-to-pdf", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Convert HTML code or files to PDF")
    public ResponseEntity<PdfJobResponse> htmlToPdf(
            @RequestParam(value = "file", required = false) MultipartFile file,
            @RequestParam(value = "files", required = false) List<MultipartFile> files,
            @RequestParam(value = "html", required = false) String html,
            HttpServletRequest request) {
        PdfToolParams params = PdfToolParams.builder().htmlContent(html).build();
        List<MultipartFile> inputFiles = resolveFiles(file, files);
        PdfJobResponse res = jobService.submitJob(PdfToolType.HTML_TO_PDF, inputFiles, params, resolveSource(request), authenticatedEmail(request));
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(res);
    }

    /* -------------------------------------------------------------
       Job Monitoring & File Download
       ------------------------------------------------------------- */

    @GetMapping("/jobs/{jobId}")
    @Operation(summary = "Check asynchronous PDF processing job status")
    public ResponseEntity<PdfJobResponse> getJobStatus(@PathVariable("jobId") String jobId, HttpServletRequest request) {
        return ResponseEntity.ok(jobService.getJobStatus(jobId, authenticatedEmail(request), isAdmin(request)));
    }

    @GetMapping("/jobs/{jobId}/download")
    @Operation(summary = "Download completed processed PDF or ZIP output")
    public ResponseEntity<Resource> downloadJobOutput(@PathVariable("jobId") String jobId, HttpServletRequest request) {
        File file = jobService.getJobOutputFile(jobId, authenticatedEmail(request), isAdmin(request));
        String name = file.getName().toLowerCase();
        MediaType mediaType;
        if (name.endsWith(".zip")) {
            mediaType = MediaType.parseMediaType("application/zip");
        } else if (name.endsWith(".txt")) {
            mediaType = MediaType.TEXT_PLAIN;
        } else if (name.endsWith(".jpg") || name.endsWith(".jpeg")) {
            mediaType = MediaType.IMAGE_JPEG;
        } else if (name.endsWith(".png")) {
            mediaType = MediaType.IMAGE_PNG;
        } else {
            mediaType = MediaType.APPLICATION_PDF;
        }

        String safeName = SecuritySanitizer.sanitizeFilenameForHeader(file.getName(), "output.pdf");
        return ResponseEntity.ok()
                .contentType(mediaType)
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + safeName + "\"")
                .body(new FileSystemResource(file));
    }

    @GetMapping("/history")
    @Operation(summary = "Get recent PDF utility processing operations")
    public ResponseEntity<List<PdfJobResponse>> getHistory(
            @RequestParam(value = "limit", defaultValue = "20") int limit,
            HttpServletRequest request) {
        return ResponseEntity.ok(jobService.listRecentJobs(
                SecuritySanitizer.clampLimit(limit, 1, 200),
                authenticatedEmail(request),
                isAdmin(request)));
    }

    @GetMapping("/history/my")
    @Operation(summary = "Get recent PDF utility processing operations strictly owned by the authenticated user")
    public ResponseEntity<List<PdfJobResponse>> getMyHistory(
            @RequestParam(value = "limit", defaultValue = "30") int limit,
            HttpServletRequest request) {
        return ResponseEntity.ok(jobService.listRecentJobs(
                SecuritySanitizer.clampLimit(limit, 1, 200),
                authenticatedEmail(request),
                false));
    }

    private String authenticatedEmail(HttpServletRequest request) {
        Object email = request.getAttribute("AUTHENTICATED_USER_EMAIL");
        if (email == null || email.toString().isBlank()) {
            throw new SecurityException("Authenticated user is required");
        }
        return email.toString();
    }

    private boolean isAdmin(HttpServletRequest request) {
        return "ROLE_ADMIN".equals(request.getAttribute("AUTHENTICATED_USER_ROLE"));
    }
}


