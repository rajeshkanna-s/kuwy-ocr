import React, { useState, useRef } from 'react';
import type { DragEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { StatusBadge } from '../components/StatusBadge';
import { DOCUMENT_TYPE_LABELS } from '../types';
import type { DocumentType } from '../types';

interface UploadItem {
  id: string;
  file: File;
  documentType: DocumentType;
  progress: number;
  status: 'uploading' | 'queued' | 'completed' | 'error';
  documentId?: number;
  errorMessage?: string;
}

export const UploadPage: React.FC = () => {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploads, setUploads] = useState<UploadItem[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [selectedType, setSelectedType] = useState<DocumentType>('AADHAR_CARD');
  const [language, setLanguage] = useState('eng');
  const [uploadingAll, setUploadingAll] = useState(false);

  const allowedExtensions = ['jpg', 'jpeg', 'png', 'pdf', 'txt', 'doc', 'docx'];

  const validateFile = (file: File): string | null => {
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!ext || !allowedExtensions.includes(ext)) {
      return `Unsupported format .${ext}. Supported: JPG, PNG, PDF, TXT, DOC, DOCX.`;
    }
    if (file.size > 50 * 1024 * 1024) {
      return 'File size exceeds 50MB limit.';
    }
    return null;
  };

  const handleFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;

    const newItems: UploadItem[] = [];
    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i];
      const error = validateFile(file);
      newItems.push({
        id: `${file.name}-${Date.now()}-${i}`,
        file,
        documentType: selectedType,
        progress: 0,
        status: error ? 'error' : 'queued',
        errorMessage: error || undefined
      });
    }

    setUploads((prev) => [...prev, ...newItems]);
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    handleFiles(e.dataTransfer.files);
  };

  const startUpload = async () => {
    setUploadingAll(true);

    for (const item of uploads) {
      if (item.status === 'completed' || item.errorMessage) continue;

      // Update item to uploading
      setUploads((prev) =>
        prev.map((u) => (u.id === item.id ? { ...u, status: 'uploading', progress: 10 } : u))
      );

      try {
        const res = await api.uploadDocument(item.file, item.documentType, language, (progress) => {
          setUploads((prev) =>
            prev.map((u) => (u.id === item.id ? { ...u, progress } : u))
          );
        });

        setUploads((prev) =>
          prev.map((u) =>
            u.id === item.id
              ? { ...u, status: 'completed', progress: 100, documentId: res.id }
              : u
          )
        );
      } catch (err: any) {
        const errorMsg = err.response?.data?.message || err.message || 'Upload failed';
        setUploads((prev) =>
          prev.map((u) =>
            u.id === item.id
              ? { ...u, status: 'error', errorMessage: errorMsg }
              : u
          )
        );
      }
    }

    setUploadingAll(false);
  };

  const removeUpload = (id: string) => {
    setUploads((prev) => prev.filter((u) => u.id !== id));
  };

  return (
    <div className="container py-4">
      {/* Title */}
      <div className="text-center mb-4">
        <h1 className="fw-bold mb-2">Smart Document Text Extraction & OCR</h1>
        <p className="text-muted">
          Upload images, scanned or text-based PDFs, text files, and Word documents for high-accuracy text extraction.
        </p>
      </div>

      <div className="row g-4">
        {/* Upload card */}
        <div className="col-lg-8">
          <div className="card card-custom p-4 mb-4">
            <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
              <h5 className="fw-semibold mb-0">
                <i className="bi bi-cloud-arrow-up-fill text-primary me-2"></i>
                Upload Documents
              </h5>
              <div className="d-flex align-items-center gap-3 flex-wrap">
                <div className="d-flex align-items-center gap-1">
                  <label className="small text-muted mb-0 fw-semibold">Document Type:</label>
                  <select
                    className="form-select form-select-sm"
                    style={{ width: '160px' }}
                    value={selectedType}
                    onChange={(e) => setSelectedType(e.target.value as DocumentType)}
                  >
                    {Object.entries(DOCUMENT_TYPE_LABELS).map(([val, label]) => (
                      <option key={val} value={val}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="d-flex align-items-center gap-1">
                  <label className="small text-muted mb-0 fw-semibold">Language:</label>
                  <select
                    className="form-select form-select-sm"
                    style={{ width: '130px' }}
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                  >
                    <option value="eng">English (eng)</option>
                    <option value="fra">French (fra)</option>
                    <option value="deu">German (deu)</option>
                    <option value="spa">Spanish (spa)</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Dropzone */}
            <div
              className={`dropzone-area p-5 text-center mb-3 ${isDragging ? 'dragging' : ''}`}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
            >
              <i className="bi bi-file-earmark-arrow-up text-primary" style={{ fontSize: '3rem' }}></i>
              <h5 className="mt-3 mb-1">Drag and drop files here</h5>
              <p className="text-muted small mb-3">or click to browse from your computer</p>
              <div className="d-flex justify-content-center gap-2 flex-wrap">
                <span className="badge bg-light text-secondary border">.jpg</span>
                <span className="badge bg-light text-secondary border">.jpeg</span>
                <span className="badge bg-light text-secondary border">.png</span>
                <span className="badge bg-light text-secondary border">.pdf</span>
                <span className="badge bg-light text-secondary border">.txt</span>
                <span className="badge bg-light text-secondary border">.doc</span>
                <span className="badge bg-light text-secondary border">.docx</span>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                className="d-none"
                accept=".jpg,.jpeg,.png,.pdf,.txt,.doc,.docx"
                onChange={(e) => handleFiles(e.target.files)}
              />
            </div>

            {/* Upload Queue */}
            {uploads.length > 0 && (
              <div className="mt-4">
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <span className="fw-semibold">Queue ({uploads.length} files)</span>
                  <div className="d-flex gap-2">
                    <button
                      className="btn btn-sm btn-outline-secondary"
                      onClick={() => setUploads([])}
                      disabled={uploadingAll}
                    >
                      Clear All
                    </button>
                    <button
                      className="btn btn-sm btn-primary d-flex align-items-center gap-1"
                      onClick={startUpload}
                      disabled={uploadingAll || uploads.every((u) => u.status === 'completed')}
                    >
                      {uploadingAll ? (
                        <>
                          <span className="spinner-border spinner-border-sm"></span> Processing...
                        </>
                      ) : (
                        <>
                          <i className="bi bi-play-fill"></i> Process All
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="list-group">
                  {uploads.map((item) => (
                    <div
                      key={item.id}
                      className="list-group-item d-flex flex-column gap-2 p-3"
                    >
                      <div className="d-flex justify-content-between align-items-center">
                        <div className="d-flex align-items-center gap-2">
                          <i className="bi bi-file-earmark-text fs-5 text-secondary"></i>
                          <div>
                            <div className="fw-semibold text-truncate" style={{ maxWidth: '350px' }}>
                              {item.file.name}
                            </div>
                            <div className="d-flex align-items-center gap-2 mt-1">
                              <span className="small text-muted">
                                {(item.file.size / 1024).toFixed(1)} KB
                              </span>
                              <select
                                className="form-select form-select-sm py-0"
                                style={{ width: '130px', fontSize: '0.8rem' }}
                                value={item.documentType}
                                disabled={uploadingAll || item.status === 'completed'}
                                onChange={(e) => {
                                  const newType = e.target.value as DocumentType;
                                  setUploads((prev) =>
                                    prev.map((u) => (u.id === item.id ? { ...u, documentType: newType } : u))
                                  );
                                }}
                              >
                                {Object.entries(DOCUMENT_TYPE_LABELS).map(([val, label]) => (
                                  <option key={val} value={val}>
                                    {label}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                        </div>

                        <div className="d-flex align-items-center gap-2">
                          {item.status === 'uploading' && (
                            <span className="badge bg-primary">Uploading {item.progress}%</span>
                          )}
                          {item.status === 'completed' && (
                            <StatusBadge status="COMPLETED" />
                          )}
                          {item.status === 'error' && (
                            <span className="badge bg-danger">Error</span>
                          )}
                          {item.status === 'queued' && (
                            <span className="badge bg-secondary">Ready</span>
                          )}

                          {item.documentId && (
                            <button
                              className="btn btn-sm btn-outline-primary"
                              onClick={() => navigate(`/documents/${item.documentId}`)}
                            >
                              View Result <i className="bi bi-arrow-right"></i>
                            </button>
                          )}

                          <button
                            className="btn btn-sm text-danger"
                            onClick={() => removeUpload(item.id)}
                            disabled={uploadingAll}
                          >
                            <i className="bi bi-trash"></i>
                          </button>
                        </div>
                      </div>

                      {/* Progress bar */}
                      {item.status === 'uploading' && (
                        <div className="progress" style={{ height: '6px' }}>
                          <div
                            className="progress-bar progress-bar-striped progress-bar-animated"
                            style={{ width: `${item.progress}%` }}
                          ></div>
                        </div>
                      )}

                      {item.errorMessage && (
                        <div className="small text-danger">
                          <i className="bi bi-exclamation-circle me-1"></i>
                          {item.errorMessage}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Sidebar Info */}
        <div className="col-lg-4">
          <div className="card card-custom p-4 mb-4">
            <h6 className="fw-bold mb-3">
              <i className="bi bi-gear-wide-connected text-primary me-2"></i>
              Processing Pipeline
            </h6>
            <div className="small text-muted mb-3">
              Documents are processed intelligently based on content:
            </div>

            <ul className="list-unstyled small mb-0">
              <li className="mb-2 d-flex gap-2">
                <i className="bi bi-image text-success"></i>
                <div>
                  <strong>JPG / PNG:</strong> Preprocessed with grayscale & Otsu binarization, then OCR via Tesseract.
                </div>
              </li>
              <li className="mb-2 d-flex gap-2">
                <i className="bi bi-file-earmark-pdf text-danger"></i>
                <div>
                  <strong>PDFs:</strong> Native text extracted directly with PDFBox. Scanned pages are rendered at 300 DPI and run through OCR.
                </div>
              </li>
              <li className="mb-2 d-flex gap-2">
                <i className="bi bi-file-earmark-word text-primary"></i>
                <div>
                  <strong>DOC / DOCX:</strong> Structured paragraph and table extraction via Apache POI.
                </div>
              </li>
              <li className="d-flex gap-2">
                <i className="bi bi-file-earmark-code text-secondary"></i>
                <div>
                  <strong>TXT:</strong> Direct character stream decoding with multi-page segmentation.
                </div>
              </li>
            </ul>
          </div>

          <div className="card card-custom p-4">
            <h6 className="fw-bold mb-2">
              <i className="bi bi-shield-check text-success me-2"></i>
              Accuracy & Storage
            </h6>
            <p className="small text-muted mb-2">
              Once extracted, all text, pages, bounding boxes, and audit metrics are permanently saved into MySQL.
            </p>
            <div className="alert alert-info py-2 px-3 small mb-0">
              <i className="bi bi-info-circle me-1"></i>
              Files are processed asynchronously to ensure non-blocking upload response times.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
