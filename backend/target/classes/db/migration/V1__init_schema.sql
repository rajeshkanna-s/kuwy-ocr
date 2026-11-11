-- V1__init_schema.sql
-- Kuwy OCR schema initialization

CREATE TABLE IF NOT EXISTS documents (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    original_file_name VARCHAR(255) NOT NULL,
    stored_file_name VARCHAR(255) NOT NULL,
    file_type VARCHAR(100) NOT NULL,
    file_size BIGINT NOT NULL,
    storage_path VARCHAR(500) NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'UPLOADED',
    language VARCHAR(50) DEFAULT 'eng',
    error_message TEXT NULL,
    extraction_count INT NOT NULL DEFAULT 0,
    api_access_count INT NOT NULL DEFAULT 0,
    frontend_access_count INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_doc_status (status),
    INDEX idx_doc_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ocr_results (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    document_id BIGINT NOT NULL,
    full_text LONGTEXT NULL,
    result_json LONGTEXT NULL,
    total_pages INT NOT NULL DEFAULT 1,
    average_confidence DOUBLE NULL,
    requires_review BOOLEAN NOT NULL DEFAULT FALSE,
    warnings_json TEXT NULL,
    processing_time_ms BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_ocr_results_document FOREIGN KEY (document_id) REFERENCES documents (id) ON DELETE CASCADE,
    INDEX idx_ocr_results_doc (document_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ocr_pages (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    ocr_result_id BIGINT NOT NULL,
    page_number INT NOT NULL,
    page_text LONGTEXT NULL,
    confidence DOUBLE NULL,
    blocks_json LONGTEXT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_ocr_pages_result FOREIGN KEY (ocr_result_id) REFERENCES ocr_results (id) ON DELETE CASCADE,
    INDEX idx_ocr_pages_result_page (ocr_result_id, page_number)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS extraction_audit (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    document_id BIGINT NULL,
    action VARCHAR(100) NOT NULL,
    source VARCHAR(50) NOT NULL,
    status VARCHAR(50) NOT NULL,
    ip_address VARCHAR(100) NULL,
    user_agent VARCHAR(255) NULL,
    details TEXT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_audit_document FOREIGN KEY (document_id) REFERENCES documents (id) ON DELETE SET NULL,
    INDEX idx_audit_doc (document_id),
    INDEX idx_audit_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

