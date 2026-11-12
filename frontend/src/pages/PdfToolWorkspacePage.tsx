import React, { useState, useRef, useEffect } from 'react';
import type { DragEvent } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { PDF_TOOLS } from './PdfToolsHubPage';
import { api } from '../services/api';
import type { PdfJobResponse } from '../types';

export const PdfToolWorkspacePage: React.FC = () => {
  const { toolId } = useParams<{ toolId: string }>();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const tool = PDF_TOOLS.find((t) => t.id === toolId);

  const [files, setFiles] = useState<File[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [jobResponse, setJobResponse] = useState<PdfJobResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Tool Specific Options
  const [degrees, setDegrees] = useState<number>(90);
  const [pageRanges, setPageRanges] = useState<string>('1-2');
  const [pagesInput, setPagesInput] = useState<string>('1');
  const [watermarkText, setWatermarkText] = useState<string>('CONFIDENTIAL');
  const [watermarkOpacity, setWatermarkOpacity] = useState<number>(0.35);
  const [watermarkFontSize, setWatermarkFontSize] = useState<number>(50);
  const [pageNumberPosition, setPageNumberPosition] = useState<string>('BOTTOM_CENTER');
  const [pageNumberFormat, setPageNumberFormat] = useState<string>('PAGE_X_OF_Y');
  const [password, setPassword] = useState<string>('');
  const [ownerPassword, setOwnerPassword] = useState<string>('');
  const [imageFormat, setImageFormat] = useState<string>('jpg');
  const [dpi, setDpi] = useState<number>(150);
  const [ocrLanguage, setOcrLanguage] = useState<string>('eng');

  // Poll for job completion when status is QUEUED or PROCESSING
  useEffect(() => {
    if (!jobResponse || jobResponse.status === 'COMPLETED' || jobResponse.status === 'FAILED') return;

    const interval = setInterval(async () => {
      try {
        const updated = await api.getPdfJobStatus(jobResponse.jobId);
        setJobResponse(updated);
        if (updated.status === 'COMPLETED' || updated.status === 'FAILED') {
          setProcessing(false);
        }
      } catch (err: any) {
        console.error('Job polling error:', err);
      }
    }, 1500);

    return () => clearInterval(interval);
  }, [jobResponse?.status, jobResponse?.jobId]);

  if (!tool) {
    return (
      <div className="container py-5 text-center">
        <h5 className="text-danger fw-bold">PDF Tool Not Found</h5>
        <button className="btn btn-outline-secondary mt-3" onClick={() => navigate('/pdf-tools')}>
          Back to PDF Utility Hub
        </button>
      </div>
    );
  }

  const handleFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const newFiles = Array.from(fileList);
    if (tool.multiple) {
      setFiles((prev) => [...prev, ...newFiles]);
    } else {
      setFiles([newFiles[0]]);
    }
  };

  const removeFile = (idx: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== idx));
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

  const buildParams = (): Record<string, any> => {
    switch (tool.id) {
      case 'rotate':
        return { degrees };
      case 'split':
        return { pageRanges };
      case 'delete-pages':
      case 'extract-pages':
        return {
          pages: pagesInput
            .split(',')
            .map((s) => parseInt(s.trim()))
            .filter((n) => !isNaN(n) && n > 0),
        };
      case 'watermark':
        return {
          text: watermarkText,
          opacity: watermarkOpacity,
          fontSize: watermarkFontSize,
        };
      case 'page-numbers':
        return {
          position: pageNumberPosition,
          format: pageNumberFormat,
        };
      case 'protect':
        return { password, ownerPassword };
      case 'unlock':
        return { password };
      case 'pdf-to-images':
        return { format: imageFormat, dpi };
      case 'ocr':
        return { language: ocrLanguage };
      default:
        return {};
    }
  };

  const handleExecute = async () => {
    if (files.length === 0) return;
    setProcessing(true);
    setError(null);
    setUploadProgress(0);

    try {
      const params = buildParams();
      const res = await api.submitPdfToolJob(tool.endpoint, files, params, (progress) => {
        setUploadProgress(progress);
      });
      setJobResponse(res);
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Processing failed');
      setProcessing(false);
    }
  };

  const handleReset = () => {
    setFiles([]);
    setJobResponse(null);
    setProcessing(false);
    setError(null);
    setUploadProgress(0);
  };

  return (
    <div className="container-fluid px-lg-4 px-3 py-3" style={{ maxWidth: '1100px' }}>
      {/* Navigation Breadcrumb Toolbar */}
      <div className="d-flex align-items-center justify-content-between mb-3 flex-wrap gap-2">
        <button
          className="btn btn-outline-secondary btn-toolbar-action bg-white shadow-xs"
          onClick={() => navigate('/pdf-tools')}
        >
          <i className="bi bi-arrow-left"></i>
          <span>All PDF Tools</span>
        </button>

        <div className="d-flex align-items-center gap-2">
          <span className="badge bg-light text-muted border font-monospace">{tool.category}</span>
          <span
            className="badge font-monospace"
            style={{ background: `${tool.color}15`, color: tool.color, border: `1px solid ${tool.color}35` }}
          >
            {tool.title}
          </span>
        </div>
      </div>

      {/* Main Workspace Card */}
      <div className="card-enterprise p-4 mb-4 shadow-sm">
        {/* Header with Tool Icon & Description */}
        <div className="d-flex align-items-center gap-3 mb-4 pb-3 border-bottom">
          <div
            className="d-flex align-items-center justify-content-center shadow-xs flex-shrink-0"
            style={{
              width: '52px',
              height: '52px',
              borderRadius: '14px',
              background: `${tool.color}15`,
              color: tool.color,
              fontSize: '1.5rem',
            }}
          >
            <i className={`bi ${tool.icon}`}></i>
          </div>
          <div>
            <h4 className="fw-bold mb-1 text-slate-900">{tool.title}</h4>
            <p className="text-muted small mb-0">{tool.description}</p>
          </div>
        </div>

        {/* State A: File Picker / Dropzone */}
        {(!jobResponse || jobResponse.status === 'FAILED') && (
          <div>
            <input
              type="file"
              ref={fileInputRef}
              style={{ display: 'none' }}
              multiple={tool.multiple}
              accept={tool.acceptedFormats}
              onChange={(e) => handleFiles(e.target.files)}
            />

            {files.length === 0 ? (
              <div
                className={`dropzone-compact-empty ${isDragging ? 'dragging' : ''}`}
                style={{ minHeight: '230px' }}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
              >
                <div
                  className="mb-3 d-flex align-items-center justify-content-center shadow-xs"
                  style={{
                    width: '56px',
                    height: '56px',
                    borderRadius: '14px',
                    background: `${tool.color}15`,
                    color: tool.color,
                    fontSize: '1.6rem',
                  }}
                >
                  <i className={`bi ${tool.icon}`}></i>
                </div>
                <div className="fw-bold text-slate-900 mb-1" style={{ fontSize: '1.05rem' }}>
                  Drag & drop your {tool.multiple ? 'files' : 'PDF'} here, or{' '}
                  <span className="text-primary text-decoration-underline" style={{ cursor: 'pointer' }}>
                    browse computer
                  </span>
                </div>
                <p className="text-muted small mb-2">Accepted formats: {tool.acceptedFormats} (up to 50MB per file)</p>
              </div>
            ) : (
              <div>
                {/* Uploaded File(s) List */}
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <span className="small fw-bold text-uppercase text-muted" style={{ fontSize: '0.74rem' }}>
                    Selected Files ({files.length})
                  </span>
                  {tool.multiple && (
                    <button
                      className="btn btn-sm btn-outline-primary bg-white py-1 px-2"
                      style={{ fontSize: '0.78rem' }}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <i className="bi bi-plus-lg me-1"></i> Add More
                    </button>
                  )}
                </div>

                <div className="list-group mb-4">
                  {files.map((f, idx) => (
                    <div
                      key={idx}
                      className="list-group-item d-flex align-items-center justify-content-between p-2 px-3 border rounded-2 mb-2"
                    >
                      <div className="d-flex align-items-center gap-2 text-truncate me-2">
                        <i className="bi bi-file-earmark-pdf text-danger fs-5"></i>
                        <span className="fw-semibold text-slate-900 text-truncate" style={{ fontSize: '0.86rem' }}>
                          {f.name}
                        </span>
                        <span className="badge bg-light text-muted border font-monospace" style={{ fontSize: '0.72rem' }}>
                          {(f.size / 1024).toFixed(1)} KB
                        </span>
                      </div>
                      <button
                        className="btn btn-sm btn-outline-danger border-0 p-1"
                        onClick={() => removeFile(idx)}
                        disabled={processing}
                        title="Remove file"
                      >
                        <i className="bi bi-x-lg"></i>
                      </button>
                    </div>
                  ))}
                </div>

                {/* Tool Specific Options Panel */}
                <div className="p-3 rounded-3 bg-light border mb-4">
                  <div className="small fw-bold text-uppercase text-muted mb-3" style={{ fontSize: '0.72rem' }}>
                    <i className="bi bi-sliders me-1 text-primary"></i> Processing Options
                  </div>

                  {/* Rotate Options */}
                  {tool.id === 'rotate' && (
                    <div className="d-flex align-items-center gap-2">
                      <span className="small fw-semibold text-slate-800 me-2">Rotation Angle:</span>
                      {[
                        { label: '90° Clockwise', val: 90 },
                        { label: '180° Invert', val: 180 },
                        { label: '270° Counter-Clockwise', val: 270 },
                      ].map((opt) => (
                        <button
                          key={opt.val}
                          className={`btn btn-sm ${degrees === opt.val ? 'btn-primary' : 'btn-outline-secondary bg-white'}`}
                          onClick={() => setDegrees(opt.val)}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Split Options */}
                  {tool.id === 'split' && (
                    <div className="row g-2 align-items-center">
                      <div className="col-md-6">
                        <label className="form-label small fw-semibold text-slate-800 mb-1">
                          Page Ranges (e.g. 1-3, 5-8, or leave blank to split all pages):
                        </label>
                        <input
                          type="text"
                          className="form-control form-control-sm font-monospace"
                          value={pageRanges}
                          placeholder="e.g. 1-2, 4"
                          onChange={(e) => setPageRanges(e.target.value)}
                        />
                      </div>
                    </div>
                  )}

                  {/* Delete / Extract Pages Options */}
                  {(tool.id === 'delete-pages' || tool.id === 'extract-pages') && (
                    <div className="row g-2 align-items-center">
                      <div className="col-md-6">
                        <label className="form-label small fw-semibold text-slate-800 mb-1">
                          {tool.id === 'delete-pages' ? 'Pages to Remove' : 'Pages to Extract'} (comma-separated):
                        </label>
                        <input
                          type="text"
                          className="form-control form-control-sm font-monospace"
                          value={pagesInput}
                          placeholder="e.g. 2, 4, 6"
                          onChange={(e) => setPagesInput(e.target.value)}
                        />
                      </div>
                    </div>
                  )}

                  {/* Watermark Options */}
                  {tool.id === 'watermark' && (
                    <div className="row g-3">
                      <div className="col-md-4">
                        <label className="form-label small fw-semibold text-slate-800 mb-1">Watermark Text:</label>
                        <input
                          type="text"
                          className="form-control form-control-sm"
                          value={watermarkText}
                          onChange={(e) => setWatermarkText(e.target.value)}
                        />
                      </div>
                      <div className="col-md-4">
                        <label className="form-label small fw-semibold text-slate-800 mb-1">
                          Opacity: {(watermarkOpacity * 100).toFixed(0)}%
                        </label>
                        <input
                          type="range"
                          className="form-range"
                          min="0.1"
                          max="1.0"
                          step="0.05"
                          value={watermarkOpacity}
                          onChange={(e) => setWatermarkOpacity(parseFloat(e.target.value))}
                        />
                      </div>
                      <div className="col-md-4">
                        <label className="form-label small fw-semibold text-slate-800 mb-1">
                          Font Size: {watermarkFontSize}pt
                        </label>
                        <input
                          type="range"
                          className="form-range"
                          min="20"
                          max="90"
                          step="5"
                          value={watermarkFontSize}
                          onChange={(e) => setWatermarkFontSize(parseInt(e.target.value))}
                        />
                      </div>
                    </div>
                  )}

                  {/* Page Numbers Options */}
                  {tool.id === 'page-numbers' && (
                    <div className="row g-3">
                      <div className="col-md-6">
                        <label className="form-label small fw-semibold text-slate-800 mb-1">Position:</label>
                        <select
                          className="form-select form-select-sm"
                          value={pageNumberPosition}
                          onChange={(e) => setPageNumberPosition(e.target.value)}
                        >
                          <option value="BOTTOM_CENTER">Bottom Center</option>
                          <option value="BOTTOM_RIGHT">Bottom Right</option>
                          <option value="TOP_CENTER">Top Center</option>
                        </select>
                      </div>
                      <div className="col-md-6">
                        <label className="form-label small fw-semibold text-slate-800 mb-1">Format:</label>
                        <select
                          className="form-select form-select-sm"
                          value={pageNumberFormat}
                          onChange={(e) => setPageNumberFormat(e.target.value)}
                        >
                          <option value="PAGE_X_OF_Y">Page X of Y</option>
                          <option value="PAGE_X">Page X</option>
                        </select>
                      </div>
                    </div>
                  )}

                  {/* Protect PDF Options */}
                  {tool.id === 'protect' && (
                    <div className="row g-3">
                      <div className="col-md-6">
                        <label className="form-label small fw-semibold text-slate-800 mb-1">Password:</label>
                        <input
                          type="password"
                          className="form-control form-control-sm"
                          value={password}
                          placeholder="Enter strong password"
                          onChange={(e) => setPassword(e.target.value)}
                        />
                      </div>
                      <div className="col-md-6">
                        <label className="form-label small fw-semibold text-slate-800 mb-1">
                          Owner Password (optional):
                        </label>
                        <input
                          type="password"
                          className="form-control form-control-sm"
                          value={ownerPassword}
                          placeholder="Leave blank to use same"
                          onChange={(e) => setOwnerPassword(e.target.value)}
                        />
                      </div>
                    </div>
                  )}

                  {/* Unlock PDF Options */}
                  {tool.id === 'unlock' && (
                    <div className="row g-3">
                      <div className="col-md-6">
                        <label className="form-label small fw-semibold text-slate-800 mb-1">Existing PDF Password:</label>
                        <input
                          type="password"
                          className="form-control form-control-sm"
                          value={password}
                          placeholder="Enter current password to unlock"
                          onChange={(e) => setPassword(e.target.value)}
                        />
                      </div>
                    </div>
                  )}

                  {/* PDF to Images Options */}
                  {tool.id === 'pdf-to-images' && (
                    <div className="row g-3">
                      <div className="col-md-6">
                        <label className="form-label small fw-semibold text-slate-800 mb-1">Image Format:</label>
                        <select
                          className="form-select form-select-sm"
                          value={imageFormat}
                          onChange={(e) => setImageFormat(e.target.value)}
                        >
                          <option value="jpg">JPG (Standard Image)</option>
                          <option value="png">PNG (Lossless Quality)</option>
                        </select>
                      </div>
                      <div className="col-md-6">
                        <label className="form-label small fw-semibold text-slate-800 mb-1">Resolution (DPI):</label>
                        <select
                          className="form-select form-select-sm"
                          value={dpi}
                          onChange={(e) => setDpi(parseInt(e.target.value))}
                        >
                          <option value="150">150 DPI (Balanced)</option>
                          <option value="300">300 DPI (High Resolution)</option>
                        </select>
                      </div>
                    </div>
                  )}

                  {/* OCR PDF Options */}
                  {tool.id === 'ocr' && (
                    <div className="row g-3">
                      <div className="col-md-6">
                        <label className="form-label small fw-semibold text-slate-800 mb-1">OCR Language:</label>
                        <select
                          className="form-select form-select-sm"
                          value={ocrLanguage}
                          onChange={(e) => setOcrLanguage(e.target.value)}
                        >
                          <option value="eng">English (eng)</option>
                          <option value="tam">Tamil (தமிழ்)</option>
                          <option value="hin">Hindi (हिन्दी)</option>
                        </select>
                      </div>
                    </div>
                  )}
                </div>

                {/* Error Banner */}
                {error && (
                  <div className="alert alert-danger py-2 px-3 mb-3 small d-flex align-items-center gap-2">
                    <i className="bi bi-exclamation-triangle-fill"></i>
                    <span>{error}</span>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="d-flex justify-content-end gap-2">
                  <button
                    className="btn btn-outline-secondary bg-white py-2 px-3 fw-semibold shadow-xs"
                    onClick={handleReset}
                    disabled={processing}
                  >
                    Clear
                  </button>
                  <button
                    className="btn btn-primary py-2 px-4 fw-bold shadow-xs d-inline-flex align-items-center gap-2"
                    onClick={handleExecute}
                    disabled={processing}
                  >
                    {processing ? (
                      <>
                        <span className="spinner-border spinner-border-sm"></span>
                        <span>Processing Document...</span>
                      </>
                    ) : (
                      <>
                        <i className={`bi ${tool.icon}`}></i>
                        <span>Run {tool.title}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* State B1: Uploading Progress Bar */}
        {processing && !jobResponse && (
          <div className="py-5 text-center">
            <div className="spinner-border text-primary mb-3" style={{ width: '3rem', height: '3rem' }}></div>
            <h5 className="fw-bold text-slate-900 mb-1">Uploading Documents...</h5>
            <p className="text-muted small mb-3">
              Streaming payload to backend server ({uploadProgress}%)...
            </p>
            <div className="progress mx-auto" style={{ height: '8px', maxWidth: '380px' }}>
              <div
                className="progress-bar progress-bar-striped progress-bar-animated bg-info"
                style={{ width: `${Math.max(uploadProgress, 15)}%` }}
              ></div>
            </div>
          </div>
        )}

        {/* State B2: Processing Progress Bar */}
        {processing && jobResponse && jobResponse.status !== 'COMPLETED' && (
          <div className="py-5 text-center">
            <div className="spinner-border text-primary mb-3" style={{ width: '3rem', height: '3rem' }}></div>
            <h5 className="fw-bold text-slate-900 mb-1">Executing {tool.title}...</h5>
            <p className="text-muted small mb-3">
              Your document is being processed by the Apache PDFBox processing engine.
            </p>
            <div className="progress mx-auto" style={{ height: '8px', maxWidth: '380px' }}>
              <div
                className="progress-bar progress-bar-striped progress-bar-animated bg-primary"
                style={{ width: `${jobResponse.progress || 50}%` }}
              ></div>
            </div>
            <div className="text-muted small font-monospace mt-2">
              Status: {jobResponse.status} • {jobResponse.progress}%
            </div>
          </div>
        )}

        {/* State C: Completed Success Screen with Download Button */}
        {jobResponse && jobResponse.status === 'COMPLETED' && (
          <div className="py-4 text-center">
            <div
              className="d-inline-flex align-items-center justify-content-center mb-3 shadow-xs"
              style={{
                width: '64px',
                height: '64px',
                borderRadius: '50%',
                background: '#ecfdf5',
                color: '#059669',
                fontSize: '2rem',
              }}
            >
              <i className="bi bi-check-lg"></i>
            </div>

            <h4 className="fw-bold text-slate-900 mb-1">{tool.title} Succeeded!</h4>
            <p className="text-muted small mb-4">
              Your file is ready for download. Processing took{' '}
              <strong className="text-slate-900 font-monospace">{jobResponse.processingDuration}</strong>.
            </p>

            <div
              className="p-3 rounded-3 bg-light border mx-auto mb-4 text-start"
              style={{ maxWidth: '480px' }}
            >
              <div className="d-flex align-items-center justify-content-between mb-2">
                <span className="small text-muted text-uppercase fw-semibold" style={{ fontSize: '0.7rem' }}>
                  Output Document
                </span>
                <span className="badge bg-success-subtle text-success border border-success-subtle font-monospace">
                  Ready
                </span>
              </div>
              <div className="fw-bold text-slate-900 text-truncate mb-1">{jobResponse.outputFileName}</div>
              <div className="text-muted font-monospace small" style={{ fontSize: '0.75rem' }}>
                File Size: {jobResponse.outputFileFormattedSize} • Job ID: #{jobResponse.jobId.slice(0, 8)}
              </div>
            </div>

            <div className="d-flex justify-content-center gap-3 flex-wrap">
              <button
                className="btn btn-outline-secondary bg-white px-3 py-2 fw-semibold shadow-xs"
                onClick={handleReset}
              >
                Process Another Document
              </button>
              <button
                className="btn btn-primary px-4 py-2 fw-bold shadow-xs d-inline-flex align-items-center gap-2"
                onClick={() => api.downloadPdfJobOutput(jobResponse.jobId, jobResponse.outputFileName || undefined)}
              >
                <i className="bi bi-download"></i>
                <span>Download Result File</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
