package com.kuwy.ocr.security;

import jakarta.servlet.http.HttpServletRequest;

import java.net.InetAddress;
import java.net.URI;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Shared security and sanitization utilities for HTTP headers, CORS validation,
 * file download headers, CSV exports, client metadata, and safe error responses.
 */
public final class SecuritySanitizer {

    private static final Pattern SAFE_NUMBER_PATTERN = Pattern.compile("^-\\d+(\\.\\d+)?$");
    private static final Pattern IPV4_OR_IPV6_CHARS = Pattern.compile("^[0-9a-fA-F:.%]{2,45}$");
    private static final Pattern SOURCE_ALLOW_CHARS = Pattern.compile("[^A-Z0-9_-]");
    private static final Pattern WIN_PATH_PATTERN = Pattern.compile("[A-Za-z]:\\\\[^\\s,;\"']+");
    private static final Pattern UNIX_PATH_PATTERN = Pattern.compile("(?:/(?:home|Users|var|tmp|opt|app|etc|usr|root|uploads)[^\\s,;\"']*)");

    private static final Set<String> FORMULA_PREFIXES = Set.of("=", "+", "-", "@", "\t", "\r");

    private SecuritySanitizer() {
    }

    /**
     * Validates an incoming Origin header against allowed origin patterns (e.g. "http://localhost:*").
     * Rejects null/malformed origins, non-HTTP(S) schemes, and wildcard origins.
     */
    public static boolean isAllowedCorsOrigin(String origin, List<String> allowedPatterns) {
        if (origin == null || origin.isBlank() || origin.length() > 256) {
            return false;
        }
        for (int i = 0; i < origin.length(); i++) {
            char c = origin.charAt(i);
            if (c <= 0x1F || c == 0x7F) {
                return false;
            }
        }

        URI parsed;
        try {
            parsed = URI.create(origin.trim());
        } catch (IllegalArgumentException e) {
            return false;
        }

        String scheme = parsed.getScheme();
        String host = parsed.getHost();
        if (scheme == null || host == null) {
            return false;
        }
        String normalizedScheme = scheme.toLowerCase(Locale.ROOT);
        if (!"http".equals(normalizedScheme) && !"https".equals(normalizedScheme)) {
            return false;
        }

        String normalizedOrigin = origin.trim();
        for (String rawPattern : allowedPatterns) {
            if (rawPattern == null || rawPattern.isBlank()) {
                continue;
            }
            String pattern = rawPattern.trim();
            if ("*".equals(pattern)) {
                // Never allow arbitrary origin reflection with credentials via wildcard pattern
                continue;
            }
            if (pattern.endsWith(":*")) {
                String prefix = pattern.substring(0, pattern.length() - 1); // keep trailing ':'
                String baseNoPort = pattern.substring(0, pattern.length() - 2);
                if (normalizedOrigin.equalsIgnoreCase(baseNoPort)
                        || normalizedOrigin.toLowerCase(Locale.ROOT).startsWith(prefix.toLowerCase(Locale.ROOT))) {
                    String remainder = normalizedOrigin.length() > prefix.length()
                            ? normalizedOrigin.substring(prefix.length())
                            : "";
                    if (remainder.isEmpty() || remainder.matches("^\\d{1,5}$")) {
                        return true;
                    }
                }
            } else if (normalizedOrigin.equalsIgnoreCase(pattern)) {
                return true;
            }
        }
        return false;
    }

    /**
     * Strips path separators, quotes, semicolons, and control characters from a filename
     * before placing it into Content-Disposition headers.
     */
    public static String sanitizeFilenameForHeader(String rawFilename, String fallback) {
        String safeFallback = (fallback == null || fallback.isBlank()) ? "download.bin" : fallback;
        if (rawFilename == null || rawFilename.isBlank()) {
            return safeFallback;
        }
        String name = rawFilename.replace('\\', '/');
        int lastSlash = name.lastIndexOf('/');
        if (lastSlash >= 0) {
            name = name.substring(lastSlash + 1);
        }
        StringBuilder sb = new StringBuilder(name.length());
        for (int i = 0; i < name.length(); i++) {
            char c = name.charAt(i);
            if (c <= 0x1F || c == 0x7F || c == '"' || c == ';' || c == '\\' || c == '/') {
                sb.append('_');
            } else {
                sb.append(c);
            }
        }
        String cleaned = sb.toString().trim().replaceAll("^\\.+", "");
        if (cleaned.isEmpty() || ".".equals(cleaned) || "..".equals(cleaned)) {
            return safeFallback;
        }
        if (cleaned.length() > 180) {
            int dotIdx = cleaned.lastIndexOf('.');
            if (dotIdx > 0 && cleaned.length() - dotIdx <= 12) {
                String ext = cleaned.substring(dotIdx);
                cleaned = cleaned.substring(0, 180 - ext.length()) + ext;
            } else {
                cleaned = cleaned.substring(0, 180);
            }
        }
        return cleaned;
    }

