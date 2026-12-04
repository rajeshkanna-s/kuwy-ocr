-- =================================================================================
-- V8: Globally Unique Public Reference ID (unique_id) for Documents & OCR Results
-- =================================================================================

ALTER TABLE documents
    ADD COLUMN unique_id VARCHAR(36) NULL AFTER id;

UPDATE documents
SET unique_id = UUID()
WHERE id > 0 AND (unique_id IS NULL OR unique_id = '');

ALTER TABLE documents
    MODIFY COLUMN unique_id VARCHAR(36) NOT NULL,
    ADD CONSTRAINT uk_documents_unique_id UNIQUE (unique_id),
    ADD INDEX idx_documents_unique_id (unique_id);

ALTER TABLE ocr_results
    ADD COLUMN unique_id VARCHAR(36) NULL AFTER document_id,
    ADD INDEX idx_ocr_results_unique_id (unique_id);

UPDATE ocr_results r
INNER JOIN documents d ON r.document_id = d.id
SET r.unique_id = d.unique_id
WHERE r.id > 0 AND r.unique_id IS NULL;
