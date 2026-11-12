-- V3__add_pdf_utility_jobs_schema.sql
-- Schema for iLovePDF-style PDF Utility Processing Hub

CREATE TABLE IF NOT EXISTS pdf_jobs (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    job_uuid VARCHAR(36) NOT NULL UNIQUE,
    tool_name VARCHAR(100) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'QUEUED',
    progress INT NOT NULL DEFAULT 0,
    source VARCHAR(50) NOT NULL DEFAULT 'WEB',
    input_file_count INT NOT NULL DEFAULT 1,
    output_file_name VARCHAR(255) NULL,
    output_file_path VARCHAR(500) NULL,
    output_file_size BIGINT NOT NULL DEFAULT 0,
    processing_time_ms BIGINT NOT NULL DEFAULT 0,
    parameters_json TEXT NULL,
    error_message TEXT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP NULL,
    INDEX idx_pdf_jobs_uuid (job_uuid),
    INDEX idx_pdf_jobs_status (status),
    INDEX idx_pdf_jobs_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS pdf_job_files (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    job_id BIGINT NOT NULL,
    file_role VARCHAR(20) NOT NULL DEFAULT 'INPUT',
    original_name VARCHAR(255) NOT NULL,
    stored_path VARCHAR(500) NOT NULL,
    file_size BIGINT NOT NULL,
    mime_type VARCHAR(100) NOT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_pdf_job_files_job FOREIGN KEY (job_id) REFERENCES pdf_jobs (id) ON DELETE CASCADE,
    INDEX idx_pdf_job_files_job (job_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

