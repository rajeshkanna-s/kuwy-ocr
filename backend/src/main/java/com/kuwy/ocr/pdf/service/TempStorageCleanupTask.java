package com.kuwy.ocr.pdf.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.attribute.FileTime;
import java.time.Duration;
import java.time.Instant;
import java.util.stream.Stream;

/**
 * Periodically prunes expired temporary session and PDF job directories from upload storage
 * to prevent unbounded temporary disk exhaustion.
 */
@Component
public class TempStorageCleanupTask {

    private static final Logger log = LoggerFactory.getLogger(TempStorageCleanupTask.class);

    private static final Duration DIRECT_CONVERSION_TTL = Duration.ofMinutes(30);
    private static final Duration PDF_JOB_TTL = Duration.ofHours(24);

    @Value("${kuwy.ocr.upload-dir:${user.home}/.kuwy-ocr/uploads}")
    private String baseUploadDir;

    @Value("${app.retention.days:30}")
    private int retentionDays;

    @Scheduled(fixedDelay = 1_800_000L, initialDelay = 120_000L)
    public void cleanupExpiredDirectories() {
        pruneSubdirectories(Paths.get(baseUploadDir, "direct-conversions"), DIRECT_CONVERSION_TTL);
        pruneSubdirectories(Paths.get(baseUploadDir, "pdf-jobs"), PDF_JOB_TTL);
        if (retentionDays > 0) {
            purgeExpiredKycFiles(retentionDays);
        }
    }

    public java.util.Map<String, Object> purgeExpiredKycFiles(int olderThanDays) {
        int safeDays = Math.max(1, olderThanDays);
        Instant cutoff = Instant.now().minus(Duration.ofDays(safeDays));
        Path rootDir = Paths.get(baseUploadDir);
        int deletedFiles = 0;
        long freedBytes = 0L;

        if (Files.isDirectory(rootDir)) {
            try (Stream<Path> children = Files.list(rootDir)) {
                for (Path p : children.filter(Files::isRegularFile).toList()) {
                    try {
                        FileTime mtime = Files.getLastModifiedTime(p);
                        if (mtime.toInstant().isBefore(cutoff)) {
                            long sz = Files.size(p);
                            if (Files.deleteIfExists(p)) {
                                deletedFiles++;
                                freedBytes += sz;
                            }
                        }
                    } catch (IOException ignored) {
                    }
                }
            } catch (IOException e) {
                log.warn("Failed scanning upload dir {} for DPDP retention purge: {}", rootDir, e.getMessage());
            }
        }

        pruneSubdirectories(Paths.get(baseUploadDir, "direct-conversions"), DIRECT_CONVERSION_TTL);
        pruneSubdirectories(Paths.get(baseUploadDir, "pdf-jobs"), PDF_JOB_TTL);

        java.util.Map<String, Object> summary = new java.util.LinkedHashMap<>();
        summary.put("retentionDaysPolicy", safeDays);
        summary.put("olderThanDays", safeDays);
        summary.put("purgedFileCount", deletedFiles);
        summary.put("purgedDocuments", deletedFiles);
        summary.put("freedBytes", freedBytes);
        summary.put("message", "DPDP retention purge completed: removed " + deletedFiles + " expired file(s) (" + freedBytes + " bytes freed) older than " + safeDays + " days.");
        summary.put("executedAt", java.time.LocalDateTime.now().toString());
        return summary;
    }

    private void pruneSubdirectories(Path parentDir, Duration maxAge) {
        if (!Files.isDirectory(parentDir)) {
            return;
        }
        Instant cutoff = Instant.now().minus(maxAge);
        try (Stream<Path> children = Files.list(parentDir)) {
            children.filter(Files::isDirectory).forEach(dir -> {
                try {
                    FileTime mtime = Files.getLastModifiedTime(dir);
                    if (mtime.toInstant().isBefore(cutoff)) {
                        PdfFileValidationHelper.deleteRecursivelyQuietly(dir);
                        log.debug("Cleaned expired temp directory: {}", dir.getFileName());
                    }
                } catch (IOException e) {
                    log.debug("Unable to inspect temp directory {}: {}", dir, e.getMessage());
                }
            });
        } catch (IOException e) {
            log.warn("Failed listing temp directory {}: {}", parentDir, e.getMessage());
        }
    }
}
