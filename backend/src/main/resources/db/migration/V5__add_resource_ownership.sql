ALTER TABLE documents
    ADD COLUMN owner_email VARCHAR(255) NULL AFTER language,
    ADD INDEX idx_documents_owner_email (owner_email);

ALTER TABLE pdf_jobs
    ADD COLUMN owner_email VARCHAR(255) NULL AFTER source,
    ADD INDEX idx_pdf_jobs_owner_email (owner_email);

