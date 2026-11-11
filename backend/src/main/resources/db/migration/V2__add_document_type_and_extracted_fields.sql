-- V2__add_document_type_and_extracted_fields.sql
-- Add document_type and extracted_fields_json support

ALTER TABLE documents
    ADD COLUMN document_type VARCHAR(50) NOT NULL DEFAULT 'OTHERS' AFTER file_type,
    ADD INDEX idx_doc_type (document_type);

ALTER TABLE ocr_results
    ADD COLUMN extracted_fields_json LONGTEXT NULL AFTER warnings_json;

