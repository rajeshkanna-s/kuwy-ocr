package com.kuwy.ocr.pdf.controller;

import com.kuwy.ocr.pdf.dto.PdfJobResponse;
import com.kuwy.ocr.pdf.dto.PdfToolParams;
import com.kuwy.ocr.pdf.model.PdfToolType;
import com.kuwy.ocr.pdf.service.PdfJobService;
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
import java.util.Arrays;
import java.util.List;

@RestController
@RequestMapping("/api/v1")
@Tag(name = "PDF Utility Platform API", description = "Endpoints for PDF operations (merge, split, rotate, compress, convert, watermark, protect, ocr)")
public class PdfToolsController {

    private final PdfJobService jobService;

    public PdfToolsController(PdfJobService jobService) {
        this.jobService = jobService;
    }

    private String resolveSource(HttpServletRequest request) {
        String h = request.getHeader("X-Client-Source");
        return (h != null && !h.isBlank()) ? h.toUpperCase() : "API";
    }

    /* -------------------------------------------------------------
       Module 1 — Organize PDF
       ------------------------------------------------------------- */

    @PostMapping(value = "/organize/merge", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Merge multiple PDF files into a single document")
    public ResponseEntity<PdfJobResponse> mergePdfs(
            @Parameter(description = "Two or more PDF files to merge")
            @RequestParam("files") List<MultipartFile> files,
            HttpServletRequest request) {
        PdfJobResponse res = jobService.submitJob(PdfToolType.MERGE, files, null, resolveSource(request));
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(res);
    }

    @PostMapping(value = "/organize/split", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Split PDF into individual pages or specific page ranges")
    public ResponseEntity<PdfJobResponse> splitPdf(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "pageRanges", required = false) String pageRanges,
            HttpServletRequest request) {
        PdfToolParams params = PdfToolParams.builder().pageRanges(pageRanges).build();
        PdfJobResponse res = jobService.submitJob(PdfToolType.SPLIT, List.of(file), params, resolveSource(request));
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(res);
    }

    @PostMapping(value = "/organize/rotate", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Rotate PDF pages by 90, 180, or 270 degrees")
    public ResponseEntity<PdfJobResponse> rotatePdf(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "degrees", defaultValue = "90") int degrees,
            HttpServletRequest request) {
        PdfToolParams params = PdfToolParams.builder().degrees(degrees).build();
        PdfJobResponse res = jobService.submitJob(PdfToolType.ROTATE, List.of(file), params, resolveSource(request));
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(res);
    }

    @PostMapping(value = "/organize/delete-pages", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Delete specific pages from a PDF")
    public ResponseEntity<PdfJobResponse> deletePages(
            @RequestParam("file") MultipartFile file,
            @RequestParam("pages") List<Integer> pages,
            HttpServletRequest request) {
        PdfToolParams params = PdfToolParams.builder().pages(pages).build();
        PdfJobResponse res = jobService.submitJob(PdfToolType.DELETE_PAGES, List.of(file), params, resolveSource(request));
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(res);
    }

    @PostMapping(value = "/organize/extract-pages", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Extract specific pages from a PDF into a new document")
    public ResponseEntity<PdfJobResponse> extractPages(
            @RequestParam("file") MultipartFile file,
            @RequestParam("pages") List<Integer> pages,
            HttpServletRequest request) {
        PdfToolParams params = PdfToolParams.builder().pages(pages).build();
        PdfJobResponse res = jobService.submitJob(PdfToolType.EXTRACT_PAGES, List.of(file), params, resolveSource(request));
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(res);
    }

    /* -------------------------------------------------------------
       Module 2 — Optimize PDF
       ------------------------------------------------------------- */

    @PostMapping(value = "/optimize/compress", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Compress PDF document to reduce file size")
    public ResponseEntity<PdfJobResponse> compressPdf(
            @RequestParam("file") MultipartFile file,
            HttpServletRequest request) {
        PdfJobResponse res = jobService.submitJob(PdfToolType.COMPRESS, List.of(file), null, resolveSource(request));
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(res);
    }

    @PostMapping(value = "/optimize/ocr", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Perform high-precision OCR on scanned PDF pages")
    public ResponseEntity<PdfJobResponse> ocrPdf(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "language", defaultValue = "eng") String language,
            HttpServletRequest request) {
        PdfToolParams params = PdfToolParams.builder().ocrLanguage(language).build();
        PdfJobResponse res = jobService.submitJob(PdfToolType.OCR, List.of(file), params, resolveSource(request));
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(res);
    }

    /* -------------------------------------------------------------
       Module 3 — Convert to / from PDF
       ------------------------------------------------------------- */

    @PostMapping(value = "/convert/word-to-pdf", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Convert Word documents (DOC, DOCX) to PDF")
    public ResponseEntity<PdfJobResponse> wordToPdf(
            @RequestParam("file") MultipartFile file,
            HttpServletRequest request) {
        PdfJobResponse res = jobService.submitJob(PdfToolType.WORD_TO_PDF, List.of(file), null, resolveSource(request));
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(res);
    }

    @PostMapping(value = "/convert/images-to-pdf", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Convert JPG, PNG, and WebP images into a single PDF")
    public ResponseEntity<PdfJobResponse> imagesToPdf(
            @RequestParam("files") List<MultipartFile> files,
            HttpServletRequest request) {
        PdfJobResponse res = jobService.submitJob(PdfToolType.IMAGES_TO_PDF, files, null, resolveSource(request));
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
        PdfJobResponse res = jobService.submitJob(PdfToolType.PDF_TO_IMAGES, List.of(file), params, resolveSource(request));
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(res);
    }

    /* -------------------------------------------------------------
       Module 4 — Edit PDF
       ------------------------------------------------------------- */

    @PostMapping(value = "/edit/watermark", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Add text watermark across PDF pages")
    public ResponseEntity<PdfJobResponse> watermarkPdf(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "text", defaultValue = "CONFIDENTIAL") String text,
            @RequestParam(value = "opacity", defaultValue = "0.35") float opacity,
            @RequestParam(value = "fontSize", defaultValue = "50") int fontSize,
            HttpServletRequest request) {
        PdfToolParams params = PdfToolParams.builder()
                .watermarkText(text)
                .watermarkOpacity(opacity)
                .watermarkFontSize(fontSize)
                .build();
        PdfJobResponse res = jobService.submitJob(PdfToolType.WATERMARK, List.of(file), params, resolveSource(request));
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
        PdfJobResponse res = jobService.submitJob(PdfToolType.PAGE_NUMBERS, List.of(file), params, resolveSource(request));
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(res);
    }

    /* -------------------------------------------------------------
       Module 5 — Security
       ------------------------------------------------------------- */

    @PostMapping(value = "/security/protect", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Encrypt PDF with password protection")
    public ResponseEntity<PdfJobResponse> protectPdf(
            @RequestParam("file") MultipartFile file,
            @RequestParam("password") String password,
            @RequestParam(value = "ownerPassword", required = false) String ownerPassword,
            HttpServletRequest request) {
        PdfToolParams params = PdfToolParams.builder()
                .password(password)
                .ownerPassword(ownerPassword)
                .build();
        PdfJobResponse res = jobService.submitJob(PdfToolType.PROTECT, List.of(file), params, resolveSource(request));
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(res);
    }

    @PostMapping(value = "/security/unlock", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Remove password security from PDF")
    public ResponseEntity<PdfJobResponse> unlockPdf(
            @RequestParam("file") MultipartFile file,
            @RequestParam("password") String password,
            HttpServletRequest request) {
        PdfToolParams params = PdfToolParams.builder().password(password).build();
        PdfJobResponse res = jobService.submitJob(PdfToolType.UNLOCK, List.of(file), params, resolveSource(request));
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(res);
    }

    /* -------------------------------------------------------------
       Job Monitoring & File Download
       ------------------------------------------------------------- */

    @GetMapping("/jobs/{jobId}")
    @Operation(summary = "Check asynchronous PDF processing job status")
    public ResponseEntity<PdfJobResponse> getJobStatus(@PathVariable("jobId") String jobId) {
        return ResponseEntity.ok(jobService.getJobStatus(jobId));
    }

    @GetMapping("/jobs/{jobId}/download")
    @Operation(summary = "Download completed processed PDF or ZIP output")
    public ResponseEntity<Resource> downloadJobOutput(@PathVariable("jobId") String jobId) {
        File file = jobService.getJobOutputFile(jobId);
        String name = file.getName();
        MediaType mediaType = name.endsWith(".zip") ? MediaType.parseMediaType("application/zip")
                : (name.endsWith(".txt") ? MediaType.TEXT_PLAIN : MediaType.APPLICATION_PDF);

        return ResponseEntity.ok()
                .contentType(mediaType)
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + name + "\"")
                .body(new FileSystemResource(file));
    }

    @GetMapping("/history")
    @Operation(summary = "Get recent PDF utility processing operations")
    public ResponseEntity<List<PdfJobResponse>> getHistory(
            @RequestParam(value = "limit", defaultValue = "20") int limit) {
        return ResponseEntity.ok(jobService.listRecentJobs(limit));
    }
}

