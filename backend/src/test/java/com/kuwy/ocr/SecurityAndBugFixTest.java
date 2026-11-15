package com.kuwy.ocr;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.kuwy.ocr.auth.dto.LoginRequest;
import com.kuwy.ocr.auth.dto.SignUpRequest;
import com.kuwy.ocr.auth.model.User;
import com.kuwy.ocr.auth.repository.UserRepository;
import com.kuwy.ocr.auth.repository.UserTokenRepository;
import com.kuwy.ocr.auth.service.AuthService;
import com.kuwy.ocr.auth.service.JwtTokenService;
import com.kuwy.ocr.config.OcrProperties;
import com.kuwy.ocr.dto.OcrResultDto;
import com.kuwy.ocr.exception.InvalidFileException;
import com.kuwy.ocr.ocr.OcrEngine;
import com.kuwy.ocr.pdf.service.PdfFileValidationHelper;
import com.kuwy.ocr.pdf.service.PdfProcessingEngine;
import com.kuwy.ocr.security.SecuritySanitizer;
import com.kuwy.ocr.service.DocumentStorageService;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.apache.tika.Tika;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.mockito.Mockito;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockMultipartFile;

import java.io.File;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Base64;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;

class SecurityAndBugFixTest {

    private File createSamplePdf(Path dir, String name, int pages) throws IOException {
        File pdfFile = dir.resolve(name).toFile();
        try (PDDocument doc = new PDDocument()) {
            for (int p = 1; p <= pages; p++) {
                PDPage page = new PDPage();
                doc.addPage(page);
                try (PDPageContentStream cs = new PDPageContentStream(doc, page)) {
                    cs.beginText();
                    cs.setFont(new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD), 12);
                    cs.newLineAtOffset(72, 700);
                    cs.showText("Page " + p);
                    cs.endText();
                }
            }
            doc.save(pdfFile);
        }
        return pdfFile;
    }

    @Test
    void storageServiceBlocksSvgAndHtmlSmugglingAndTraversal(@TempDir Path tempDir) {
        OcrProperties props = new OcrProperties();
        props.setUploadDir(tempDir.toString());
        DocumentStorageService storage = new DocumentStorageService(props);

        byte[] svgPayload = "<svg xmlns=\"http://www.w3.org/2000/svg\"><script>alert(1)</script></svg>"
                .getBytes(StandardCharsets.UTF_8);
        MockMultipartFile fakePng = new MockMultipartFile("file", "xss.png", "image/png", svgPayload);
        assertThrows(InvalidFileException.class, () -> storage.store(fakePng));

        byte[] htmlPayload = "<!DOCTYPE html><html><body><script>alert(1)</script></body></html>"
                .getBytes(StandardCharsets.UTF_8);
        MockMultipartFile htmlAsTxt = new MockMultipartFile("file", "payload.txt", "text/html", htmlPayload);
        assertThrows(InvalidFileException.class, () -> storage.store(htmlAsTxt));

        MockMultipartFile dotDot = new MockMultipartFile("file", "..", "text/plain",
                "plain text".getBytes(StandardCharsets.UTF_8));
        assertThrows(InvalidFileException.class, () -> storage.store(dotDot));
    }

    @Test
    void jwtTokenServiceValidatesHeaderSignatureAndExpiry() {
        JwtTokenService jwtService = new JwtTokenService(
                new ObjectMapper(),
                "super-strong-test-secret-key-at-least-32-chars",
                3600
        );
        User user = User.builder()
                .id(42L)
                .name("Test User")
                .email("tester@kuwy.in")
                .role("ROLE_USER")
                .isActive(true)
                .build();

        String token = jwtService.generateToken(user);
        assertTrue(jwtService.validateToken(token));
        assertEquals("tester@kuwy.in", jwtService.extractEmail(token));

        // Verify @kuwy.in domain restriction rejects .com and external domains
        assertTrue(AuthService.isAllowedKuwyInEmail("employee@kuwy.in"));
        assertTrue(AuthService.isAllowedKuwyInEmail("Employee.Name+1@KUWY.IN"));
        assertFalse(AuthService.isAllowedKuwyInEmail("employee@kuwy.com"));
        assertFalse(AuthService.isAllowedKuwyInEmail("user@gmail.com"));
        assertFalse(AuthService.isAllowedKuwyInEmail("user@sub.kuwy.in"));

        AuthService authService = new AuthService(
                Mockito.mock(UserRepository.class),
                Mockito.mock(UserTokenRepository.class),
                jwtService
        );
        SignUpRequest dotComSignUp = SignUpRequest.builder()
                .name("Test")
                .email("user@kuwy.com")
                .password("secret123")
                .confirmPassword("secret123")
                .build();
        assertThrows(IllegalArgumentException.class, () -> authService.register(dotComSignUp));

        LoginRequest dotComLogin = LoginRequest.builder()
                .email("user@kuwy.com")
                .password("secret123")
                .build();
        assertThrows(IllegalArgumentException.class, () -> authService.login(dotComLogin, "127.0.0.1"));

        // Tamper signature
        String[] parts = token.split("\\.");
        assertFalse(jwtService.validateToken(parts[0] + "." + parts[1] + ".invalidsig"));

        // Alg=none downgrade attempt (even unsigned/modified)
        String noneHeader = Base64.getUrlEncoder().withoutPadding()
                .encodeToString("{\"alg\":\"none\",\"typ\":\"JWT\"}".getBytes(StandardCharsets.UTF_8));
        assertFalse(jwtService.validateToken(noneHeader + "." + parts[1] + "." + parts[2]));

        // Wrong expired token check via 0s TTL
        JwtTokenService expiredJwtService = new JwtTokenService(
                new ObjectMapper(),
                "super-strong-test-secret-key-at-least-32-chars",
                -10
        );
        String expired = expiredJwtService.generateToken(user);
        assertFalse(jwtService.validateToken(expired));
    }

    @Test
    void securitySanitizerGuardsCorsFilenamesCsvAndIpSpoofing() {
        // CORS allowlist
        List<String> allowed = List.of("http://localhost:*", "http://127.0.0.1:*");
        assertTrue(SecuritySanitizer.isAllowedCorsOrigin("http://localhost:5177", allowed));
        assertTrue(SecuritySanitizer.isAllowedCorsOrigin("http://127.0.0.1:8085", allowed));
        assertFalse(SecuritySanitizer.isAllowedCorsOrigin("https://evil.com", allowed));
        assertFalse(SecuritySanitizer.isAllowedCorsOrigin("http://localhost.evil.com:5177", allowed));
        assertFalse(SecuritySanitizer.isAllowedCorsOrigin("javascript:alert(1)", allowed));

        // Filename header sanitization
        String cleanName = SecuritySanitizer.sanitizeFilenameForHeader("../../evil\r\n\";filename=pwn.exe", "fallback.pdf");
        assertFalse(cleanName.contains("\r"));
        assertFalse(cleanName.contains("\n"));
        assertFalse(cleanName.contains("\""));
        assertFalse(cleanName.contains("/"));

        // CSV Formula Injection + RFC-4180 round trip
        assertEquals("'=CMD()", SecuritySanitizer.formatCsvCell("=CMD()"));
        assertEquals("'+1+1", SecuritySanitizer.formatCsvCell("+1+1"));
        assertEquals("'-cmd", SecuritySanitizer.formatCsvCell("-cmd"));
        assertEquals("\"'@SUM(1,1)\"", SecuritySanitizer.formatCsvCell("@SUM(1,1)"));
        assertEquals("'@SUM()", SecuritySanitizer.formatCsvCell("@SUM()"));
        assertEquals("-42.50", SecuritySanitizer.formatCsvCell("-42.50"));
        assertEquals("\"\"\"quoted\"\", cell\"", SecuritySanitizer.formatCsvCell("\"quoted\", cell"));
        assertEquals(List.of("a", "b, c", "d\"e"), SecuritySanitizer.parseCsvLine("a,\"b, c\",\"d\"\"e\""));

        // X-Forwarded-For spoofing blocked from public IP
        MockHttpServletRequest untrustedReq = new MockHttpServletRequest();
        untrustedReq.setRemoteAddr("198.51.100.25");
        untrustedReq.addHeader("X-Forwarded-For", "10.0.0.1");
        assertEquals("198.51.100.25", SecuritySanitizer.resolveTrustedClientIp(untrustedReq));

        // Trusted loopback proxy extracts valid client IP but drops injection
        MockHttpServletRequest proxyReq = new MockHttpServletRequest();
        proxyReq.setRemoteAddr("127.0.0.1");
        proxyReq.addHeader("X-Forwarded-For", "203.0.113.9");
        assertEquals("203.0.113.9", SecuritySanitizer.resolveTrustedClientIp(proxyReq));

        // Error redaction strips paths
        String redacted = SecuritySanitizer.sanitizeErrorMessage("Cannot read D:\\secret\\path\\file.pdf", "Error");
        assertFalse(redacted.contains("D:\\secret"));
        assertTrue(redacted.contains("[path]"));
    }

    @Test
    void pdfValidationHelperRejectsDisguisedSvgAndPreservesDistinctIndices(@TempDir Path tempDir) throws IOException {
        Tika tika = new Tika();
        MockMultipartFile disguisedSvg = new MockMultipartFile(
                "file", "../../evil.pdf", "application/pdf",
                "<svg xmlns=\"http://www.w3.org/2000/svg\"><script>alert(1)</script></svg>".getBytes(StandardCharsets.UTF_8)
        );
        assertThrows(InvalidFileException.class, () -> PdfFileValidationHelper.saveAndValidate(
                disguisedSvg, tempDir, 0, ".pdf", PdfFileValidationHelper.ExpectedKind.PDF, tika));

        File samplePdf = createSamplePdf(tempDir, "valid.pdf", 1);
        byte[] pdfBytes = Files.readAllBytes(samplePdf.toPath());
        MockMultipartFile sameName1 = new MockMultipartFile("files", "doc.pdf", "application/pdf", pdfBytes);
        MockMultipartFile sameName2 = new MockMultipartFile("files", "doc.pdf", "application/pdf", pdfBytes);

        var v1 = PdfFileValidationHelper.saveAndValidate(sameName1, tempDir, 0, ".pdf", PdfFileValidationHelper.ExpectedKind.PDF, tika);
        var v2 = PdfFileValidationHelper.saveAndValidate(sameName2, tempDir, 1, ".pdf", PdfFileValidationHelper.ExpectedKind.PDF, tika);
        assertNotEquals(v1.path(), v2.path());
        assertTrue(Files.exists(v1.path()) && Files.exists(v2.path()));
    }

    @Test
    void pdfProcessingEngineFixesEdgeCaseBugs(@TempDir Path tempDir) throws Exception {
        OcrEngine mockOcr = Mockito.mock(OcrEngine.class);
        Mockito.when(mockOcr.process(any(File.class), anyString(), anyString())).thenReturn(new OcrResultDto());
        PdfProcessingEngine engine = new PdfProcessingEngine(mockOcr);

        File threePagePdf = createSamplePdf(tempDir, "three.pdf", 3);

        // Duplicate delete page [1, 1] deletes page 1 once -> leaves 2 pages
        File afterDelete = tempDir.resolve("after_del.pdf").toFile();
        engine.deletePages(threePagePdf, List.of(1, 1), afterDelete);
        try (PDDocument d = Loader.loadPDF(afterDelete)) {
            assertEquals(2, d.getNumberOfPages());
        }

        // Deleting all pages throws instead of writing 0-page PDF
        File badDelete = tempDir.resolve("bad_del.pdf").toFile();
        assertThrows(IllegalArgumentException.class, () -> engine.deletePages(threePagePdf, List.of(1, 2, 3), badDelete));

        // Invalid split range throws instead of writing 0-page PDF
        assertThrows(IllegalArgumentException.class, () -> engine.split(threePagePdf, "99-105", tempDir.toFile()));

        // Organize with duplicate page index [1, 1] and 90-degree rotation rotates each copy once (90 deg)
        File organized = tempDir.resolve("organized.pdf").toFile();
        engine.organizePdf(threePagePdf, "1,1", 90, organized);
        try (PDDocument d = Loader.loadPDF(organized)) {
            assertEquals(2, d.getNumberOfPages());
            assertEquals(90, d.getPage(0).getRotation());
            assertEquals(90, d.getPage(1).getRotation());
        }

        // Watermark & editPdf handle newline/unicode safely without PDFBox Type1 crash
        File watermarked = tempDir.resolve("watermarked.pdf").toFile();
        engine.addWatermark(threePagePdf, "LINE1\r\nLINE2 ✓", 0.3f, 36, watermarked);
        assertTrue(watermarked.exists());

        // Crop rejects negative margins
        File cropped = tempDir.resolve("bad_crop.pdf").toFile();
        assertThrows(IllegalArgumentException.class, () -> engine.cropPdf(threePagePdf, -10f, 10f, 10f, 10f, cropped));
    }
}
