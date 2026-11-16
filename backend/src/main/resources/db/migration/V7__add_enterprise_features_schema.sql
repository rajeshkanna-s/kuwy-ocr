-- =================================================================================
-- V7: Email OTP Verification, Password Reset, Machine-to-Machine API Keys & Webhooks
-- =================================================================================

ALTER TABLE users
    ADD COLUMN email_verified BOOLEAN NOT NULL DEFAULT TRUE AFTER is_active,
    ADD COLUMN otp_code_hash VARCHAR(255) NULL AFTER email_verified,
    ADD COLUMN otp_expires_at TIMESTAMP NULL AFTER otp_code_hash,
    ADD COLUMN reset_token_hash VARCHAR(255) NULL AFTER otp_expires_at,
    ADD COLUMN reset_expires_at TIMESTAMP NULL AFTER reset_token_hash;

ALTER TABLE documents
    ADD COLUMN webhook_url VARCHAR(500) NULL AFTER owner_email;

CREATE TABLE IF NOT EXISTS api_keys (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    key_name VARCHAR(120) NOT NULL,
    key_prefix VARCHAR(32) NOT NULL,
    key_hash VARCHAR(128) NOT NULL UNIQUE,
    owner_email VARCHAR(150) NOT NULL,
    role VARCHAR(50) NOT NULL DEFAULT 'ROLE_USER',
    scopes VARCHAR(255) NOT NULL DEFAULT 'OCR_WRITE,OCR_READ,PDF_TOOLS',
    webhook_secret VARCHAR(128) NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    usage_count BIGINT NOT NULL DEFAULT 0,
    last_used_at TIMESTAMP NULL,
    expires_at TIMESTAMP NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_api_keys_owner (owner_email),
    INDEX idx_api_keys_hash (key_hash)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
