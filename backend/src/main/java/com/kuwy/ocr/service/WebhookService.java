package com.kuwy.ocr.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.kuwy.ocr.dto.OcrResultDto;
import com.kuwy.ocr.model.Document;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.Map;

@Service
public class WebhookService {

    private static final Logger log = LoggerFactory.getLogger(WebhookService.class);

    private final ObjectMapper objectMapper;
    private final AuditService auditService;
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(6))
            .build();

    public WebhookService(ObjectMapper objectMapper, AuditService auditService) {
        this.objectMapper = objectMapper;
        this.auditService = auditService;
    }

    public static boolean isValidWebhookUrl(String url) {
        if (url == null || url.isBlank()) return false;
        try {
            URI uri = URI.create(url.trim());
            String scheme = uri.getScheme();
            String host = uri.getHost();
            if (scheme == null || host == null) return false;
            if (!"https".equalsIgnoreCase(scheme) && !"http".equalsIgnoreCase(scheme)) return false;
            // Block cloud metadata SSRF IP
            if ("169.254.169.254".equals(host) || "metadata.google.internal".equalsIgnoreCase(host)) {
                return false;
            }
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    public void notifyDocumentWebhook(Document doc, String eventType, OcrResultDto ocrResult, String errorMessage) {
        if (doc == null || doc.getWebhookUrl() == null || doc.getWebhookUrl().isBlank()) {
            return;
        }
        String url = doc.getWebhookUrl().trim();
        if (!isValidWebhookUrl(url)) {
            log.warn("Skipped invalid webhook URL for document #{}: {}", doc.getId(), url);
            return;
        }

        try {
            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("event", eventType);
            payload.put("documentId", doc.getId());
            payload.put("fileName", doc.getOriginalFileName());
            payload.put("documentType", doc.getDocumentType() != null ? doc.getDocumentType().name() : "OTHERS");
            payload.put("status", doc.getStatus() != null ? doc.getStatus().name() : "UNKNOWN");
            payload.put("timestamp", LocalDateTime.now().toString());
            if (ocrResult != null) {
                payload.put("averageConfidence", ocrResult.getAverageConfidence());
                payload.put("requiresReview", ocrResult.isRequiresReview());
                payload.put("extractedFields", ocrResult.getExtractedFields());
                payload.put("processingTimeMs", ocrResult.getProcessingTimeMs());
            }
            if (errorMessage != null) {
                payload.put("errorMessage", errorMessage);
            }

            String jsonBody = objectMapper.writeValueAsString(payload);
            String signature = computeHmacSha256(jsonBody, "kuwy_webhook_" + (doc.getOwnerEmail() != null ? doc.getOwnerEmail() : "default"));

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(url))
                    .timeout(Duration.ofSeconds(8))
                    .header("Content-Type", "application/json")
                    .header("User-Agent", "KuwyTools-Webhook-Dispatcher/1.0")
                    .header("X-Kuwy-Event", eventType)
                    .header("X-Kuwy-Signature-256", "sha256=" + signature)
                    .POST(HttpRequest.BodyPublishers.ofString(jsonBody, StandardCharsets.UTF_8))
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            auditService.logEvent(doc.getId(), "WEBHOOK_DELIVERED", "WEBHOOK",
                    response.statusCode() >= 200 && response.statusCode() < 300 ? "SUCCESS" : "WARNING",
                    "Webhook POST to " + url + " returned HTTP " + response.statusCode(), null);
        } catch (Exception e) {
            log.warn("Webhook delivery failed for document #{} -> {}: {}", doc.getId(), url, e.getMessage());
            auditService.logEvent(doc.getId(), "WEBHOOK_FAILED", "WEBHOOK", "FAILED",
                    "Webhook POST to " + url + " failed: " + e.getMessage(), null);
        }
    }

    private String computeHmacSha256(String payload, String secret) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] raw = mac.doFinal(payload.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            for (byte b : raw) {
                sb.append(String.format("%02x", b));
            }
            return sb.toString();
        } catch (Exception e) {
            return "unsigned";
        }
    }
}