    /**
     * Formats and escapes a single CSV cell value while neutralizing spreadsheet formula injection (CWE-1236).
     */
    public static String formatCsvCell(Object rawValue) {
        String val = rawValue == null ? "" : String.valueOf(rawValue);
        String strippedLeading = val.stripLeading();
        if (!strippedLeading.isEmpty()) {
            String firstChar = strippedLeading.substring(0, 1);
            if (FORMULA_PREFIXES.contains(firstChar) && !SAFE_NUMBER_PATTERN.matcher(val.trim()).matches()) {
                val = "'" + val;
            }
        }
        boolean needsQuotes = val.contains(",") || val.contains("\"") || val.contains("\n")
                || val.contains("\r") || (!val.isEmpty() && (val.charAt(0) == ' ' || val.charAt(val.length() - 1) == ' '));
        if (needsQuotes) {
            return "\"" + val.replace("\"", "\"\"") + "\"";
        }
        return val;
    }

    /**
     * Parses a single RFC-4180 CSV record respecting quoted commas and doubled quotes.
     */
    public static List<String> parseCsvLine(String line) {
        List<String> fields = new ArrayList<>();
        if (line == null) {
            return fields;
        }
        StringBuilder current = new StringBuilder();
        boolean inQuotes = false;
        for (int i = 0; i < line.length(); i++) {
            char c = line.charAt(i);
            if (inQuotes) {
                if (c == '"') {
                    if (i + 1 < line.length() && line.charAt(i + 1) == '"') {
                        current.append('"');
                        i++;
                    } else {
                        inQuotes = false;
                    }
                } else {
                    current.append(c);
                }
            } else {
                if (c == '"') {
                    inQuotes = true;
                } else if (c == ',') {
                    fields.add(current.toString());
                    current.setLength(0);
                } else if (c != '\r') {
                    current.append(c);
                }
            }
        }
        fields.add(current.toString());
        return fields;
    }

    /**
     * Resolves client IP safely: only inspects X-Forwarded-For when the immediate peer
     * is loopback or a private proxy network, and verifies IP syntax to avoid spoofing/injection.
     */
    public static String resolveTrustedClientIp(HttpServletRequest request) {
        if (request == null) {
            return "127.0.0.1";
        }
        String remoteAddr = sanitizeIpCandidate(request.getRemoteAddr());
        boolean fromTrustedProxy = isLoopbackOrPrivate(remoteAddr);
        if (fromTrustedProxy) {
            String xff = request.getHeader("X-Forwarded-For");
            if (xff != null && !xff.isBlank()) {
                String candidate = sanitizeIpCandidate(xff.split(",")[0]);
                if (candidate != null) {
                    return candidate;
                }
            }
        }
        return remoteAddr != null ? remoteAddr : "unknown";
    }

    private static String sanitizeIpCandidate(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        String trimmed = raw.trim();
        if (!IPV4_OR_IPV6_CHARS.matcher(trimmed).matches()) {
            return null;
        }
        return trimmed;
    }

    private static boolean isLoopbackOrPrivate(String ip) {
        if (ip == null) {
            return false;
        }
        try {
            InetAddress addr = InetAddress.getByName(ip);
            return addr.isLoopbackAddress() || addr.isSiteLocalAddress() || addr.isLinkLocalAddress();
        } catch (Exception e) {
            return false;
        }
    }

    /**
     * Sanitizes X-Client-Source or audit source labels to safe uppercase identifier tokens <= 32 chars.
     */
    public static String sanitizeClientSource(String rawSource, String fallback) {
        String def = (fallback == null || fallback.isBlank()) ? "API" : fallback;
        if (rawSource == null || rawSource.isBlank()) {
            return def;
        }
        String cleaned = SOURCE_ALLOW_CHARS.matcher(rawSource.trim().toUpperCase(Locale.ROOT)).replaceAll("_");
        cleaned = cleaned.replaceAll("_+", "_").replaceAll("^_|_$", "");
        if (cleaned.isEmpty()) {
            return def;
        }
        return cleaned.length() > 32 ? cleaned.substring(0, 32) : cleaned;
    }

    /**
     * Strips newlines and control characters to prevent log/audit injection and bounds length.
     */
    public static String sanitizeSingleLine(String input, int maxLen, String fallback) {
        if (input == null || input.isBlank()) {
            return fallback;
        }
        StringBuilder sb = new StringBuilder(Math.min(input.length(), maxLen));
        for (int i = 0; i < input.length() && sb.length() < maxLen; i++) {
            char c = input.charAt(i);
            if (c <= 0x1F || c == 0x7F) {
                sb.append(' ');
            } else {
                sb.append(c);
            }
        }
        String res = sb.toString().trim();
        return res.isEmpty() ? fallback : res;
    }

    /**
     * Redacts internal filesystem paths and excessive exception details before persisting or returning errors.
     */
    public static String sanitizeErrorMessage(String rawMessage, String fallback) {
        if (rawMessage == null || rawMessage.isBlank()) {
            return fallback;
        }
        String redacted = WIN_PATH_PATTERN.matcher(rawMessage).replaceAll("[path]");
        redacted = UNIX_PATH_PATTERN.matcher(redacted).replaceAll("[path]");
        return sanitizeSingleLine(redacted, 240, fallback);
    }

    /**
     * Clamps integer limits between min and max safely.
     */
    public static int clampLimit(int limit, int min, int max) {
        return Math.max(min, Math.min(max, limit));
    }
}
