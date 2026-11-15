import React, { useState, useRef, useEffect } from 'react';
import type { DragEvent } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { PDF_TOOLS } from './PdfToolsHubPage';
import { api, getStoredToken, isAdminUser } from '../services/api';
import { AuthModal } from '../components/AuthModal';
import type { PdfJobResponse } from '../types';

type LevelTier = 'LOW' | 'MEDIUM' | 'HIGH';

interface LevelPresetItem {
  id: LevelTier;
  title: string;
  range: string;
  presetValue: number;
  desc: string;
  tag: string;
}

interface LevelPresetRangeControlProps {
  levelLabel: string;
  rangeLabel: string;
  valueLabel: string;
  activeTier: LevelTier;
  levels: LevelPresetItem[];
  value: number;
  min: number;
  max: number;
  step: number;
  rangeId: string;
  scaleLabels: [string, string, string];
  onChange: (val: number) => void;
}

const getTierFromBounds = (val: number, lowMax: number, medMax: number): LevelTier => {
  if (val <= lowMax) return 'LOW';
  if (val <= medMax) return 'MEDIUM';
  return 'HIGH';
};

const LevelPresetRangeControl: React.FC<LevelPresetRangeControlProps> = ({
  levelLabel,
  rangeLabel,
  valueLabel,
  activeTier,
  levels,
  value,
  min,
  max,
  step,
  rangeId,
  scaleLabels,
  onChange,
}) => (
  <>
    <div>
      <label className="form-label small fw-bold text-dark mb-2">{levelLabel}</label>
      <div className="d-flex flex-column gap-2">
        {levels.map((lvl) => {
          const isSelected = activeTier === lvl.id;
          return (
            <button
              key={lvl.id}
              type="button"
              onClick={() => onChange(lvl.presetValue)}
              className={`text-start p-2.5 rounded-3 border transition-all ${isSelected
                ? 'bg-danger-subtle border-danger shadow-sm'
                : 'bg-white border-secondary-subtle'
                }`}
            >
              <div className="d-flex align-items-center justify-content-between gap-2">
                <span className={`fw-bold small ${isSelected ? 'text-danger' : 'text-dark'}`}>
                  {lvl.title}
                </span>
                <span
                  className={`badge rounded-pill ${isSelected ? 'bg-danger text-white' : 'bg-white text-secondary border'
                    }`}
                  style={{ fontSize: '0.68rem' }}
                >
                  {lvl.range} • {lvl.tag}
                </span>
              </div>
              <div className="text-muted mt-1" style={{ fontSize: '0.73rem' }}>
                {lvl.desc}
              </div>
            </button>
          );
        })}
      </div>
    </div>

    <div className="p-3 bg-light rounded-3 border">
      <div className="d-flex align-items-center justify-content-between mb-1">
        <label htmlFor={rangeId} className="small fw-bold text-dark mb-0">
          {rangeLabel}
        </label>
        <span className="badge bg-dark text-white">
          {activeTier} • {valueLabel}
        </span>
      </div>
      <input
        id={rangeId}
        type="range"
        className="form-range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseInt(e.target.value, 10))}
      />
      <div className="d-flex justify-content-between text-muted" style={{ fontSize: '0.68rem' }}>
        <span>{scaleLabels[0]}</span>
        <span>{scaleLabels[1]}</span>
        <span>{scaleLabels[2]}</span>
      </div>
    </div>
  </>
);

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
  const [imageCompressPercent, setImageCompressPercent] = useState<number>(50);
  const [compressionPercent, setCompressionPercent] = useState<number>(55);
  const [ocrDpi, setOcrDpi] = useState<number>(200);
  const [encryptionBits, setEncryptionBits] = useState<number>(128);
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [compressionRuns, setCompressionRuns] = useState<
    Array<{
      jobId: string;
      level: LevelTier;
      compressionPercent: number;
      inputSize: number;
      outputSize: number;
      outputFileName: string | null;
    }>
  >([]);
  const [customText, setCustomText] = useState<string>('Approved & Verified');
  const [xPos, setXPos] = useState<number>(50);
  const [yPos, setYPos] = useState<number>(700);
  const [customFontSize, setCustomFontSize] = useState<number>(14);
  const [textColor, setTextColor] = useState<string>('#000000');
  const [pageOrder, setPageOrder] = useState<string>('1');
  const [htmlContent, setHtmlContent] = useState<string>('');

  const getCompressionTier = (pct: number): LevelTier => getTierFromBounds(pct, 35, 65);
  const computedImageQuality = Number((0.95 - (imageCompressPercent / 100) * 0.8).toFixed(2));

  const formatFileSize = (bytes: number): string => {
    if (!bytes || bytes <= 0) return '0 B';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  // Reset workspace cleanly when switching tools via navigation
  useEffect(() => {
    setFiles([]);
    setJobResponse(null);
    setProcessing(false);
    setError(null);
    setUploadProgress(0);
    setCopiedLink(false);
    setCompressionRuns([]);
    setPassword('');
    setOwnerPassword('');
    setShowPassword(false);
    setHtmlContent('');
  }, [toolId]);

  // Record completed PDF / image compression runs for side-by-side comparison
  useEffect(() => {
    if ((tool.id !== 'compress' && tool.id !== 'compress-image') || !jobResponse || jobResponse.status !== 'COMPLETED') {
      return;
    }
    const activePct = tool.id === 'compress' ? compressionPercent : imageCompressPercent;
    const tier = getCompressionTier(activePct);
    const totalLocalBytes = files.reduce((sum, f) => sum + f.size, 0);
    const inSize = jobResponse.inputFileSize || totalLocalBytes;
    const outSize = jobResponse.outputFileSize || 0;
    setCompressionRuns((prev) => {
      if (prev.some((r) => r.jobId === jobResponse.jobId)) return prev;
      return [
        ...prev,
        {
          jobId: jobResponse.jobId,
          level: tier,
          compressionPercent: activePct,
          inputSize: inSize,
          outputSize: outSize,
          outputFileName: jobResponse.outputFileName,
        },
      ];
    });
  }, [jobResponse?.status, jobResponse?.jobId, tool.id]);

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
    setCompressionRuns([]);
    setError(null);
  };

  const removeFile = (idx: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== idx));
    setCompressionRuns([]);
  };

  const moveFile = (idx: number, delta: -1 | 1) => {
    setFiles((prev) => {
      const target = idx + delta;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(target, 0, moved);
      return copy;
    });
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
        return { password, ownerPassword, encryptionBits };
      case 'unlock':
        return { password };
      case 'pdf-to-images':
        return { format: imageFormat, dpi };
      case 'ocr':
        return { language: ocrLanguage, dpi: ocrDpi };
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
      case 'compress':
        return {
          level: getCompressionTier(compressionPercent),
          compressionPercent,
        };
      case 'compress-image':
        return { quality: computedImageQuality };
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
    if (files.length === 0 && !(tool.id === 'html-to-pdf' && htmlContent.trim().length > 0)) return;

    if ((tool.id === 'protect' || tool.id === 'unlock') && !password.trim()) {
      setError(
        tool.id === 'protect'
          ? 'Please enter a password to encrypt this PDF.'
          : 'Please enter the current password to unlock this PDF.'
      );
      return;
    }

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
      let submitFiles = files;
      if (tool.id === 'html-to-pdf' && htmlContent.trim().length > 0) {
        submitFiles = [
          new File([htmlContent], files[0]?.name || 'document.html', { type: 'text/html' }),
        ];
      }
      const res = await api.submitPdfToolJob(tool.endpoint, submitFiles, params, (progress) => {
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
    setCompressionRuns([]);
    setPassword('');
    setOwnerPassword('');
    setShowPassword(false);
  };

  const handleDownload = async () => {
    if (jobResponse) {
      try {
        await api.downloadPdfJobOutput(jobResponse.jobId, jobResponse.outputFileName || undefined);
      } catch (err: any) {
        setError(err?.response?.data?.message || err?.message || 'Failed to download output file.');
      }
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
      onChange={(e) => {
        handleFiles(e.target.files);
        e.currentTarget.value = '';
      }}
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

            {isAdminUser() && (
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
            )}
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
                      Select{' '}
                      {tool.id === 'word-to-pdf'
                        ? 'WORD'
                        : tool.id === 'images-to-pdf' || tool.id === 'compress-image' || tool.id === 'image-to-text'
                          ? 'IMAGE'
                          : tool.id === 'html-to-pdf'
                            ? 'HTML'
                            : 'PDF'}{' '}
                      {tool.multiple ? 'Files' : 'File'}
                    </span>
                  </button>
                  {tool.id === 'html-to-pdf' && (
                    <div className="mt-2">
                      <button
                        type="button"
                        className="btn btn-sm btn-link text-decoration-none fw-semibold text-primary"
                        onClick={(e) => {
                          e.stopPropagation();
                          const sampleHtml =
                            '<!DOCTYPE html>\n<html>\n<head><title>Kuwy Document</title></head>\n<body>\n  <h1>Sample HTML Report</h1>\n  <p>Edit this HTML snippet in the right sidebar before generating your PDF.</p>\n</body>\n</html>';
                          setHtmlContent(sampleHtml);
                          setFiles([new File([sampleHtml], 'custom_snippet.html', { type: 'text/html' })]);
                        }}
                      >
                        <i className="bi bi-code-slash me-1"></i>Or write / paste HTML directly
                      </button>
                    </div>
                  )}
                </div>

                {/* Drag Hint */}
                <p className="text-muted small mb-3 fw-medium">
                  <span className="d-none d-sm-inline">
                    or drag &amp; drop your{' '}
                    {tool.id === 'word-to-pdf'
                      ? 'Word'
                      : tool.id === 'images-to-pdf' || tool.id === 'compress-image' || tool.id === 'image-to-text'
                        ? 'image'
                        : tool.id === 'html-to-pdf'
                          ? 'HTML'
                          : 'PDF'}{' '}
                    {tool.multiple ? 'files' : 'file'} anywhere inside this card
                  </span>
                  <span className="d-sm-none">
                    Tap button above to select {tool.multiple ? 'files' : 'a file'} from your device
                  </span>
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
                          className={`btn btn-sm fw-semibold ${ocrLanguage === l.id ? 'btn-primary' : 'btn-outline-secondary bg-white'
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
                          className={`btn btn-sm fw-semibold ${degrees === deg ? 'btn-primary' : 'btn-outline-secondary bg-white'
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
                  {tool.multiple ? (
                    <span className="workspace-specs-pill">
                      <i className="bi bi-collection text-info"></i>
                      Multi-File Batch Supported
                    </span>
                  ) : (
                    <span className="workspace-specs-pill">
                      <i className="bi bi-file-earmark text-primary"></i>
                      1 File at a Time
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
            {/* Top-Right File Action: "Add file" ONLY for multi-file tools (e.g. Merge PDF); "Change file" for single-file tools */}
            <div className="kuwy-fab-add">
              {tool.multiple ? (
                <>
                  <span className="kuwy-fab-label d-none d-sm-inline">Add file</span>
                  <button
                    type="button"
                    className="kuwy-fab-btn"
                    title="Add more files"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <i className="bi bi-plus-lg"></i>
                    <span className="kuwy-fab-count-badge">{files.length}</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="btn btn-sm bg-white border shadow-sm rounded-pill px-3 py-2 d-inline-flex align-items-center gap-2 fw-bold text-slate-700"
                  title="Change file (1 file at a time)"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <i className="bi bi-arrow-left-right text-danger"></i>
                  <span>Change file</span>
                </button>
              )}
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
                      {(tool.id === 'rotate' || tool.id === 'organize-pdf') ? (
                        <button
                          type="button"
                          className="btn btn-sm btn-link text-muted p-0"
                          title="Rotate Preview"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDegrees((d) => (d + 90) % 360);
                          }}
                        >
                          <i className="bi bi-arrow-repeat fs-6"></i>
                        </button>
                      ) : (
                        <span className="badge bg-light text-secondary border" style={{ fontSize: '0.68rem' }}>
                          {formatFileSize(file.size)}
                        </span>
                      )}
                      <button
                        type="button"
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

                    {tool.multiple && files.length > 1 && (
                      <div className="d-flex justify-content-center gap-1 mt-1">
                        <button
                          type="button"
                          className="btn btn-sm btn-light border py-0 px-1.5"
                          title="Move earlier"
                          disabled={idx === 0}
                          onClick={(e) => {
                            e.stopPropagation();
                            moveFile(idx, -1);
                          }}
                        >
                          <i className="bi bi-arrow-left" style={{ fontSize: '0.7rem' }}></i>
                        </button>
                        <span className="text-muted small fw-semibold px-1" style={{ fontSize: '0.7rem' }}>
                          #{idx + 1}
                        </span>
                        <button
                          type="button"
                          className="btn btn-sm btn-light border py-0 px-1.5"
                          title="Move later"
                          disabled={idx === files.length - 1}
                          onClick={(e) => {
                            e.stopPropagation();
                            moveFile(idx, 1);
                          }}
                        >
                          <i className="bi bi-arrow-right" style={{ fontSize: '0.7rem' }}></i>
                        </button>
                      </div>
                    )}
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
              {(tool.id === 'merge' || tool.id === 'images-to-pdf') && (
                <div className="text-secondary small mb-4" style={{ lineHeight: '1.6' }}>
                  <div className="p-3 bg-light rounded-3 border">
                    <div className="fw-semibold text-dark mb-1">
                      <i className="bi bi-layers text-danger me-1"></i>
                      {tool.id === 'merge' ? 'PDF Merge Order' : 'Image Sequence to PDF'}
                    </div>
                    <div className="text-muted" style={{ fontSize: '0.75rem' }}>
                      {files.length}{' '}
                      {files.length === 1 ? 'file queued' : 'files queued'}. Use{' '}
                      <strong className="text-dark">Add file</strong> to append more or{' '}
                      <strong className="text-dark">← / →</strong> arrows on cards to reorder.
                    </div>
                  </div>
                </div>
              )}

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

              {tool.id === 'watermark' && (() => {
                const opacityPct = Math.round(watermarkOpacity * 100);
                const activeTier = getTierFromBounds(opacityPct, 30, 60);
                const opacityLevels: LevelPresetItem[] = [
                  {
                    id: 'LOW',
                    title: 'Subtle Watermark',
                    range: '10% – 30%',
                    presetValue: 20,
                    desc: 'Faint background stamp that keeps body text effortless to read.',
                    tag: 'Light',
                  },
                  {
                    id: 'MEDIUM',
                    title: 'Balanced Watermark',
                    range: '35% – 60%',
                    presetValue: 40,
                    desc: 'Clear translucent overlay ideal for confidential drafts.',
                    tag: 'Recommended',
                  },
                  {
                    id: 'HIGH',
                    title: 'Bold Watermark',
                    range: '65% – 90%',
                    presetValue: 75,
                    desc: 'High-contrast ownership stamp impossible to overlook.',
                    tag: 'Strong',
                  },
                ];
                return (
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
                    <LevelPresetRangeControl
                      levelLabel="Visibility Intensity:"
                      rangeLabel="Opacity Range:"
                      valueLabel={`${opacityPct}%`}
                      activeTier={activeTier}
                      levels={opacityLevels}
                      value={opacityPct}
                      min={10}
                      max={90}
                      step={5}
                      rangeId="pdf-watermark-opacity-range"
                      scaleLabels={['Subtle (10%)', 'Balanced (40%)', 'Bold (90%)']}
                      onChange={(val) => setWatermarkOpacity(Number((val / 100).toFixed(2)))}
                    />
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
                  </div>
                );
              })()}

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
                    <div className="input-group input-group-sm">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        className="form-control"
                        value={password}
                        placeholder="Enter secure password"
                        onChange={(e) => {
                          setPassword(e.target.value);
                          setError(null);
                        }}
                      />
                      <button
                        type="button"
                        className="btn btn-outline-secondary"
                        title={showPassword ? 'Hide password' : 'Show password'}
                        onClick={() => setShowPassword((v) => !v)}
                      >
                        <i className={`bi ${showPassword ? 'bi-eye-slash' : 'bi-eye'}`}></i>
                      </button>
                    </div>
                    {password && (
                      <div className="text-muted mt-1" style={{ fontSize: '0.72rem' }}>
                        Strength:{' '}
                        <strong className={password.length >= 8 ? 'text-success' : 'text-warning'}>
                          {password.length >= 10 ? 'Strong' : password.length >= 6 ? 'Medium' : 'Weak'}
                        </strong>
                      </div>
                    )}
                  </div>
                  <div>
                    <label className="form-label small fw-bold text-dark mb-1">Owner Password (optional):</label>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      className="form-control form-control-sm"
                      value={ownerPassword}
                      placeholder="Optional"
                      onChange={(e) => setOwnerPassword(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="form-label small fw-bold text-dark mb-2">Encryption Level:</label>
                    <div className="d-flex flex-column gap-2">
                      {[
                        {
                          bits: 128,
                          title: 'Standard Security (128-bit AES)',
                          desc: 'Universal compatibility with all PDF viewers.',
                        },
                        {
                          bits: 256,
                          title: 'Maximum Security (256-bit AES)',
                          desc: 'Enterprise-grade SHA-256 + AES encryption.',
                        },
                      ].map((lvl) => {
                        const active = encryptionBits === lvl.bits;
                        return (
                          <button
                            key={lvl.bits}
                            type="button"
                            onClick={() => setEncryptionBits(lvl.bits)}
                            className={`text-start p-2.5 rounded-3 border ${active ? 'bg-danger-subtle border-danger shadow-sm' : 'bg-white border-secondary-subtle'
                              }`}
                          >
                            <div className={`fw-bold small ${active ? 'text-danger' : 'text-dark'}`}>
                              {lvl.title}
                            </div>
                            <div className="text-muted" style={{ fontSize: '0.72rem' }}>
                              {lvl.desc}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {tool.id === 'unlock' && (
                <div className="d-flex flex-column gap-3 mb-4">
                  <div>
                    <label className="form-label small fw-bold text-dark mb-1">PDF Password:</label>
                    <div className="input-group input-group-sm">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        className="form-control"
                        value={password}
                        placeholder="Enter password to unlock PDF"
                        onChange={(e) => {
                          setPassword(e.target.value);
                          setError(null);
                        }}
                      />
                      <button
                        type="button"
                        className="btn btn-outline-secondary"
                        title={showPassword ? 'Hide password' : 'Show password'}
                        onClick={() => setShowPassword((v) => !v)}
                      >
                        <i className={`bi ${showPassword ? 'bi-eye-slash' : 'bi-eye'}`}></i>
                      </button>
                    </div>
                    <div className="text-muted mt-1" style={{ fontSize: '0.73rem' }}>
                      Requires the current open/user or owner password to remove restrictions permanently.
                    </div>
                  </div>
                </div>
              )}

              {tool.id === 'pdf-to-images' && (() => {
                const activeTier = getTierFromBounds(dpi, 120, 220);
                const dpiLevels: LevelPresetItem[] = [
                  {
                    id: 'LOW',
                    title: 'Low Resolution',
                    range: '72 – 120 DPI',
                    presetValue: 96,
                    desc: 'Lightweight web thumbnails & fast previews.',
                    tag: 'Web Fast',
                  },
                  {
                    id: 'MEDIUM',
                    title: 'Medium Resolution',
                    range: '121 – 220 DPI',
                    presetValue: 150,
                    desc: 'Balanced crisp rendering for screen & docs.',
                    tag: 'Standard',
                  },
                  {
                    id: 'HIGH',
                    title: 'High Resolution',
                    range: '221 – 300 DPI',
                    presetValue: 300,
                    desc: 'Print-grade sharp images for zooms & archives.',
                    tag: 'Print HD',
                  },
                ];
                return (
                  <div className="d-flex flex-column gap-3 mb-4">
                    <div>
                      <label className="form-label small fw-bold text-dark mb-1">Output Format:</label>
                      <select
                        className="form-select form-select-sm"
                        value={imageFormat}
                        onChange={(e) => setImageFormat(e.target.value)}
                      >
                        <option value="jpg">JPG (Compact)</option>
                        <option value="png">PNG (Lossless)</option>
                      </select>
                    </div>
                    <LevelPresetRangeControl
                      levelLabel="Quality & Resolution Level:"
                      rangeLabel="Output DPI Range:"
                      valueLabel={`${dpi} DPI`}
                      activeTier={activeTier}
                      levels={dpiLevels}
                      value={dpi}
                      min={72}
                      max={300}
                      step={12}
                      rangeId="pdf-to-images-dpi-range"
                      scaleLabels={['Web (72 DPI)', 'Standard (150)', 'Print (300 DPI)']}
                      onChange={setDpi}
                    />
                  </div>
                );
              })()}

              {tool.id === 'ocr' && (() => {
                const activeTier = getTierFromBounds(ocrDpi, 160, 240);
                const ocrLevels: LevelPresetItem[] = [
                  {
                    id: 'LOW',
                    title: 'Fast Scan',
                    range: '100 – 160 DPI',
                    presetValue: 150,
                    desc: 'Quick extraction on clean high-contrast PDFs.',
                    tag: 'Fast',
                  },
                  {
                    id: 'MEDIUM',
                    title: 'Balanced Scan',
                    range: '161 – 240 DPI',
                    presetValue: 200,
                    desc: 'Recommended speed and accuracy for daily docs.',
                    tag: 'Recommended',
                  },
                  {
                    id: 'HIGH',
                    title: 'High Accuracy',
                    range: '241 – 350 DPI',
                    presetValue: 300,
                    desc: 'Maximum detail for dense tables & small scans.',
                    tag: 'Detailed',
                  },
                ];
                return (
                  <div className="d-flex flex-column gap-3 mb-4">
                    <div>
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
                    <LevelPresetRangeControl
                      levelLabel="OCR Accuracy Level:"
                      rangeLabel="Scan Render DPI:"
                      valueLabel={`${ocrDpi} DPI`}
                      activeTier={activeTier}
                      levels={ocrLevels}
                      value={ocrDpi}
                      min={100}
                      max={350}
                      step={25}
                      rangeId="pdf-ocr-dpi-range"
                      scaleLabels={['Fast (100 DPI)', 'Balanced (200)', 'High (350 DPI)']}
                      onChange={setOcrDpi}
                    />
                  </div>
                );
              })()}

              {tool.id === 'compress' && (() => {
                const activeTier = getCompressionTier(compressionPercent);
                const originalBytes = files[0]?.size || 0;
                const estCompressedBytes = Math.round(originalBytes * (1 - (compressionPercent * 0.72) / 100));
                const levels: LevelPresetItem[] = [
                  {
                    id: 'LOW',
                    title: 'Low Compression',
                    range: '10% – 35%',
                    presetValue: 25,
                    desc: 'Minimal compression, maximum visual & print clarity.',
                    tag: 'Best Quality',
                  },
                  {
                    id: 'MEDIUM',
                    title: 'Medium Compression',
                    range: '40% – 65%',
                    presetValue: 55,
                    desc: 'Balanced size reduction with crisp readability.',
                    tag: 'Recommended',
                  },
                  {
                    id: 'HIGH',
                    title: 'High Compression',
                    range: '70% – 90%',
                    presetValue: 80,
                    desc: 'Maximum compression for smallest shareable PDF.',
                    tag: 'Smallest File',
                  },
                ];

                return (
                  <div className="d-flex flex-column gap-3 mb-4">
                    <LevelPresetRangeControl
                      levelLabel="Compression Level:"
                      rangeLabel="Compression Range:"
                      valueLabel={`${compressionPercent}%`}
                      activeTier={activeTier}
                      levels={levels}
                      value={compressionPercent}
                      min={10}
                      max={90}
                      step={5}
                      rangeId="pdf-compress-range"
                      scaleLabels={['Low (10–35%)', 'Medium (40–65%)', 'High (70–90%)']}
                      onChange={setCompressionPercent}
                    />

                    {/* Original vs Estimated Target Comparison */}
                    <div className="p-3 bg-white rounded-3 border small">
                      <div className="fw-bold text-dark mb-2 d-flex align-items-center gap-1.5">
                        <i className="bi bi-bar-chart-line text-success"></i>
                        <span>Size Comparison Preview (1 File)</span>
                      </div>
                      <div className="d-flex justify-content-between text-muted mb-1">
                        <span>Original File:</span>
                        <strong className="text-dark">{formatFileSize(originalBytes)}</strong>
                      </div>
                      <div className="d-flex justify-content-between text-muted">
                        <span>Estimated Output:</span>
                        <strong className="text-success">~{formatFileSize(estCompressedBytes)}</strong>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {tool.id === 'compress-image' && (() => {
                const activeTier = getCompressionTier(imageCompressPercent);
                const totalBytes = files.reduce((sum, f) => sum + f.size, 0);
                const estBytes = Math.round(totalBytes * (1 - (imageCompressPercent * 0.68) / 100));
                const levels: LevelPresetItem[] = [
                  {
                    id: 'LOW',
                    title: 'Low Compression',
                    range: '10% – 35%',
                    presetValue: 25,
                    desc: 'Preserves sharp photo textures (75% JPEG fidelity).',
                    tag: 'Best Quality',
                  },
                  {
                    id: 'MEDIUM',
                    title: 'Medium Compression',
                    range: '40% – 65%',
                    presetValue: 55,
                    desc: 'Optimal web size & crisp clarity (51% JPEG fidelity).',
                    tag: 'Recommended',
                  },
                  {
                    id: 'HIGH',
                    title: 'High Compression',
                    range: '70% – 90%',
                    presetValue: 80,
                    desc: 'Smallest upload size (31% JPEG fidelity).',
                    tag: 'Smallest File',
                  },
                ];

                return (
                  <div className="d-flex flex-column gap-3 mb-4">
                    <LevelPresetRangeControl
                      levelLabel="Compression Level:"
                      rangeLabel="Compression Range:"
                      valueLabel={`${imageCompressPercent}% (${Math.round(computedImageQuality * 100)}% Q)`}
                      activeTier={activeTier}
                      levels={levels}
                      value={imageCompressPercent}
                      min={10}
                      max={90}
                      step={5}
                      rangeId="image-compress-range"
                      scaleLabels={['Low (10–35%)', 'Medium (40–65%)', 'High (70–90%)']}
                      onChange={setImageCompressPercent}
                    />
                    <div className="p-3 bg-white rounded-3 border small">
                      <div className="fw-bold text-dark mb-2 d-flex align-items-center gap-1.5">
                        <i className="bi bi-bar-chart-line text-success"></i>
                        <span>Size Preview ({files.length} {files.length === 1 ? 'Image' : 'Images'})</span>
                      </div>
                      <div className="d-flex justify-content-between text-muted mb-1">
                        <span>Original Input:</span>
                        <strong className="text-dark">{formatFileSize(totalBytes)}</strong>
                      </div>
                      <div className="d-flex justify-content-between text-muted">
                        <span>Estimated Output:</span>
                        <strong className="text-success">~{formatFileSize(estBytes)}</strong>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {(tool.id === 'crop-pdf' || tool.id === 'crop') && (() => {
                const avgMargin = Math.min(120, Math.max(0, Math.round((cropTop + cropBottom + cropLeft + cropRight) / 4)));
                const activeTier = getTierFromBounds(avgMargin, 24, 54);
                const applyUniformMargin = (pt: number) => {
                  setCropTop(pt);
                  setCropBottom(pt);
                  setCropLeft(pt);
                  setCropRight(pt);
                };
                const cropLevels: LevelPresetItem[] = [
                  {
                    id: 'LOW',
                    title: 'Light Trim',
                    range: '6 – 24 pt',
                    presetValue: 18,
                    desc: 'Gently cleans tight scanner edges (0.25 in).',
                    tag: 'Subtle',
                  },
                  {
                    id: 'MEDIUM',
                    title: 'Standard Trim',
                    range: '25 – 54 pt',
                    presetValue: 36,
                    desc: 'Balanced half-inch margin crop for documents.',
                    tag: 'Standard',
                  },
                  {
                    id: 'HIGH',
                    title: 'Tight Crop',
                    range: '55 – 120 pt',
                    presetValue: 72,
                    desc: 'Removes generous 1-inch headers, footers & borders.',
                    tag: 'Aggressive',
                  },
                ];

                return (
                  <div className="d-flex flex-column gap-3 mb-4">
                    <LevelPresetRangeControl
                      levelLabel="Margin Trim Level:"
                      rangeLabel="Uniform Margin:"
                      valueLabel={`${avgMargin} pt`}
                      activeTier={activeTier}
                      levels={cropLevels}
                      value={avgMargin}
                      min={0}
                      max={120}
                      step={6}
                      rangeId="crop-uniform-range"
                      scaleLabels={['Light (18pt)', 'Standard (36pt)', 'Tight (72+pt)']}
                      onChange={applyUniformMargin}
                    />
                    <div className="row g-2">
                      <div className="col-6">
                        <label className="form-label small fw-bold text-dark mb-1">Top (pt):</label>
                        <input
                          type="number"
                          className="form-control form-control-sm"
                          value={cropTop}
                          onChange={(e) => setCropTop(parseFloat(e.target.value) || 0)}
                        />
                      </div>
                      <div className="col-6">
                        <label className="form-label small fw-bold text-dark mb-1">Bottom (pt):</label>
                        <input
                          type="number"
                          className="form-control form-control-sm"
                          value={cropBottom}
                          onChange={(e) => setCropBottom(parseFloat(e.target.value) || 0)}
                        />
                      </div>
                      <div className="col-6">
                        <label className="form-label small fw-bold text-dark mb-1">Left (pt):</label>
                        <input
                          type="number"
                          className="form-control form-control-sm"
                          value={cropLeft}
                          onChange={(e) => setCropLeft(parseFloat(e.target.value) || 0)}
                        />
                      </div>
                      <div className="col-6">
                        <label className="form-label small fw-bold text-dark mb-1">Right (pt):</label>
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
                );
              })()}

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
                  <div>
                    <div className="d-flex align-items-center justify-content-between mb-1">
                      <label className="form-label small fw-bold text-dark mb-0">
                        Font Size: {customFontSize}pt
                      </label>
                      <div className="btn-group btn-group-sm">
                        {[
                          { label: 'S', size: 12 },
                          { label: 'M', size: 16 },
                          { label: 'L', size: 24 },
                        ].map((p) => (
                          <button
                            key={p.size}
                            type="button"
                            className={`btn btn-sm py-0 px-2 ${customFontSize === p.size ? 'btn-danger' : 'btn-outline-secondary'
                              }`}
                            onClick={() => setCustomFontSize(p.size)}
                          >
                            {p.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <input
                      type="range"
                      className="form-range"
                      min={10}
                      max={48}
                      step={2}
                      value={customFontSize}
                      onChange={(e) => setCustomFontSize(parseInt(e.target.value, 10))}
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
                    <div className="col-12">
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

            {/* Before vs. After Compression Comparison Card (Compress PDF & Compress Image) */}
            {(tool.id === 'compress' || tool.id === 'compress-image') && (() => {
              const totalLocalBytes = files.reduce((sum, f) => sum + f.size, 0);
              const originalBytes = jobResponse.inputFileSize || totalLocalBytes;
              const compressedBytes = jobResponse.outputFileSize || 0;
              const savedBytes = Math.max(0, originalBytes - compressedBytes);
              const savedPct = originalBytes > 0 ? ((savedBytes / originalBytes) * 100) : 0;
              const afterWidthPct = originalBytes > 0
                ? Math.max(6, Math.min(100, Math.round((compressedBytes / originalBytes) * 100)))
                : 100;
              const activePct = tool.id === 'compress' ? compressionPercent : imageCompressPercent;
              const activeTier = getCompressionTier(activePct);
              const isImageTool = tool.id === 'compress-image';

              return (
                <div className="card border shadow-sm rounded-4 p-4 mb-4 text-start bg-white">
                  <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
                    <div>
                      <h5 className="fw-bold text-dark mb-0 d-flex align-items-center gap-2">
                        <i className="bi bi-columns-gap text-danger"></i>
                        <span>Before vs. After Size Comparison</span>
                      </h5>
                      <div className="text-muted small">
                        Profile: <strong>{activeTier}</strong> ({activePct}% strength)
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-danger rounded-pill fw-semibold px-3"
                      onClick={() => {
                        setJobResponse(null);
                        setProcessing(false);
                        setError(null);
                      }}
                    >
                      <i className="bi bi-sliders me-1"></i>Compare Another Range
                    </button>
                  </div>

                  <div className="row g-3 mb-3">
                    <div className="col-sm-4">
                      <div className="p-3 rounded-3 bg-light border h-100">
                        <div className="text-muted text-uppercase fw-bold" style={{ fontSize: '0.68rem' }}>
                          {isImageTool ? 'Original Image(s)' : 'Original PDF'}
                        </div>
                        <div className="fs-5 fw-bolder text-dark mt-1">{formatFileSize(originalBytes)}</div>
                        <div className="text-muted text-truncate" style={{ fontSize: '0.72rem' }}>
                          {files.length > 1 ? `${files.length} image files` : (files[0]?.name || 'Input file')}
                        </div>
                      </div>
                    </div>
                    <div className="col-sm-4">
                      <div className="p-3 rounded-3 bg-success-subtle border border-success-subtle h-100">
                        <div className="text-success text-uppercase fw-bold" style={{ fontSize: '0.68rem' }}>
                          {isImageTool ? 'Compressed Output' : 'Compressed PDF'}
                        </div>
                        <div className="fs-5 fw-bolder text-success mt-1">{formatFileSize(compressedBytes)}</div>
                        <div className="text-success text-truncate" style={{ fontSize: '0.72rem' }}>
                          {jobResponse.outputFileName || (isImageTool ? 'compressed_output' : 'compressed_document.pdf')}
                        </div>
                      </div>
                    </div>
                    <div className="col-sm-4">
                      <div className="p-3 rounded-3 bg-primary-subtle border border-primary-subtle h-100">
                        <div className="text-primary text-uppercase fw-bold" style={{ fontSize: '0.68rem' }}>Space Saved</div>
                        <div className="fs-5 fw-bolder text-primary mt-1">
                          {savedBytes > 0 ? `${savedPct.toFixed(1)}%` : '0%'}
                        </div>
                        <div className="text-primary" style={{ fontSize: '0.72rem' }}>
                          {savedBytes > 0 ? `${formatFileSize(savedBytes)} smaller` : 'Already optimized'}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Visual Size Bars */}
                  <div className="space-y-2 mb-3">
                    <div className="mb-2">
                      <div className="d-flex justify-content-between small mb-1">
                        <span className="text-muted fw-semibold">Original (100%)</span>
                        <span className="fw-bold text-dark">{formatFileSize(originalBytes)}</span>
                      </div>
                      <div className="progress" style={{ height: '8px' }}>
                        <div className="progress-bar bg-secondary" style={{ width: '100%' }}></div>
                      </div>
                    </div>
                    <div>
                      <div className="d-flex justify-content-between small mb-1">
                        <span className="text-success fw-semibold">Compressed ({afterWidthPct}%)</span>
                        <span className="fw-bold text-success">{formatFileSize(compressedBytes)}</span>
                      </div>
                      <div className="progress" style={{ height: '8px' }}>
                        <div className="progress-bar bg-success" style={{ width: `${afterWidthPct}%` }}></div>
                      </div>
                    </div>
                  </div>

                  {/* Multi-Run Side-by-Side Comparison History */}
                  {compressionRuns.length > 0 && (
                    <div className="pt-3 border-top">
                      <div className="small fw-bold text-dark mb-2">
                        Tested Ranges Comparison ({compressionRuns.length} {compressionRuns.length === 1 ? 'run' : 'runs'}):
                      </div>
                      <div className="table-responsive">
                        <table className="table table-sm align-middle mb-0 small">
                          <thead className="table-light">
                            <tr>
                              <th>Level</th>
                              <th>Range</th>
                              <th>Original</th>
                              <th>Compressed</th>
                              <th>Saved</th>
                              <th className="text-end">Action</th>
                            </tr>
                          </thead>
                          <tbody>
                            {compressionRuns.map((run) => {
                              const diff = Math.max(0, run.inputSize - run.outputSize);
                              const pct = run.inputSize > 0 ? ((diff / run.inputSize) * 100).toFixed(1) : '0.0';
                              return (
                                <tr key={run.jobId} className={run.jobId === jobResponse.jobId ? 'table-success' : ''}>
                                  <td className="fw-bold">{run.level}</td>
                                  <td>{run.compressionPercent}%</td>
                                  <td>{formatFileSize(run.inputSize)}</td>
                                  <td className="fw-bold text-success">{formatFileSize(run.outputSize)}</td>
                                  <td>-{pct}%</td>
                                  <td className="text-end">
                                    <button
                                      type="button"
                                      className="btn btn-sm btn-link text-danger p-0 fw-semibold text-decoration-none"
                                      onClick={() =>
                                        api.downloadPdfJobOutput(
                                          run.jobId,
                                          run.outputFileName ||
                                          `compressed_${run.level.toLowerCase()}.${isImageTool ? 'jpg' : 'pdf'}`
                                        )
                                      }
                                    >
                                      Download
                                    </button>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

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
