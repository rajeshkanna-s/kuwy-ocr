package com.kuwy.ocr.auth.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.net.ssl.SSLSocket;
import javax.net.ssl.SSLSocketFactory;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.io.OutputStreamWriter;
import java.io.PrintWriter;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class EmailNotificationService {

    private static final Logger log = LoggerFactory.getLogger(EmailNotificationService.class);

    @Value("${app.mail.enabled:false}")
    private boolean mailEnabled;

    @Value("${app.mail.host:smtp.gmail.com}")
    private String smtpHost;

    @Value("${app.mail.port:587}")
    private int smtpPort;

    @Value("${app.mail.username:}")
    private String smtpUsername;

    @Value("${app.mail.password:}")
    private String smtpPassword;

    @Value("${app.mail.from:noreply@kuwy.in}")
    private String fromAddress;

    @Value("${app.mail.starttls:true}")
    private boolean startTls;

    private final Map<String, OutboxRecord> recentOutbox = new ConcurrentHashMap<>();

    public record OutboxRecord(String recipient, String subject, String code, String purpose, LocalDateTime sentAt, boolean deliveredViaSmtp) {}

    public boolean isSmtpConfigured() {
        return mailEnabled
                && smtpHost != null && !smtpHost.isBlank()
                && smtpUsername != null && !smtpUsername.isBlank()
                && smtpPassword != null && !smtpPassword.isBlank();
    }

    public boolean sendOtpEmail(String recipientEmail, String userName, String otpCode, String purpose) {
        String subject = "Kuwy Tools — Your Verification Code (" + otpCode + ")";
        String body = """
                Hello %s,

                Your Kuwy Tools %s verification code is: %s

                This 6-digit OTP expires in 10 minutes.
                If you did not initiate this request, please ignore this email.

                — Kuwy Security Team (kuwy.in)
                """.formatted(userName != null ? userName : recipientEmail, purpose, otpCode);

        boolean delivered = dispatchEmail(recipientEmail, subject, body);
        recentOutbox.put(recipientEmail.trim().toLowerCase(),
                new OutboxRecord(recipientEmail.trim().toLowerCase(), subject, otpCode, purpose, LocalDateTime.now(), delivered));
        return delivered;
    }

    public OutboxRecord getLatestOutboxRecord(String email) {
        if (email == null) return null;
        return recentOutbox.get(email.trim().toLowerCase());
    }

    public java.util.Collection<OutboxRecord> getOutboxHistory() {
        return recentOutbox.values();
    }

    private boolean dispatchEmail(String to, String subject, String textBody) {
        if (!isSmtpConfigured()) {
            log.info("[KUWY-MAIL-SIMULATOR] (SMTP credentials pending) To={} | Subject='{}'\n{}", to, subject, textBody.trim());
            return false;
        }

        try (Socket socket = new Socket()) {
            socket.connect(new InetSocketAddress(smtpHost, smtpPort), 10000);
            socket.setSoTimeout(10000);

            BufferedReader reader = new BufferedReader(new InputStreamReader(socket.getInputStream(), StandardCharsets.UTF_8));
            PrintWriter writer = new PrintWriter(new OutputStreamWriter(socket.getOutputStream(), StandardCharsets.UTF_8), true);

            expectCode(reader, "220");
            sendLine(writer, "EHLO kuwy.in");
            readMultiline(reader);

            Socket activeSocket = socket;
            if (startTls) {
                sendLine(writer, "STARTTLS");
                expectCode(reader, "220");
                SSLSocketFactory sslFactory = (SSLSocketFactory) SSLSocketFactory.getDefault();
                SSLSocket sslSocket = (SSLSocket) sslFactory.createSocket(socket, smtpHost, smtpPort, true);
                sslSocket.startHandshake();
                activeSocket = sslSocket;
                reader = new BufferedReader(new InputStreamReader(activeSocket.getInputStream(), StandardCharsets.UTF_8));
                writer = new PrintWriter(new OutputStreamWriter(activeSocket.getOutputStream(), StandardCharsets.UTF_8), true);
                sendLine(writer, "EHLO kuwy.in");
                readMultiline(reader);
            }

            sendLine(writer, "AUTH LOGIN");
            expectCode(reader, "334");
            sendLine(writer, Base64.getEncoder().encodeToString(smtpUsername.getBytes(StandardCharsets.UTF_8)));
            expectCode(reader, "334");
            sendLine(writer, Base64.getEncoder().encodeToString(smtpPassword.getBytes(StandardCharsets.UTF_8)));
            expectCode(reader, "235");

            sendLine(writer, "MAIL FROM:<" + fromAddress + ">");
            expectCode(reader, "250");
            sendLine(writer, "RCPT TO:<" + to + ">");
            expectCode(reader, "250");
            sendLine(writer, "DATA");
            expectCode(reader, "354");

            writer.print("From: Kuwy Tools <" + fromAddress + ">\r\n");
            writer.print("To: <" + to + ">\r\n");
            writer.print("Subject: " + subject + "\r\n");
            writer.print("MIME-Version: 1.0\r\n");
            writer.print("Content-Type: text/plain; charset=UTF-8\r\n\r\n");
            for (String line : textBody.split("\\r?\\n")) {
                writer.print((line.startsWith(".") ? "." + line : line) + "\r\n");
            }
            writer.print(".\r\n");
            writer.flush();
            expectCode(reader, "250");

            sendLine(writer, "QUIT");
            log.info("Successfully delivered SMTP email to {}", to);
            return true;
        } catch (Exception e) {
            log.warn("SMTP delivery to {} failed ({}); falling back to outbox log.", to, e.getMessage());
            return false;
        }
    }

    private void sendLine(PrintWriter writer, String cmd) {
        writer.print(cmd + "\r\n");
        writer.flush();
    }

    private void expectCode(BufferedReader reader, String prefix) throws Exception {
        String resp = readMultiline(reader);
        if (resp == null || !resp.startsWith(prefix)) {
            throw new IllegalStateException("Unexpected SMTP response (expected " + prefix + "): " + resp);
        }
    }

    private String readMultiline(BufferedReader reader) throws Exception {
        String last = null;
        String line;
        while ((line = reader.readLine()) != null) {
            last = line;
            if (line.length() < 4 || line.charAt(3) != '-') {
                break;
            }
        }
        return last;
    }
}
