import React, { useState, useRef, useEffect } from 'react';
import type { DragEvent } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { PDF_TOOLS } from './PdfToolsHubPage';
import { api, getStoredToken } from '../services/api';
import { AuthModal } from '../components/AuthModal';
import type { PdfJobResponse } from '../types';

export const PdfToolWorkspacePage: React.FC = () => {
  const { toolId } = useParams<{ toolId: string }>();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const tool = PDF_TOOLS.find((t) => t.id === toolId) || {
    id: toolId || 'word-to-pdf',
    title: toolId === 'word-to-pdf' ? 'WORD to PDF' : (toolId?.toUpperCase().replace(/-/g, ' ') || 'PDF Tool'),
    category: 'Convert',
    description: 'Convert documents to PDF format with high fidelity.',
    icon: 'bi-file-earmark-word',
    color: '#2563eb',
    endpoint: `/convert/${toolId || 'word-to-pdf'}`,
    multiple: false,
    acceptedFormats: '.doc,.docx',
  };

  const [files, setFiles] = useState<File[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [jobResponse, setJobResponse] = useState<PdfJobResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);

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

  // Extended Tool Options
  const [cropTop, setCropTop] = useState<number>(36);
  const [cropBottom, setCropBottom] = useState<number>(36);
  const [cropLeft, setCropLeft] = useState<number>(36);
  const [cropRight, setCropRight] = useState<number>(36);
  const [imageQuality, setImageQuality] = useState<number>(0.7);
  const [customText, setCustomText] = useState<string>('Approved & Verified');
  const [xPos, setXPos] = useState<number>(50);
  const [yPos, setYPos] = useState<number>(700);
  const [customFontSize, setCustomFontSize] = useState<number>(14);
  const [textColor, setTextColor] = useState<string>('#000000');
  const [pageOrder, setPageOrder] = useState<string>('1');
  const [htmlContent, setHtmlContent] = useState<string>('');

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
    }, 1200);

    return () => clearInterval(interval);
  }, [jobResponse?.status, jobResponse?.jobId]);

  const handleFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const newFiles = Array.from(fileList);
    if (tool.multiple) {
      setFiles((prev) => [...prev, ...newFiles]);
    } else {
      setFiles([newFiles[0]]);
    }
    setError(null);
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
      case 'extract-pages': {
        const parsed = pagesInput
          .split(',')
          .map((s) => parseInt(s.trim(), 10))
          .filter((n) => !isNaN(n) && n > 0);
        return { pages: parsed.length ? parsed : [1] };
      }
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
      case 'image-to-text':
        return { language: ocrLanguage };
      case 'crop-pdf':
      case 'crop':
        return {
          top: cropTop,
          bottom: cropBottom,
          left: cropLeft,
          right: cropRight,
        };
      case 'compress-image':
        return { quality: imageQuality };
      case 'edit-pdf':
        return {
          text: customText,
          x: xPos,
          y: yPos,
          fontSize: customFontSize,
          color: textColor,
        };
      case 'organize-pdf':
        return { pageOrder, degrees };
      case 'html-to-pdf':
        return { html: htmlContent };
      default:
        return {};
    }
  };

  const handleExecute = async () => {
    if (files.length === 0) return;

    // Check token upfront
    const token = getStoredToken();
    if (!token) {
      setError('Authentication required: Please sign in to process documents with Kuwy Tools.');
      setShowAuthModal(true);
      return;
    }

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
      if (err.response?.status === 401 || err.message?.toLowerCase().includes('unauthorized')) {
        setError('Your session has expired or authentication failed. Please sign in again.');
        setShowAuthModal(true);
      } else {
        setError(err.response?.data?.message || err.message || 'Processing failed');
      }
      setProcessing(false);
    }
  };

  const handleReset = () => {
    setFiles([]);
    setJobResponse(null);
    setProcessing(false);
    setError(null);
    setUploadProgress(0);
    setCopiedLink(false);
  };

  const handleDownload = () => {
    if (jobResponse) {
      api.downloadPdfJobOutput(jobResponse.jobId, jobResponse.outputFileName || undefined);
    }
  };

  const handleCopyLink = () => {
    if (jobResponse) {
      const url = `${window.location.origin}/api/v1/jobs/${jobResponse.jobId}/download`;
      navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    }
  };

  // Compute action button label based on tool
  const getActionBtnLabel = () => {
    if (tool.id === 'word-to-pdf') return 'Convert to PDF';
    if (tool.id === 'merge') return 'Merge PDF';
    if (tool.id === 'split') return 'Split PDF';
    if (tool.id === 'compress') return 'Compress PDF';
    if (tool.id === 'images-to-pdf') return 'Convert to PDF';
    if (tool.id === 'pdf-to-images') return 'Convert to Images';
    if (tool.id === 'watermark') return 'Add Watermark';
    if (tool.id === 'page-numbers') return 'Add Page Numbers';
    if (tool.id === 'protect') return 'Protect PDF';
    if (tool.id === 'unlock') return 'Unlock PDF';
    return `Run ${tool.title}`;
  };

  // Hidden File Input
  const renderFileInput = () => (
    <input
      type="file"
      ref={fileInputRef}
      className="d-none"
      multiple={tool.multiple}
      accept={tool.acceptedFormats}
      onChange={(e) => handleFiles(e.target.files)}
    />
  );

  return (
    <div
      className={`d-flex flex-column animate-fade-in ${isDragging ? 'opacity-75 bg-light' : ''}`}
      style={{ minHeight: 'calc(100vh - 65px)', backgroundColor: '#ffffff' }}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {renderFileInput()}

      {/* ======================================================================
          STATE 1: INITIAL / EMPTY LANDING STATE - ENTERPRISE WORKSPACE
          ====================================================================== */}
      {files.length === 0 && !processing && !jobResponse && (
        <div className="d-flex flex-column flex-grow-1">
          {/* Top Breadcrumb & Quick Action Navigation Bar */}
          <div className="workspace-top-bar d-flex align-items-center justify-content-between px-3 px-md-4 py-2.5">
            <div className="d-flex align-items-center gap-2 flex-wrap">
              <button
                className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1.5 py-1 px-3 rounded-pill fw-semibold"
                onClick={() => navigate('/pdf-tools')}
                title="Return to PDF Tools Catalog"
              >
                <i className="bi bi-arrow-left"></i>
                <span>All PDF Tools</span>
              </button>
              <span className="text-muted small">/</span>
              <span
                className="badge rounded-pill fw-semibold"
                style={{
                  background: `${tool.color}15`,
                  color: tool.color,
                  border: `1px solid ${tool.color}35`,
                  fontSize: '0.72rem',
                }}
              >
                {tool.category}
              </span>
              <span className="text-muted small d-none d-sm-inline">/</span>
              <span className="small fw-bold text-dark d-none d-sm-inline">{tool.title}</span>
            </div>

            <div className="d-flex align-items-center gap-2">
              <button
                className="btn btn-sm btn-outline-secondary d-none d-md-inline-flex align-items-center gap-1.5 py-1 px-3 rounded-pill fw-semibold"
                onClick={() => navigate('/api-docs')}
                title="View REST API documentation"
              >
                <i className="bi bi-terminal-fill text-danger"></i>
                <span>API Docs</span>
              </button>
              <button
                className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-1.5 py-1 px-3 rounded-pill fw-semibold"
                onClick={() => navigate('/documents')}
                title="View document repository"
              >
                <i className="bi bi-folder2-open"></i>
                <span>Repository</span>
              </button>
            </div>
          </div>

          {/* Hero Section & Interactive Elevated Dropzone Box */}
          <div className="workspace-hero-wrap py-5 px-3 flex-grow-1">
            <div className="container" style={{ maxWidth: '960px' }}>
              {/* Tool Header */}
              <div className="text-center mx-auto mb-4" style={{ maxWidth: '720px' }}>
                <div className="d-inline-flex align-items-center gap-2 mb-2 px-3 py-1 rounded-pill bg-white border shadow-xs">
                  <span
                    className="rounded-circle d-inline-block"
                    style={{ width: '8px', height: '8px', backgroundColor: tool.color }}
                  ></span>
                  <span
                    className="small fw-bold text-muted text-uppercase tracking-wider"
                    style={{ fontSize: '0.72rem' }}
                  >
                    {tool.badge ? `${tool.badge} • ${tool.category}` : tool.category}
                  </span>
                </div>
                <h1
                  className="fw-bolder text-slate-900 mb-2 display-6"
                  style={{ letterSpacing: '-0.025em' }}
                >
                  {tool.title}
                </h1>
                <p className="text-muted fs-6 mb-0" style={{ lineHeight: '1.6' }}>
                  {tool.description || 'Convert, optimize, and transform your documents with lossless accuracy.'}
                </p>
              </div>

              {/* Elevated Interactive Dropzone Card */}
              <div
                className={`workspace-dropzone-box text-center mx-auto ${isDragging ? 'dragging' : ''}`}
                onClick={() => fileInputRef.current?.click()}
              >
                {/* Ambient Glowing Tool Icon Circle */}
                <div
                  className="workspace-tool-icon-circle shadow-sm"
                  style={{
                    background: `linear-gradient(135deg, ${tool.color}20 0%, ${tool.color}08 100%)`,
                    color: tool.color,
                    border: `1.5px solid ${tool.color}35`,
                  }}
                >
                  <i className={`bi ${tool.icon}`}></i>
                </div>

                {/* Primary Action Button */}
                <div className="mb-3">
                  <button
                    type="button"
                    className="workspace-primary-btn shadow"
                    style={{
                      background: `linear-gradient(135deg, ${tool.color} 0%, ${tool.color}dd 100%)`,
                      boxShadow: `0 8px 24px ${tool.color}35`,
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      fileInputRef.current?.click();
                    }}
                  >
                    <i className="bi bi-cloud-arrow-up-fill fs-5"></i>
                    <span>
                      Select {tool.id === 'word-to-pdf' ? 'WORD' : tool.id === 'images-to-pdf' ? 'IMAGE' : 'PDF'} Files
                    </span>
                  </button>
                </div>

                {/* Drag Hint */}
                <p className="text-muted small mb-3 fw-medium">
                  <span className="d-none d-sm-inline">
                    or drag & drop your {tool.id === 'word-to-pdf' ? 'Word' : 'PDF'} files anywhere inside this card
                  </span>
                  <span className="d-sm-none">Tap button above to select files from your device</span>
                </p>

                {/* Quick Pre-Upload Configuration Widget (for OCR Language, Rotation, etc.) */}
                {tool.id === 'ocr' && (
                  <div
                    className="p-2.5 rounded-3 border bg-light d-inline-flex align-items-center gap-2 flex-wrap mb-3 mx-auto shadow-xs"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <span className="small text-muted fw-bold">
                      <i className="bi bi-translate text-primary me-1"></i>Recognition Language:
                    </span>
                    <div className="btn-group btn-group-sm">
                      {[
                        { id: 'eng', label: 'English (eng)' },
                        { id: 'tam', label: 'Tamil (தமிழ்)' },
                        { id: 'hin', label: 'Hindi (हिन्दी)' },
                      ].map((l) => (
                        <button
                          key={l.id}
                          type="button"
                          className={`btn btn-sm fw-semibold ${
                            ocrLanguage === l.id ? 'btn-primary' : 'btn-outline-secondary bg-white'
                          }`}
                          onClick={() => setOcrLanguage(l.id)}
                        >
                          {l.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {tool.id === 'rotate' && (
                  <div
                    className="p-2.5 rounded-3 border bg-light d-inline-flex align-items-center gap-2 flex-wrap mb-3 mx-auto shadow-xs"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <span className="small text-muted fw-bold">
                      <i className="bi bi-arrow-repeat text-primary me-1"></i>Default Angle:
                    </span>
                    <div className="btn-group btn-group-sm">
                      {[90, 180, 270].map((deg) => (
                        <button
                          key={deg}
                          type="button"
                          className={`btn btn-sm fw-semibold ${
                            degrees === deg ? 'btn-primary' : 'btn-outline-secondary bg-white'
                          }`}
                          onClick={() => setDegrees(deg)}
                        >
                          {deg}° CW
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* File Specs & Security Badges Pill Bar */}
                <div className="d-flex justify-content-center align-items-center gap-2 flex-wrap mt-2">
                  <span className="workspace-specs-pill">
                    <i className="bi bi-file-earmark-check text-primary"></i>
                    Formats: {tool.acceptedFormats.replace(/\./g, ' ').toUpperCase()}
                  </span>
                  <span className="workspace-specs-pill">
                    <i className="bi bi-hdd-network text-success"></i>
                    Max 50 MB
                  </span>
                  <span className="workspace-specs-pill">
                    <i className="bi bi-shield-lock-fill text-muted"></i>
                    256-Bit SSL • Auto-Purged in 2h
                  </span>
                  {tool.multiple && (
                    <span className="workspace-specs-pill">
                      <i className="bi bi-collection text-info"></i>
                      Multi-File Batch Supported
                    </span>
                  )}
                </div>
              </div>

              {/* 3-Step Guided Workflow Strip */}
              <div className="mt-5 mx-auto" style={{ maxWidth: '820px' }}>
                <div className="text-center mb-3">
                  <span className="small fw-bold text-muted text-uppercase tracking-wider">
                    How It Works in 3 Simple Steps
                  </span>
                </div>
                <div className="row g-3">
                  <div className="col-md-4 col-12">
                    <div className="workspace-step-card">
                      <div className="workspace-step-num bg-primary-subtle text-primary">1</div>
                      <div className="fw-bold text-dark small mb-1">Select Document</div>
                      <div className="text-muted" style={{ fontSize: '0.75rem' }}>
                        Choose files from your computer, tablet, or phone.
                      </div>
                    </div>
                  </div>
                  <div className="col-md-4 col-12">
                    <div className="workspace-step-card">
                      <div className="workspace-step-num bg-success-subtle text-success">2</div>
                      <div className="fw-bold text-dark small mb-1">Process in Memory</div>
                      <div className="text-muted" style={{ fontSize: '0.75rem' }}>
                        Engine transforms pages with native speed and OCR fidelity.
                      </div>
                    </div>
                  </div>
                  <div className="col-md-4 col-12">
                    <div className="workspace-step-card">
                      <div className="workspace-step-num bg-warning-subtle text-warning">3</div>
                      <div className="fw-bold text-dark small mb-1">Download & Share</div>
                      <div className="text-muted" style={{ fontSize: '0.75rem' }}>
                        Download the processed file directly or copy the stream link.
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Enterprise Features Quality Grid */}
              <div className="mt-4 mx-auto" style={{ maxWidth: '820px' }}>
                <div className="row g-3">
                  <div className="col-md-3 col-6">
                    <div className="workspace-feature-card">
                      <div className="workspace-feature-icon bg-danger-subtle text-danger">
                        <i className="bi bi-lightning-charge-fill"></i>
                      </div>
                      <div className="fw-bold text-dark small mb-1">Lightning Speed</div>
                      <div className="text-muted" style={{ fontSize: '0.72rem' }}>
                        Sub-second processing with byte streaming.
                      </div>
                    </div>
                  </div>
                  <div className="col-md-3 col-6">
                    <div className="workspace-feature-card">
                      <div className="workspace-feature-icon bg-success-subtle text-success">
                        <i className="bi bi-shield-lock-fill"></i>
                      </div>
                      <div className="fw-bold text-dark small mb-1">100% Private</div>
                      <div className="text-muted" style={{ fontSize: '0.72rem' }}>
                        Strictly encrypted payload, auto-purged after 2 hours.
                      </div>
                    </div>
                  </div>
                  <div className="col-md-3 col-6">
                    <div className="workspace-feature-card">
                      <div className="workspace-feature-icon bg-primary-subtle text-primary">
                        <i className="bi bi-check2-circle"></i>
                      </div>
                      <div className="fw-bold text-dark small mb-1">High Accuracy</div>
                      <div className="text-muted" style={{ fontSize: '0.72rem' }}>
                        Preserves fonts, vector graphics, and OCR text layers.
                      </div>
                    </div>
                  </div>
                  <div className="col-md-3 col-6">
                    <div className="workspace-feature-card">
                      <div className="workspace-feature-icon bg-info-subtle text-info">
                        <i className="bi bi-phone-fill"></i>
                      </div>
                      <div className="fw-bold text-dark small mb-1">All Platforms</div>
                      <div className="text-muted" style={{ fontSize: '0.72rem' }}>
                        Works smoothly on mobile, tablet, and desktop.
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Related Tools Quick Switcher */}
              <div className="mt-5 mx-auto" style={{ maxWidth: '820px' }}>
                <div className="d-flex align-items-center justify-content-between mb-3">
                  <span className="small fw-bold text-muted text-uppercase tracking-wider">
                    Other Popular PDF Tools
                  </span>
                  <button
                    className="btn btn-sm btn-link text-primary text-decoration-none p-0 fw-semibold"
                    onClick={() => navigate('/pdf-tools')}
                  >
                    View all tools <i className="bi bi-arrow-right"></i>
                  </button>
                </div>
                <div className="row g-2">
                  {PDF_TOOLS.filter((t) => t.id !== tool.id)
                    .slice(0, 6)
                    .map((rt) => (
                      <div key={rt.id} className="col-md-4 col-sm-6 col-12">
                        <div
                          className="p-2.5 rounded-3 bg-white border shadow-xs d-flex align-items-center justify-content-between transition-all"
                          style={{ cursor: 'pointer' }}
                          onClick={() => navigate(`/pdf-tools/${rt.id}`)}
                        >
                          <div className="d-flex align-items-center gap-2 text-truncate">
                            <div
                              className="rounded-2 d-flex align-items-center justify-content-center"
                              style={{
                                width: '32px',
                                height: '32px',
                                background: `${rt.color}15`,
                                color: rt.color,
                                fontSize: '1rem',
                                flexShrink: 0,
                              }}
                            >
                              <i className={`bi ${rt.icon}`}></i>
                            </div>
                            <div className="text-truncate">
                              <div className="fw-semibold text-dark small text-truncate">{rt.title}</div>
                              <div className="text-muted" style={{ fontSize: '0.68rem' }}>
                                {rt.category}
                              </div>
                            </div>
                          </div>
                          <i className="bi bi-chevron-right text-muted small ms-2"></i>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================================
          STATE 2: FILES LOADED / WORKSPACE STATE (Screenshot 3 Match)
          ====================================================================== */}
      {files.length > 0 && !processing && !jobResponse && (
        <div className="row g-0 flex-grow-1" style={{ minHeight: 'calc(100vh - 65px)' }}>
          {/* Main Stage (Left / Canvas) */}
          <div
            className="col-lg-9 col-12 p-4 d-flex flex-column position-relative justify-content-center align-items-center"
            style={{ backgroundColor: '#f4f5f7' }}
          >
            {/* Floating Top-Right "Add More Files" Button with Badge */}
            <div className="kuwy-fab-add">
              <span className="kuwy-fab-label d-none d-sm-inline">Add more files</span>
              <button
                className="kuwy-fab-btn"
                title="Add more files"
                onClick={() => fileInputRef.current?.click()}
              >
                <i className="bi bi-plus-lg"></i>
                <span className="kuwy-fab-count-badge">{files.length}</span>
              </button>
            </div>

            {/* Document Thumbnail Cards Container */}
            <div className="d-flex flex-wrap gap-4 justify-content-center align-items-center p-3">
              {files.map((file, idx) => {
                const isWord = file.name.endsWith('.docx') || file.name.endsWith('.doc');
                const isImg = file.type.startsWith('image/');

                return (
                  <div key={idx} className="kuwy-doc-card">
                    {/* Top hover action buttons */}
                    <div className="w-100 d-flex justify-content-between align-items-center mb-2">
                      <button
                        className="btn btn-sm btn-link text-muted p-0"
                        title="Rotate Preview"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDegrees((d) => (d + 90) % 360);
                        }}
                      >
                        <i className="bi bi-arrow-repeat fs-6"></i>
                      </button>
                      <button
                        className="btn btn-sm btn-link text-danger p-0"
                        title="Remove Document"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeFile(idx);
                        }}
                      >
                        <i className="bi bi-trash fs-6"></i>
                      </button>
                    </div>

                    {/* Document Icon / Badge */}
                    <div className="my-auto d-flex align-items-center justify-content-center">
                      {isWord ? (
                        <div className="kuwy-doc-card-badge-word">
                          <span className="kuwy-word-tag">DOCX</span>
                          <i className="bi bi-file-earmark-word kuwy-word-icon"></i>
                        </div>
                      ) : isImg ? (
                        <div className="kuwy-doc-card-badge-word bg-light">
                          <i className="bi bi-file-earmark-image fs-1 text-warning"></i>
                        </div>
                      ) : (
                        <div className="kuwy-doc-card-badge-pdf">
                          <span className="kuwy-pdf-tag">PDF</span>
                          <i className="bi bi-file-earmark-pdf fs-1 text-danger"></i>
                        </div>
                      )}
                    </div>

                    {/* Document Filename underneath (Exact Screenshot 3 Match!) */}
                    <div
                      className="text-truncate small text-center text-slate-800 fw-semibold mt-2 w-100"
                      title={file.name}
                      style={{ fontSize: '0.78rem' }}
                    >
                      {file.name}
                    </div>
                  </div>
                );
              })}
            </div>

            {error && (
              <div
                className="alert alert-danger py-2.5 px-3 mt-3 small d-flex align-items-center justify-content-between gap-3 shadow-xs rounded-3"
                style={{ maxWidth: '640px' }}
              >
                <div className="d-flex align-items-center gap-2">
                  <i className="bi bi-exclamation-triangle-fill fs-6 text-danger"></i>
                  <span>{error}</span>
                </div>
                {(!getStoredToken() ||
                  error.toLowerCase().includes('auth') ||
                  error.toLowerCase().includes('session') ||
                  error.toLowerCase().includes('network')) && (
                  <button
                    type="button"
                    className="btn btn-sm btn-danger py-1 px-3 rounded-pill fw-semibold shadow-xs text-nowrap"
                    onClick={() => setShowAuthModal(true)}
                  >
                    <i className="bi bi-box-arrow-in-right me-1"></i>Sign In
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Right Sidebar Options Panel (Screenshot 3 Match) */}
          <div
            className="col-lg-3 col-12 bg-white d-flex flex-column justify-content-between p-4"
            style={{ borderLeft: '1px solid #e5e7eb' }}
          >
            <div>
              <h3 className="fw-bold text-center text-dark mb-4" style={{ fontSize: '1.45rem' }}>
                {tool.title}
              </h3>

              {/* Tool Specific Configs */}
              {tool.id === 'word-to-pdf' && (
                <div className="text-secondary small mb-4" style={{ lineHeight: '1.6' }}>
                  <p className="mb-2">
                    Convert your Microsoft Word documents into clean, searchable, and professional PDF files.
                  </p>
                  <div className="p-3 bg-light rounded-3 border">
                    <div className="fw-semibold text-dark mb-1">
                      <i className="bi bi-check-circle-fill text-success me-1"></i> Native Text Formatting
                    </div>
                    <div className="text-muted" style={{ fontSize: '0.75rem' }}>
                      Headings, paragraph alignments, tables, and lists are accurately preserved with Apache POI and PDFBox.
                    </div>
                  </div>
                </div>
              )}

              {tool.id === 'rotate' && (
                <div className="mb-4">
                  <label className="form-label small fw-bold text-dark mb-2">Rotation Angle:</label>
                  <div className="btn-group w-100" role="group">
                    {[90, 180, 270].map((deg) => (
                      <button
                        key={deg}
                        type="button"
                        className={`btn btn-sm ${degrees === deg ? 'btn-danger' : 'btn-outline-secondary'}`}
                        onClick={() => setDegrees(deg)}
                      >
                        {deg}° Clockwise
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {tool.id === 'split' && (
                <div className="mb-4">
                  <label className="form-label small fw-bold text-dark mb-1">Page Ranges:</label>
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    value={pageRanges}
                    placeholder="e.g. 1-3, 5"
                    onChange={(e) => setPageRanges(e.target.value)}
                  />
                  <span className="text-muted small" style={{ fontSize: '0.72rem' }}>Separate multiple ranges with commas</span>
                </div>
              )}

              {(tool.id === 'delete-pages' || tool.id === 'extract-pages') && (
                <div className="mb-4">
                  <label className="form-label small fw-bold text-dark mb-1">Page Numbers:</label>
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    value={pagesInput}
                    placeholder="e.g. 1, 3, 5"
                    onChange={(e) => setPagesInput(e.target.value)}
                  />
                </div>
              )}

              {tool.id === 'watermark' && (
                <div className="d-flex flex-column gap-3 mb-4">
                  <div>
                    <label className="form-label small fw-bold text-dark mb-1">Watermark Text:</label>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      value={watermarkText}
                      onChange={(e) => setWatermarkText(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="form-label small fw-bold text-dark mb-1">Font Size: {watermarkFontSize}px</label>
                    <input
                      type="range"
                      className="form-range"
                      min="24"
                      max="72"
                      value={watermarkFontSize}
                      onChange={(e) => setWatermarkFontSize(parseInt(e.target.value, 10))}
                    />
                  </div>
                  <div>
                    <label className="form-label small fw-bold text-dark mb-1">
                      Opacity: {Math.round(watermarkOpacity * 100)}%
                    </label>
                    <input
                      type="range"
                      className="form-range"
                      min="0.1"
                      max="0.9"
                      step="0.05"
                      value={watermarkOpacity}
                      onChange={(e) => setWatermarkOpacity(parseFloat(e.target.value))}
                    />
                  </div>
                </div>
              )}

              {tool.id === 'page-numbers' && (
                <div className="d-flex flex-column gap-3 mb-4">
                  <div>
                    <label className="form-label small fw-bold text-dark mb-1">Position:</label>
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
                  <div>
                    <label className="form-label small fw-bold text-dark mb-1">Format:</label>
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

              {tool.id === 'protect' && (
                <div className="d-flex flex-column gap-3 mb-4">
                  <div>
                    <label className="form-label small fw-bold text-dark mb-1">Set Password:</label>
                    <input
                      type="password"
                      className="form-control form-control-sm"
                      value={password}
                      placeholder="Enter secure password"
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="form-label small fw-bold text-dark mb-1">Owner Password (optional):</label>
                    <input
                      type="password"
                      className="form-control form-control-sm"
                      value={ownerPassword}
                      placeholder="Optional"
                      onChange={(e) => setOwnerPassword(e.target.value)}
                    />
                  </div>
                </div>
              )}

              {tool.id === 'pdf-to-images' && (
                <div className="d-flex flex-column gap-3 mb-4">
                  <div>
                    <label className="form-label small fw-bold text-dark mb-1">Format:</label>
                    <select
                      className="form-select form-select-sm"
                      value={imageFormat}
                      onChange={(e) => setImageFormat(e.target.value)}
                    >
                      <option value="jpg">JPG</option>
                      <option value="png">PNG</option>
                    </select>
                  </div>
                  <div>
                    <label className="form-label small fw-bold text-dark mb-1">Resolution: {dpi} DPI</label>
                    <select
                      className="form-select form-select-sm"
                      value={dpi}
                      onChange={(e) => setDpi(parseInt(e.target.value, 10))}
                    >
                      <option value="150">Standard (150 DPI)</option>
                      <option value="300">High Quality (300 DPI)</option>
                    </select>
                  </div>
                </div>
              )}

              {tool.id === 'ocr' && (
                <div className="mb-4">
                  <label className="form-label small fw-bold text-dark mb-1">OCR Recognition Language:</label>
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
              )}

              {tool.id === 'compress' && (
                <div className="p-3 bg-light rounded-3 border mb-4 small text-muted">
                  <div className="fw-semibold text-dark mb-1">
                    <i className="bi bi-shield-check text-success me-1"></i> Extreme Compression
                  </div>
                  Stream objects and fonts will be compressed while retaining high reading clarity.
                </div>
              )}

              {tool.id === 'compress-image' && (
                <div className="d-flex flex-column gap-3 mb-4">
                  <div>
                    <label className="form-label small fw-bold text-dark mb-1">
                      Compression Quality: {Math.round(imageQuality * 100)}%
                    </label>
                    <input
                      type="range"
                      className="form-range"
                      min="0.2"
                      max="0.9"
                      step="0.05"
                      value={imageQuality}
                      onChange={(e) => setImageQuality(parseFloat(e.target.value))}
                    />
                    <div className="d-flex justify-content-between text-muted small" style={{ fontSize: '0.72rem' }}>
                      <span>Smallest File (30%)</span>
                      <span>Balanced (60%)</span>
                      <span>High Fidelity (85%)</span>
                    </div>
                  </div>
                </div>
              )}

              {(tool.id === 'crop-pdf' || tool.id === 'crop') && (
                <div className="d-flex flex-column gap-3 mb-4">
                  <div className="row g-2">
                    <div className="col-6">
                      <label className="form-label small fw-bold text-dark mb-1">Top Margin (pt):</label>
                      <input
                        type="number"
                        className="form-control form-control-sm"
                        value={cropTop}
                        onChange={(e) => setCropTop(parseFloat(e.target.value) || 0)}
                      />
                    </div>
                    <div className="col-6">
                      <label className="form-label small fw-bold text-dark mb-1">Bottom Margin (pt):</label>
                      <input
                        type="number"
                        className="form-control form-control-sm"
                        value={cropBottom}
                        onChange={(e) => setCropBottom(parseFloat(e.target.value) || 0)}
                      />
                    </div>
                    <div className="col-6">
                      <label className="form-label small fw-bold text-dark mb-1">Left Margin (pt):</label>
                      <input
                        type="number"
                        className="form-control form-control-sm"
                        value={cropLeft}
                        onChange={(e) => setCropLeft(parseFloat(e.target.value) || 0)}
                      />
                    </div>
                    <div className="col-6">
                      <label className="form-label small fw-bold text-dark mb-1">Right Margin (pt):</label>
                      <input
                        type="number"
                        className="form-control form-control-sm"
                        value={cropRight}
                        onChange={(e) => setCropRight(parseFloat(e.target.value) || 0)}
                      />
                    </div>
                  </div>
                  <div className="text-muted small" style={{ fontSize: '0.75rem' }}>
                    Tip: 72 points equals 1 inch (2.54 cm).
                  </div>
                </div>
              )}

              {tool.id === 'edit-pdf' && (
                <div className="d-flex flex-column gap-3 mb-4">
                  <div>
                    <label className="form-label small fw-bold text-dark mb-1">Custom Text / Annotation:</label>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      value={customText}
                      placeholder="e.g. APPROVED & VERIFIED"
                      onChange={(e) => setCustomText(e.target.value)}
                    />
                  </div>
                  <div className="row g-2">
                    <div className="col-6">
                      <label className="form-label small fw-bold text-dark mb-1">X Position (pt):</label>
                      <input
                        type="number"
                        className="form-control form-control-sm"
                        value={xPos}
                        onChange={(e) => setXPos(parseFloat(e.target.value) || 0)}
                      />
                    </div>
                    <div className="col-6">
                      <label className="form-label small fw-bold text-dark mb-1">Y Position (pt):</label>
                      <input
                        type="number"
                        className="form-control form-control-sm"
                        value={yPos}
                        onChange={(e) => setYPos(parseFloat(e.target.value) || 0)}
                      />
                    </div>
                    <div className="col-6">
                      <label className="form-label small fw-bold text-dark mb-1">Font Size:</label>
                      <input
                        type="number"
                        className="form-control form-control-sm"
                        value={customFontSize}
                        onChange={(e) => setCustomFontSize(parseInt(e.target.value, 10) || 12)}
                      />
                    </div>
                    <div className="col-6">
                      <label className="form-label small fw-bold text-dark mb-1">Text Color:</label>
                      <input
                        type="color"
                        className="form-control form-control-sm form-control-color w-100"
                        value={textColor}
                        onChange={(e) => setTextColor(e.target.value)}
                      />
                    </div>
                  </div>
                </div>
              )}

              {tool.id === 'image-to-text' && (
                <div className="mb-4">
                  <label className="form-label small fw-bold text-dark mb-1">OCR Recognition Language:</label>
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
              )}

              {tool.id === 'organize-pdf' && (
                <div className="d-flex flex-column gap-3 mb-4">
                  <div>
                    <label className="form-label small fw-bold text-dark mb-1">New Page Order (comma-separated):</label>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      value={pageOrder}
                      placeholder="e.g. 3, 1, 2"
                      onChange={(e) => setPageOrder(e.target.value)}
                    />
                    <div className="text-muted small mt-1" style={{ fontSize: '0.74rem' }}>
                      Specify the target order of pages (e.g. "2, 1" to swap pages 1 and 2).
                    </div>
                  </div>
                  <div>
                    <label className="form-label small fw-bold text-dark mb-1">Page Rotation:</label>
                    <div className="d-flex gap-2">
                      {[0, 90, 180, 270].map((deg) => (
                        <button
                          key={deg}
                          type="button"
                          className={`btn btn-sm flex-fill ${degrees === deg ? 'btn-danger' : 'btn-outline-secondary'}`}
                          onClick={() => setDegrees(deg)}
                        >
                          {deg}°
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {tool.id === 'html-to-pdf' && (
                <div className="d-flex flex-column gap-3 mb-4">
                  <div>
                    <label className="form-label small fw-bold text-dark mb-1">Raw HTML Snippet (Optional):</label>
                    <textarea
                      className="form-control font-monospace small"
                      rows={4}
                      value={htmlContent}
                      placeholder="Or upload .html / .htm file on the left"
                      onChange={(e) => setHtmlContent(e.target.value)}
                      style={{ fontSize: '0.75rem' }}
                    ></textarea>
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Sticky Action: Huge Red Button (Screenshot 3 Match!) */}
            <div className="pt-4 border-top">
              <button
                className="btn btn-kuwy-primary w-100 py-3 d-flex align-items-center justify-content-center gap-2 rounded-3 shadow"
                style={{ fontSize: '1.2rem', padding: '14px 20px' }}
                onClick={handleExecute}
              >
                <span>{getActionBtnLabel()}</span>
                <i className="bi bi-arrow-right-circle fs-5"></i>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================================
          STATE 3: CONVERTING / PROCESSING STATE
          ====================================================================== */}
      {processing && (
        <div className="container py-5 my-auto text-center">
          <div className="mx-auto" style={{ maxWidth: '640px' }}>
            {/* Animated Tool Icon */}
            <div
              className="workspace-tool-icon-circle shadow-sm mb-3"
              style={{
                background: `linear-gradient(135deg, ${tool.color}20 0%, ${tool.color}08 100%)`,
                color: tool.color,
                border: `1.5px solid ${tool.color}35`,
              }}
            >
              <i className={`bi ${tool.icon}`}></i>
            </div>

            <h2 className="fw-bolder mb-2 text-dark" style={{ fontSize: '2rem', letterSpacing: '-0.02em' }}>
              Processing {tool.title}...
            </h2>
            <p className="text-muted small mb-4">
              Please wait while our engine processes your document with high accuracy.
            </p>

            {/* Sleek Circular Spinning Arc */}
            <div className="kuwy-spinner-arc mb-4"></div>

            {/* Animated Pulse Bar */}
            <div className="workspace-pulse-bar mb-3">
              <div className="workspace-pulse-bar-fill"></div>
            </div>

            <div className="text-muted small font-monospace">
              {uploadProgress < 100 && !jobResponse ? (
                <span>Streaming document payload ({uploadProgress}%)...</span>
              ) : (
                <span>{jobResponse?.status || 'PROCESSING'} • Apache PDFBox & Tesseract Engine</span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ======================================================================
          STATE 4: SUCCESS / DOWNLOAD STATE
          ====================================================================== */}
      {jobResponse && jobResponse.status === 'COMPLETED' && (
        <div className="container py-5 my-auto text-center">
          <div className="mx-auto" style={{ maxWidth: '780px' }}>
            {/* Success Checkmark Badge */}
            <div
              className="rounded-circle bg-success-subtle text-success mx-auto mb-3 d-flex align-items-center justify-content-center shadow-sm"
              style={{ width: '64px', height: '64px', fontSize: '2rem' }}
            >
              <i className="bi bi-check-lg"></i>
            </div>

            {/* Main Success Title */}
            <h1 className="fw-bolder text-dark mb-2" style={{ fontSize: '2.25rem', letterSpacing: '-0.02em' }}>
              {tool.id === 'word-to-pdf'
                ? 'WORD file has been converted to PDF'
                : `${tool.title} has completed successfully`}
            </h1>
            <p className="text-muted small mb-4">
              Your processed file is ready. Download it directly or copy the stream URL.
            </p>

            {/* Big Prominent Red Download Button + Action Circles */}
            <div className="d-flex justify-content-center align-items-center gap-3 mb-5 flex-wrap">
              {/* Back / Restart Circle */}
              <button
                className="btn btn-secondary rounded-circle d-flex align-items-center justify-content-center text-white"
                style={{ width: '48px', height: '48px', backgroundColor: '#475569' }}
                title="Convert another document"
                onClick={handleReset}
              >
                <i className="bi bi-arrow-left fs-5"></i>
              </button>

              {/* Big Red Download PDF Button */}
              <button
                className="btn btn-kuwy-primary py-3 px-5 rounded-3 d-inline-flex align-items-center gap-2 shadow"
                style={{ fontSize: '1.25rem', padding: '16px 42px' }}
                onClick={handleDownload}
              >
                <i className="bi bi-download fs-4"></i>
                <span>Download {jobResponse.outputFileName ? 'Result' : 'PDF'}</span>
              </button>

              {/* Copy Share Link Circle */}
              <button
                className="btn-kuwy-circle"
                title={copiedLink ? 'Link Copied!' : 'Copy download link'}
                onClick={handleCopyLink}
              >
                <i className={`bi ${copiedLink ? 'bi-check-lg' : 'bi-link-45deg'}`}></i>
              </button>

              {/* Reset / New File Circle */}
              <button
                className="btn-kuwy-circle"
                title="Process another document"
                onClick={handleReset}
              >
                <i className="bi bi-arrow-repeat"></i>
              </button>
            </div>

            {/* Output File Summary Pill */}
            {jobResponse.outputFileName && (
              <div className="mb-4">
                <span className="workspace-specs-pill py-2 px-3">
                  <i className="bi bi-file-earmark-check-fill text-success"></i>
                  Output File: <strong className="text-dark">{jobResponse.outputFileName}</strong>
                </span>
              </div>
            )}

            {/* "Continue to..." Recommendations Card */}
            <div className="kuwy-continue-card mb-4 text-start">
              <div className="fw-bold text-dark mb-3" style={{ fontSize: '0.96rem' }}>
                <i className="bi bi-arrow-right-circle text-primary me-1.5"></i>Continue with other tools...
              </div>
              <div className="row g-2">
                <div className="col-md-4 col-sm-6">
                  <div className="kuwy-continue-item" onClick={() => navigate('/pdf-tools/compress')}>
                    <span className="d-flex align-items-center gap-2">
                      <i className="bi bi-file-zip text-success"></i>
                      <span>Compress PDF</span>
                    </span>
                    <i className="bi bi-chevron-right text-muted small"></i>
                  </div>
                </div>
                <div className="col-md-4 col-sm-6">
                  <div className="kuwy-continue-item" onClick={() => navigate('/pdf-tools/merge')}>
                    <span className="d-flex align-items-center gap-2">
                      <i className="bi bi-files text-danger"></i>
                      <span>Merge PDF</span>
                    </span>
                    <i className="bi bi-chevron-right text-muted small"></i>
                  </div>
                </div>
                <div className="col-md-4 col-sm-6">
                  <div className="kuwy-continue-item" onClick={() => navigate('/pdf-tools/split')}>
                    <span className="d-flex align-items-center gap-2">
                      <i className="bi bi-scissors text-danger"></i>
                      <span>Split PDF</span>
                    </span>
                    <i className="bi bi-chevron-right text-muted small"></i>
                  </div>
                </div>
                <div className="col-md-4 col-sm-6">
                  <div className="kuwy-continue-item" onClick={() => navigate('/pdf-tools/protect')}>
                    <span className="d-flex align-items-center gap-2">
                      <i className="bi bi-shield-lock text-primary"></i>
                      <span>Protect PDF</span>
                    </span>
                    <i className="bi bi-chevron-right text-muted small"></i>
                  </div>
                </div>
                <div className="col-md-4 col-sm-6">
                  <div className="kuwy-continue-item" onClick={() => navigate('/pdf-tools/rotate')}>
                    <span className="d-flex align-items-center gap-2">
                      <i className="bi bi-arrow-repeat text-warning"></i>
                      <span>Rotate PDF</span>
                    </span>
                    <i className="bi bi-chevron-right text-muted small"></i>
                  </div>
                </div>
                <div className="col-md-4 col-sm-6">
                  <div className="kuwy-continue-item" onClick={() => navigate('/pdf-tools/watermark')}>
                    <span className="d-flex align-items-center gap-2">
                      <i className="bi bi-badge-ad text-secondary"></i>
                      <span>Add Watermark</span>
                    </span>
                    <i className="bi bi-chevron-right text-muted small"></i>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Auth Modal for Unauthenticated Users */}
      <AuthModal
        isOpen={showAuthModal}
        initialMode="login"
        onClose={() => setShowAuthModal(false)}
        onSuccess={() => {
          setShowAuthModal(false);
          setError(null);
        }}
      />
    </div>
  );
};
