import React, { useEffect, useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api, isAdminUser } from '../services/api';
import type { DocumentItem, DocumentType, OcrResult, AuditLog, ExtractedFields, TextBlock } from '../types';
import { DOCUMENT_TYPE_LABELS } from '../types';
import { StatusBadge } from '../components/StatusBadge';
import { ConfidenceBar } from '../components/ConfidenceBar';
import { formatDuration } from '../utils/duration';

const COMPACT_JSON_DOC_TYPES = new Set<DocumentType>([
  'AADHAR_CARD',
  'PAN_CARD',
  'PASSPORT',
  'RC_COPY',
  'VOTER_ID',
  'LICENCE_COPY',
]);

export const DocumentResultPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const docId = Number(id);

  const [document, setDocument] = useState<DocumentItem | null>(null);
  const [ocrResult, setOcrResult] = useState<OcrResult | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<'fields' | 'text' | 'pages' | 'json' | 'audit'>('fields');
  const [selectedPageNum, setSelectedPageNum] = useState(1);
  const [textSearch, setTextSearch] = useState('');
  const [copied, setCopied] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [isMasked, setIsMasked] = useState(false);
  const [blockFilter, setBlockFilter] = useState<'ALL' | 'HIGH' | 'MED' | 'LOW'>('ALL');
  const [compactJsonView, setCompactJsonView] = useState<boolean>(true);

  // Field Edit State
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState<ExtractedFields>({
    id: null,
    name: null,
    firstName: null,
    lastName: null,
    fatherName: null,
    dob: null,
    gender: null,
    address: null,
    issueDate: null,
    expiryDate: null,
    documentType: 'OTHERS',
    extraFields: {},
  });
  const [savingFields, setSavingFields] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  // Side-by-Side Original Document Preview Viewer State
  const [showSplitPreview, setShowSplitPreview] = useState(true);
  const [previewPage, setPreviewPage] = useState(1);
  const [previewZoom, setPreviewZoom] = useState(100);
  const [previewRotate, setPreviewRotate] = useState(0);
  const [previewBlobUrl, setPreviewBlobUrl] = useState<string | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [downloadingMasked, setDownloadingMasked] = useState(false);

  const loadData = async () => {
    if (isNaN(docId)) return;
    try {
      const doc = await api.getDocument(docId);
      setDocument(doc);
      setCompactJsonView(COMPACT_JSON_DOC_TYPES.has(doc.documentType));

      if (doc.status === 'COMPLETED') {
        const res = await api.getOcrResult(docId);
        setOcrResult(res);
        if (res.extractedFields) {
          setEditForm(res.extractedFields);
        }
      }

      if (isAdminUser()) {
        const logs = await api.getDocumentAuditLogs(docId);
        setAuditLogs(logs);
      }
      setError(null);
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Failed to fetch document');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [docId]);

  useEffect(() => {
    if (!docId || isNaN(docId)) return;
    let revokedUrl: string | null = null;
    let cancelled = false;
    setLoadingPreview(true);
    api
      .fetchDocumentPreviewPageBlobUrl(docId, previewPage)
      .then((url) => {
        if (cancelled) {
          window.URL.revokeObjectURL(url);
          return;
        }
        revokedUrl = url;
        setPreviewBlobUrl(url);
      })
      .catch(() => {
        if (!cancelled) setPreviewBlobUrl(null);
      })
      .finally(() => {
        if (!cancelled) setLoadingPreview(false);
      });

    return () => {
      cancelled = true;
      if (revokedUrl) {
        window.URL.revokeObjectURL(revokedUrl);
      }
    };
  }, [docId, previewPage, document?.status]);

  const handleDownloadMaskedAadhaar = async () => {
    if (!document) return;
    setDownloadingMasked(true);
    try {
      await api.downloadMaskedAadhaar(docId, document.originalFileName);
    } catch (err: any) {
      alert('Failed to download masked Aadhaar: ' + (err.response?.data?.message || err.message || 'Error'));
    } finally {
      setDownloadingMasked(false);
    }
  };

  useEffect(() => {
    // Poll continuously while document is in any non-terminal state
    if (!document || document.status === 'COMPLETED' || document.status === 'FAILED') return;
    const interval = setInterval(() => {
      loadData();
    }, 2000);
    return () => clearInterval(interval);
  }, [document?.status]);

  const handleRetry = async () => {
    setRetrying(true);
    try {
      await api.retryProcessing(docId);
      await loadData();
    } catch (err: any) {
      alert('Reprocessing failed: ' + (err.message || 'Unknown error'));
    } finally {
      setRetrying(false);
    }
  };

  const handleCopy = (text: string, fieldKey?: string) => {
    navigator.clipboard.writeText(text);
    if (fieldKey) {
      setCopiedField(fieldKey);
      setTimeout(() => setCopiedField(null), 1500);
    } else {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleSaveFields = async () => {
    setSavingFields(true);
    try {
      const updated = await api.updateExtractedFields(docId, editForm);
      setOcrResult(updated);
      setIsEditing(false);
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
      const logs = await api.getDocumentAuditLogs(docId);
      setAuditLogs(logs);
    } catch (err: any) {
      alert('Failed to save corrections: ' + (err.message || 'Unknown error'));
    } finally {
      setSavingFields(false);
    }
  };

  const getFileExtension = (filename: string): string => {
    const parts = (filename || '').split('.');
    return parts.length > 1 ? parts.pop()!.toUpperCase() : 'FILE';
  };

  const formatFileSize = (bytes: number): string => {
    if (!bytes) return '0 B';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const getMaskedId = (rawId: string | null, docType: string): string => {
    if (!rawId) return 'Not Detected';
    if (!isMasked) return rawId;
    const clean = rawId.trim();
    if (docType === 'AADHAR_CARD') {
      const digits = clean.replace(/\s+/g, '');
      if (digits.length === 12) {
        return `•••• •••• ${digits.slice(8)}`;
      }
    }
    if (docType === 'PAN_CARD' && clean.length === 10) {
      return `•••••${clean.slice(5, 9)}•`;
    }
    if (clean.length > 4) {
      const lastFour = clean.slice(-4);
      return `•••• •••• ${lastFour}`;
    }
    return clean;
  };

  const highlightedText = useMemo(() => {
    const raw = ocrResult?.fullText || '';
    if (!textSearch.trim()) return raw;
    const parts = raw.split(new RegExp(`(${textSearch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'));
    return parts.map((part, i) =>
      part.toLowerCase() === textSearch.toLowerCase() ? (
        <mark key={i} className="highlight-search">{part}</mark>
      ) : (
        part
      )
    );
  }, [ocrResult?.fullText, textSearch]);

  const searchMatchCount = useMemo(() => {
    if (!textSearch.trim() || !ocrResult?.fullText) return 0;
    const matches = ocrResult.fullText.match(new RegExp(textSearch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'));
    return matches ? matches.length : 0;
  }, [ocrResult?.fullText, textSearch]);

  const selectedPage = useMemo(() => {
    if (!ocrResult || !ocrResult.pages || ocrResult.pages.length === 0) return null;
    return ocrResult.pages.find((p) => p.pageNumber === selectedPageNum) || ocrResult.pages[0];
  }, [ocrResult, selectedPageNum]);

  const filteredBlocks = useMemo(() => {
    const blocks: TextBlock[] = selectedPage?.blocks || [];
    if (blockFilter === 'HIGH') return blocks.filter((b) => b.confidence >= 80);
    if (blockFilter === 'MED') return blocks.filter((b) => b.confidence >= 60 && b.confidence < 80);
    if (blockFilter === 'LOW') return blocks.filter((b) => b.confidence < 60);
    return blocks;
  }, [selectedPage, blockFilter]);

  const blockStats = useMemo(() => {
    const blocks: TextBlock[] = selectedPage?.blocks || [];
    const high = blocks.filter((b) => b.confidence >= 80).length;
    const med = blocks.filter((b) => b.confidence >= 60 && b.confidence < 80).length;
    const low = blocks.filter((b) => b.confidence < 60).length;
    return { total: blocks.length, high, med, low };
  }, [selectedPage]);

  const duration = useMemo(
    () => formatDuration(ocrResult?.processingTimeMs),
    [ocrResult?.processingTimeMs]
  );

  const compactOcrPayload = useMemo(() => {
    if (!ocrResult) return null;
    const f = ocrResult.extractedFields;
    const data: Record<string, unknown> = {};
    if (f) {
      const orderedKeys: Array<[keyof ExtractedFields, string | null | undefined]> = [
        ['id', f.id],
        ['name', f.name],
        ['firstName', f.firstName],
        ['lastName', f.lastName],
        ['fatherName', f.fatherName],
        ['dob', f.dob],
        ['gender', f.gender],
        ['address', f.address],
        ['issueDate', f.issueDate],
        ['expiryDate', f.expiryDate],
      ];
      orderedKeys.forEach(([k, val]) => {
        if (val !== null && val !== undefined && String(val).trim() !== '') {
          data[k] = val;
        }
      });
      if (f.extraFields) {
        Object.entries(f.extraFields).forEach(([k, val]) => {
          if (val !== null && val !== undefined && String(val).trim() !== '') {
            data[k] = val;
          }
        });
      }
    }
    return {
      documentId: ocrResult.documentId,
      documentType: ocrResult.documentType,
      fileName: ocrResult.fileName,
      status: ocrResult.status,
      createdAt: ocrResult.createdAt,
      confidence: ocrResult.averageConfidence,
      data,
    };
  }, [ocrResult]);

  const activeJsonPayload = compactJsonView && compactOcrPayload ? compactOcrPayload : ocrResult;

  const primaryId = editForm.id || ocrResult?.extractedFields?.id || null;
  const primaryName = editForm.name || ocrResult?.extractedFields?.name || null;

  if (loading) {
    return (
      <div className="container py-5 text-center">
        <div className="spinner-border spinner-border-sm text-primary me-2"></div>
        <span className="text-muted fw-semibold">Loading document...</span>
      </div>
    );
  }

  if (error || !document) {
    return (
      <div className="container py-4">
        <div className="card-enterprise p-4 text-center">
          <h5 className="fw-bold text-danger">Document Not Found</h5>
          <p className="text-muted small mb-3">{error}</p>
          <button
            className="btn btn-sm btn-outline-secondary"
            onClick={() => navigate(isAdminUser() ? '/documents' : '/ocr')}
          >
            {isAdminUser() ? 'Back to Repository' : 'Back to Document OCR'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="container-fluid px-lg-4 px-3 py-3">
      {/* Executive Page Header Toolbar */}
      <div className="page-header-bar">
        <div className="d-flex align-items-center gap-2 flex-wrap">
          <button
            className="btn btn-outline-secondary btn-toolbar-action bg-white shadow-xs"
            onClick={() => navigate(isAdminUser() ? '/documents' : '/ocr')}
          >
            <i className="bi bi-arrow-left"></i>
            <span>{isAdminUser() ? 'Repository' : 'Back to OCR'}</span>
          </button>
          <span className="badge bg-dark font-monospace">#{document.id}</span>
          <h5 className="fw-bold mb-0 text-slate-900 text-truncate" style={{ maxWidth: '340px' }}>
            {document.originalFileName}
          </h5>
          <span className="badge bg-primary-subtle text-primary border border-primary-subtle font-monospace">
            .{getFileExtension(document.originalFileName)}
          </span>
          <span className="badge border" style={{ background: '#eef2ff', color: '#4338ca', borderColor: '#c7d2fe' }}>
            {DOCUMENT_TYPE_LABELS[document.documentType] || document.documentType}
          </span>
          <StatusBadge status={document.status} />
          {ocrResult && (
            <span
              className="badge d-inline-flex align-items-center gap-1 border"
              style={{
                background: '#f5f3ff',
                color: '#6d28d9',
                borderColor: '#ddd6fe',
                fontSize: '0.78rem',
                padding: '5px 10px',
              }}
              title={duration.fullLabel}
            >
              <i className="bi bi-stopwatch"></i>
              <strong className="font-monospace">{duration.primary}</strong>
              <span className="opacity-75">({duration.minutesAndSeconds})</span>
            </span>
          )}
        </div>

        <div className="d-flex gap-2 flex-wrap">
          {document.status === 'COMPLETED' && (
            <>
              <button
                className={`btn btn-toolbar-action shadow-xs ${showSplitPreview ? 'btn-primary' : 'btn-outline-secondary bg-white'}`}
                onClick={() => {
                  setActiveTab('fields');
                  setShowSplitPreview(!showSplitPreview);
                }}
                title="Toggle Side-by-Side Document Preview & Field Editor"
              >
                <i className="bi bi-layout-split"></i>
                <span>{showSplitPreview ? 'Split View: ON' : 'Split View'}</span>
              </button>
              {document.documentType === 'AADHAR_CARD' && (
                <button
                  className="btn btn-outline-success btn-toolbar-action bg-white shadow-xs"
                  onClick={handleDownloadMaskedAadhaar}
                  disabled={downloadingMasked}
                  title="Download UIDAI-compliant Masked Aadhaar image (first 8 digits permanently blacked out)"
                >
                  <i className="bi bi-shield-shaded text-success"></i>
                  <span>{downloadingMasked ? 'Masking...' : 'Masked Aadhaar'}</span>
                </button>
              )}
              <button
                className="btn btn-outline-secondary btn-toolbar-action bg-white shadow-xs"
                onClick={() => api.downloadResult(docId, 'txt', document.originalFileName)}
                title="Download plain text extraction"
              >
                <i className="bi bi-filetype-txt text-primary"></i>
                <span>TXT</span>
              </button>
              <button
                className="btn btn-outline-secondary btn-toolbar-action bg-white shadow-xs"
                onClick={() => api.downloadResult(docId, 'json', document.originalFileName, compactJsonView)}
                title={compactJsonView ? 'Download compact JSON summary' : 'Download complete JSON extraction'}
              >
                <i className="bi bi-filetype-json text-primary"></i>
                <span>JSON</span>
              </button>
            </>
          )}
          <button
            className="btn btn-outline-warning btn-toolbar-action bg-white shadow-xs"
            onClick={handleRetry}
            disabled={retrying}
            title="Re-run OCR and validation algorithms"
          >
            <i className={`bi bi-arrow-clockwise ${retrying ? 'spin' : ''}`}></i>
            <span>{retrying ? 'Reprocessing...' : 'Reprocess'}</span>
          </button>
        </div>
      </div>

      {/* EXECUTIVE IDENTITY VERIFICATION HERO CARD (when COMPLETED) */}
      {document.status === 'COMPLETED' && (
        <div className="identity-hero-card">
          <div className="row align-items-center g-3">
            <div className="col-lg-7 col-md-12">
              <div className="d-flex align-items-center gap-2 mb-2 flex-wrap">
                <span className="badge bg-white text-dark fw-bold px-2 py-1">
                  <i className="bi bi-shield-check text-primary me-1"></i>
                  {DOCUMENT_TYPE_LABELS[document.documentType] || document.documentType}
                </span>

                {ocrResult?.requiresReview ? (
                  <span className="badge-review-needed">
                    <i className="bi bi-exclamation-circle-fill"></i>
                    Manual Review Recommended
                  </span>
                ) : (
                  <span className="badge-verified">
                    <i className="bi bi-patch-check-fill"></i>
                    Identity Verified
                  </span>
                )}

                <span
                  className="badge font-monospace"
                  style={{ background: 'rgba(255,255,255,0.12)', color: '#ffffff' }}
                >
                  <i className="bi bi-bullseye me-1 text-info"></i>
                  {ocrResult?.averageConfidence ? `${ocrResult.averageConfidence.toFixed(1)}% OCR Accuracy` : 'Processed'}
                </span>
              </div>

              {/* Primary Identity Display with Mask Toggle */}
              <div className="d-flex align-items-center gap-3 flex-wrap my-2">
                <div className="identity-hero-id">
                  {getMaskedId(primaryId, document.documentType)}
                </div>

                {primaryId && (
                  <div className="d-flex align-items-center gap-1">
                    <button
                      className="btn btn-sm btn-outline-light d-inline-flex align-items-center gap-1 px-2 py-1"
                      style={{ background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.2)' }}
                      onClick={() => setIsMasked(!isMasked)}
                      title={isMasked ? 'Reveal full number' : 'Mask sensitive number'}
                    >
                      <i className={`bi bi-${isMasked ? 'eye-fill' : 'eye-slash-fill'}`}></i>
                      <span style={{ fontSize: '0.75rem' }}>{isMasked ? 'Unmask' : 'Mask'}</span>
                    </button>
                    <button
                      className="btn btn-sm btn-outline-light d-inline-flex align-items-center gap-1 px-2 py-1"
                      style={{ background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.2)' }}
                      onClick={() => handleCopy(primaryId, 'hero_id')}
                      title="Copy ID to clipboard"
                    >
                      <i className={`bi bi-${copiedField === 'hero_id' ? 'check-lg text-success' : 'clipboard'}`}></i>
                      <span style={{ fontSize: '0.75rem' }}>{copiedField === 'hero_id' ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Cardholder Full Name */}
              <div className="identity-hero-name mb-3">
                {primaryName ? (
                  <span className="d-flex align-items-center gap-2">
                    <i className="bi bi-person-fill text-info opacity-75"></i>
                    {primaryName}
                  </span>
                ) : (
                  <span className="text-warning small fst-italic">
                    <i className="bi bi-exclamation-triangle me-1"></i>
                    Name not automatically recognized
                  </span>
                )}
              </div>

              {/* Quick Identity Chips Row */}
              <div className="d-flex flex-wrap gap-2">
                {editForm.dob && (
                  <div className="identity-chip">
                    <i className="bi bi-calendar3 text-info"></i>
                    <span className="identity-chip-label">DOB:</span>
                    <span className="identity-chip-val font-monospace">{editForm.dob}</span>
                  </div>
                )}
                {editForm.gender && (
                  <div className="identity-chip">
                    <i className="bi bi-gender-ambiguous text-info"></i>
                    <span className="identity-chip-label">Gender:</span>
                    <span className="identity-chip-val">{editForm.gender}</span>
                  </div>
                )}
                {editForm.fatherName && (
                  <div className="identity-chip">
                    <i className="bi bi-people text-info"></i>
                    <span className="identity-chip-label">Care Of:</span>
                    <span className="identity-chip-val">{editForm.fatherName}</span>
                  </div>
                )}
                {editForm.issueDate && (
                  <div className="identity-chip">
                    <i className="bi bi-clock-history text-info"></i>
                    <span className="identity-chip-label">Issued:</span>
                    <span className="identity-chip-val font-monospace">{editForm.issueDate}</span>
                  </div>
                )}
                {editForm.expiryDate && (
                  <div className="identity-chip">
                    <i className="bi bi-hourglass-split text-info"></i>
                    <span className="identity-chip-label">Valid Thru:</span>
                    <span className="identity-chip-val font-monospace">{editForm.expiryDate}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Quick Document Status & Action Sidebar */}
            <div className="col-lg-5 col-md-12 text-lg-end">
              <div className="p-3 rounded-3" style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)' }}>
                <div className="row g-2 text-start">
                  <div className="col-6">
                    <div className="text-muted small text-uppercase" style={{ fontSize: '0.68rem', color: '#94a3b8' }}>
                      Processing Duration
                    </div>
                    <div className="fw-bold font-monospace text-white" style={{ fontSize: '1.05rem' }}>
                      {duration.primary}
                    </div>
                    <div className="text-secondary small font-monospace" style={{ fontSize: '0.72rem', color: '#cbd5e1' }}>
                      {duration.minutesAndSeconds} ({duration.rawMs})
                    </div>
                  </div>
                  <div className="col-6">
                    <div className="text-muted small text-uppercase" style={{ fontSize: '0.68rem', color: '#94a3b8' }}>
                      OCR Confidence
                    </div>
                    <div className="fw-bold text-white" style={{ fontSize: '1.05rem' }}>
                      {ocrResult ? `${ocrResult.averageConfidence.toFixed(1)}%` : '-'}
                    </div>
                    {ocrResult && (
                      <div className="mt-1" style={{ maxWidth: '140px' }}>
                        <ConfidenceBar confidence={ocrResult.averageConfidence} />
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-3 pt-2 border-top border-white-subtle d-flex justify-content-end gap-2 flex-wrap">
                  <button
                    className="btn btn-sm btn-primary fw-semibold px-3 d-inline-flex align-items-center gap-1 shadow-xs"
                    onClick={() => {
                      setActiveTab('fields');
                      setIsEditing(true);
                    }}
                  >
                    <i className="bi bi-pencil-square"></i>
                    <span>Edit Fields</span>
                  </button>
                  <button
                    className="btn btn-sm btn-outline-light fw-semibold px-3 d-inline-flex align-items-center gap-1"
                    onClick={() => handleCopy(JSON.stringify(activeJsonPayload || {}, null, 2), 'hero_json')}
                  >
                    <i className={`bi bi-${copiedField === 'hero_json' ? 'check-lg text-success' : 'braces'}`}></i>
                    <span>{copiedField === 'hero_json' ? 'Copied' : 'Copy JSON'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Validation Warnings Callout */}
      {ocrResult?.warnings && ocrResult.warnings.length > 0 && (
        <div className="alert alert-warning border-0 shadow-xs p-3 mb-4 rounded-3 d-flex align-items-start gap-3">
          <i className="bi bi-exclamation-triangle-fill fs-5 text-warning flex-shrink-0 mt-1"></i>
          <div className="flex-grow-1">
            <div className="fw-bold text-slate-900 mb-1">OCR Review & Quality Advisory</div>
            <ul className="mb-0 ps-3 small text-slate-700">
              {ocrResult.warnings.map((w, idx) => (
                <li key={idx}>{w}</li>
              ))}
            </ul>
          </div>
          <button
            className="btn btn-sm btn-outline-dark bg-white"
            onClick={() => {
              setActiveTab('fields');
              setIsEditing(true);
            }}
          >
            Review Fields
          </button>
        </div>
      )}

      {/* 6-Column Metadata & Telemetry Strip */}
      <div className="row g-3 mb-3">
        <div className="col-xl-2 col-md-4 col-6">
          <div className="kpi-card accent-blue">
            <div className="kpi-header">
              <span className="kpi-label">Format & MIME</span>
              <span className="kpi-icon" style={{ background: '#eff6ff', color: '#2563eb' }}>
                <i className="bi bi-file-earmark-code"></i>
              </span>
            </div>
            <div className="kpi-body">
              <span className="fw-bold text-slate-900">.{getFileExtension(document.originalFileName)}</span>
              <span className="kpi-subtext font-monospace">{document.fileType}</span>
            </div>
          </div>
        </div>

        <div className="col-xl-2 col-md-4 col-6">
          <div className="kpi-card accent-slate">
            <div className="kpi-header">
              <span className="kpi-label">File Size</span>
              <span className="kpi-icon" style={{ background: '#f1f5f9', color: '#334155' }}>
                <i className="bi bi-hdd"></i>
              </span>
            </div>
            <div className="kpi-body">
              <span className="fw-bold font-monospace text-slate-900">{formatFileSize(document.fileSize)}</span>
              <span className="kpi-subtext font-monospace">{(document.fileSize || 0).toLocaleString()} B</span>
            </div>
          </div>
        </div>

        <div className="col-xl-2 col-md-4 col-6">
          <div className="kpi-card accent-emerald">
            <div className="kpi-header">
              <span className="kpi-label">OCR Confidence</span>
              <span className="kpi-icon" style={{ background: '#ecfdf5', color: '#059669' }}>
                <i className="bi bi-bullseye"></i>
              </span>
            </div>
            <div className="d-flex align-items-center gap-2">
              <span className="fw-bolder text-slate-900">
                {ocrResult ? `${ocrResult.averageConfidence.toFixed(1)}%` : '-'}
              </span>
              {ocrResult && (
                <div className="flex-grow-1">
                  <ConfidenceBar confidence={ocrResult.averageConfidence} />
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="col-xl-2 col-md-4 col-6">
          <div className="kpi-card accent-indigo">
            <div className="kpi-header">
              <span className="kpi-label">API Response Time</span>
              <span className="kpi-icon" style={{ background: '#eef2ff', color: '#4f46e5' }}>
                <i className="bi bi-stopwatch-fill"></i>
              </span>
            </div>
            <div className="kpi-body">
              <span
                className="fw-bolder font-monospace text-slate-900"
                style={{ fontSize: '1.2rem', letterSpacing: '-0.02em' }}
                title={duration.fullLabel}
              >
                {duration.primary}
              </span>
              <span className="kpi-subtext font-monospace text-indigo" title={duration.fullLabel}>
                {duration.minutesAndSeconds} • {duration.rawMs}
              </span>
            </div>
          </div>
        </div>

        <div className="col-xl-2 col-md-4 col-6">
          <div className="kpi-card accent-amber">
            <div className="kpi-header">
              <span className="kpi-label">Extraction Runs</span>
              <span className="kpi-icon" style={{ background: '#fffbeb', color: '#d97706' }}>
                <i className="bi bi-cpu"></i>
              </span>
            </div>
            <div className="kpi-body">
              <span className="fw-bold font-monospace text-primary">{document.extractionCount || 1}x</span>
              <span className="kpi-subtext">Executed</span>
            </div>
          </div>
        </div>

        <div className="col-xl-2 col-md-4 col-6">
          <div className="kpi-card accent-blue">
            <div className="kpi-header">
              <span className="kpi-label">Access Hits</span>
              <span className="kpi-icon" style={{ background: '#eff6ff', color: '#2563eb' }}>
                <i className="bi bi-activity"></i>
              </span>
            </div>
            <div className="kpi-body">
              <span className="fw-bold font-monospace text-primary">{document.apiAccessCount} API</span>
              <span className="kpi-subtext font-monospace text-success">{document.frontendAccessCount} Web</span>
            </div>
          </div>
        </div>
      </div>

      {/* Slim Toast when saved */}
      {savedSuccess && (
        <div className="alert alert-success py-2 px-3 mb-3 small d-flex align-items-center gap-2 rounded-3 shadow-xs">
          <i className="bi bi-check-circle-fill fs-6 text-success"></i>
          <span className="fw-semibold">Standardized identity fields successfully updated in database.</span>
        </div>
      )}

      {/* Live Processing / Polling Card when OCR is active */}
      {document.status !== 'COMPLETED' && document.status !== 'FAILED' && (
        <div
          className="card border-0 shadow-sm p-4 text-center mb-4"
          style={{ background: 'linear-gradient(135deg, #f8fafc 0%, #eef2ff 100%)', borderRadius: '12px' }}
        >
          <div className="spinner-border text-primary mb-3" style={{ width: '2.5rem', height: '2.5rem' }} role="status">
            <span className="visually-hidden">Processing...</span>
          </div>
          <h5 className="fw-bold text-slate-800 mb-1">OCR Processing in Progress</h5>
          <p className="text-muted small mb-3">
            Your file was uploaded successfully. High-precision OCR is running in the background. This page updates automatically when extraction completes.
          </p>
          <div className="d-flex justify-content-center align-items-center gap-2">
            <span className="badge bg-primary-subtle text-primary border border-primary-subtle font-monospace px-3 py-2">
              Status: {document.status} • Polling live every 2s
            </span>
          </div>
        </div>
      )}

      {/* Failure Notification with Retry when FAILED */}
      {document.status === 'FAILED' && (
        <div
          className="alert alert-danger border-0 shadow-sm p-4 mb-4"
          style={{ borderRadius: '12px' }}
        >
          <div className="d-flex align-items-center justify-content-between flex-wrap gap-3">
            <div>
              <div className="d-flex align-items-center gap-2 mb-1">
                <i className="bi bi-exclamation-triangle-fill fs-5 text-danger"></i>
                <h6 className="fw-bold text-danger mb-0">OCR Processing Failed</h6>
              </div>
              <p className="text-danger small mb-0 opacity-85">
                {document.errorMessage || 'An error occurred during OCR extraction. You can retry processing below.'}
              </p>
            </div>
            <button
              className="btn btn-danger btn-sm d-inline-flex align-items-center gap-2 px-3 fw-semibold shadow-sm"
              onClick={handleRetry}
              disabled={retrying}
            >
              <i className="bi bi-arrow-clockwise"></i>
              <span>{retrying ? 'Retrying...' : 'Retry OCR Extraction'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Segmented Tab Bar + Contextual Actions */}
      <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
        <div className="nav-pills-enterprise">
          <button className={`nav-link ${activeTab === 'fields' ? 'active' : ''}`} onClick={() => setActiveTab('fields')}>
            <i className="bi bi-card-checklist me-1"></i> Standardized Fields
          </button>
          <button className={`nav-link ${activeTab === 'text' ? 'active' : ''}`} onClick={() => setActiveTab('text')}>
            <i className="bi bi-file-earmark-text me-1"></i> Extracted Text
          </button>
          <button className={`nav-link ${activeTab === 'pages' ? 'active' : ''}`} onClick={() => setActiveTab('pages')}>
            <i className="bi bi-bounding-box me-1"></i> Word Blocks ({ocrResult?.totalPages || 0})
          </button>
          <button className={`nav-link ${activeTab === 'json' ? 'active' : ''}`} onClick={() => setActiveTab('json')}>
            <i className="bi bi-braces me-1"></i> JSON
          </button>
          {isAdminUser() && (
            <button className={`nav-link ${activeTab === 'audit' ? 'active' : ''}`} onClick={() => setActiveTab('audit')}>
              <i className="bi bi-activity me-1"></i> Audit Trail ({auditLogs.length})
            </button>
          )}
        </div>

        {activeTab === 'fields' && (
          <div className="d-flex gap-2">
            {isEditing ? (
              <>
                <button
                  className="btn btn-sm btn-outline-secondary bg-white"
                  onClick={() => {
                    setIsEditing(false);
                    if (ocrResult?.extractedFields) setEditForm(ocrResult.extractedFields);
                  }}
                  disabled={savingFields}
                >
                  Cancel
                </button>
                <button
                  className="btn btn-sm btn-success fw-semibold px-3"
                  onClick={handleSaveFields}
                  disabled={savingFields}
                >
                  {savingFields ? 'Saving...' : 'Save Changes'}
                </button>
              </>
            ) : (
              <button className="btn btn-sm btn-outline-primary bg-white fw-semibold" onClick={() => setIsEditing(true)}>
                <i className="bi bi-pencil me-1"></i> Edit Fields
              </button>
            )}
            <button
              className="btn btn-sm btn-outline-secondary bg-white"
              onClick={() => handleCopy(JSON.stringify(ocrResult?.extractedFields || {}, null, 2))}
            >
              <i className={`bi bi-${copied ? 'check-lg text-success' : 'clipboard'} me-1`}></i>
              {copied ? 'Copied' : 'Copy JSON'}
            </button>
          </div>
        )}
      </div>

      {/* TAB 1: Standardized Fields (with Synchronized Side-by-Side Document Preview) */}
      {activeTab === 'fields' && (
        <div className="row g-3 align-items-stretch">
          {showSplitPreview && (
            <div className="col-xl-5 col-lg-5 col-12">
              <div className="card-enterprise p-3 h-100 d-flex flex-column">
                <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 pb-2 mb-2 border-bottom">
                  <div className="d-flex align-items-center gap-2">
                    <i className="bi bi-eye-fill text-primary"></i>
                    <span className="fw-bold text-slate-900 small">Original Document Scan</span>
                    <span className="badge bg-light text-secondary border font-monospace" style={{ fontSize: '0.68rem' }}>
                      Page {previewPage}/{Math.max(1, ocrResult?.totalPages || 1)}
                    </span>
                  </div>

                  {/* Synchronized Zoom / Rotate / Page Toolbar */}
                  <div className="d-flex align-items-center gap-1 flex-wrap">
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-secondary py-0 px-2"
                      onClick={() => setPreviewZoom((z) => Math.max(50, z - 25))}
                      title="Zoom Out"
                    >
                      <i className="bi bi-zoom-out"></i>
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-secondary py-0 px-2 font-monospace"
                      style={{ fontSize: '0.72rem' }}
                      onClick={() => {
                        setPreviewZoom(100);
                        setPreviewRotate(0);
                      }}
                      title="Reset Zoom & Orientation"
                    >
                      {previewZoom}%
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-secondary py-0 px-2"
                      onClick={() => setPreviewZoom((z) => Math.min(225, z + 25))}
                      title="Zoom In"
                    >
                      <i className="bi bi-zoom-in"></i>
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-secondary py-0 px-2"
                      onClick={() => setPreviewRotate((r) => (r - 90 + 360) % 360)}
                      title="Rotate Counter-Clockwise 90°"
                    >
                      <i className="bi bi-arrow-counterclockwise"></i>
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-secondary py-0 px-2"
                      onClick={() => setPreviewRotate((r) => (r + 90) % 360)}
                      title="Rotate Clockwise 90°"
                    >
                      <i className="bi bi-arrow-clockwise"></i>
                    </button>
                    {(ocrResult?.totalPages || 1) > 1 && (
                      <>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-primary py-0 px-2"
                          disabled={previewPage <= 1}
                          onClick={() => {
                            const next = Math.max(1, previewPage - 1);
                            setPreviewPage(next);
                            setSelectedPageNum(next);
                          }}
                          title="Previous Page"
                        >
                          <i className="bi bi-chevron-left"></i>
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-primary py-0 px-2"
                          disabled={previewPage >= (ocrResult?.totalPages || 1)}
                          onClick={() => {
                            const next = Math.min(ocrResult?.totalPages || 1, previewPage + 1);
                            setPreviewPage(next);
                            setSelectedPageNum(next);
                          }}
                          title="Next Page"
                        >
                          <i className="bi bi-chevron-right"></i>
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div
                  className="flex-grow-1 d-flex align-items-center justify-content-center rounded-3 border overflow-auto p-3"
                  style={{
                    background: '#0f172a',
                    minHeight: '420px',
                    maxHeight: '640px',
                  }}
                >
                  {loadingPreview ? (
                    <div className="text-center text-light">
                      <div className="spinner-border spinner-border-sm text-info me-2"></div>
                      <span className="small">Rendering document page {previewPage}...</span>
                    </div>
                  ) : previewBlobUrl ? (
                    <img
                      src={previewBlobUrl}
                      alt={`Document preview page ${previewPage}`}
                      style={{
                        maxWidth: '100%',
                        transform: `scale(${previewZoom / 100}) rotate(${previewRotate}deg)`,
                        transformOrigin: 'center center',
                        transition: 'transform 0.2s ease',
                        borderRadius: '6px',
                        boxShadow: '0 8px 25px rgba(0,0,0,0.45)',
                      }}
                    />
                  ) : (
                    <div className="text-center text-secondary small">
                      <i className="bi bi-file-earmark-image fs-3 d-block mb-1"></i>
                      Preview image unavailable
                    </div>
                  )}
                </div>

                {document.documentType === 'AADHAR_CARD' && (
                  <div className="mt-2 pt-2 border-top d-flex align-items-center justify-content-between flex-wrap gap-2">
                    <span className="text-muted small" style={{ fontSize: '0.73rem' }}>
                      <i className="bi bi-shield-lock-fill text-success me-1"></i>
                      UIDAI Compliance: Redact first 8 digits before archiving
                    </span>
                    <button
                      type="button"
                      className="btn btn-sm btn-success py-1 px-2 d-inline-flex align-items-center gap-1"
                      style={{ fontSize: '0.74rem' }}
                      onClick={handleDownloadMaskedAadhaar}
                      disabled={downloadingMasked}
                    >
                      <i className="bi bi-download"></i>
                      <span>{downloadingMasked ? 'Generating...' : 'Download Masked Aadhaar'}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          <div className={showSplitPreview ? 'col-xl-7 col-lg-7 col-12' : 'col-12'}>
        <div className="card-enterprise p-4 h-100">
          {/* Identity & Personal Info Section */}
          <div className="result-category-header">
            <i className="bi bi-person-vcard text-primary"></i>
            <span>Identity & Personal Information</span>
          </div>

          <div className="row g-3 mb-4">
            {/* Primary Document ID */}
            <div className="col-lg-4 col-md-6">
              <div className={`field-card-v2 ${editForm.id ? 'has-value' : 'is-empty'}`}>
                <div className="field-card-v2-header">
                  <span className="field-card-v2-label">
                    <i className="bi bi-key-fill text-primary"></i> Document ID (id)
                  </span>
                  {editForm.id && !isEditing && (
                    <button
                      className="btn-copy-subtle"
                      onClick={() => handleCopy(String(editForm.id), 'id')}
                      title="Copy ID"
                    >
                      <i className={`bi bi-${copiedField === 'id' ? 'check-lg text-success' : 'clipboard'}`}></i>
                    </button>
                  )}
                </div>
                {isEditing ? (
                  <input
                    type="text"
                    className="form-control form-control-sm font-monospace"
                    value={editForm.id || ''}
                    placeholder="e.g. 1234 5678 9012"
                    onChange={(e) => setEditForm({ ...editForm, id: e.target.value })}
                  />
                ) : (
                  <div className={`field-card-v2-value mono ${!editForm.id ? 'empty' : ''}`}>
                    {editForm.id ? editForm.id : 'Not detected'}
                  </div>
                )}
              </div>
            </div>

            {/* Full Name */}
            <div className="col-lg-4 col-md-6">
              <div className={`field-card-v2 ${editForm.name ? 'has-value' : 'is-empty'}`}>
                <div className="field-card-v2-header">
                  <span className="field-card-v2-label">
                    <i className="bi bi-person-fill text-primary"></i> Full Name (name)
                  </span>
                  {editForm.name && !isEditing && (
                    <button
                      className="btn-copy-subtle"
                      onClick={() => handleCopy(String(editForm.name), 'name')}
                      title="Copy Name"
                    >
                      <i className={`bi bi-${copiedField === 'name' ? 'check-lg text-success' : 'clipboard'}`}></i>
                    </button>
                  )}
                </div>
                {isEditing ? (
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    value={editForm.name || ''}
                    placeholder="e.g. John Doe"
                    onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  />
                ) : (
                  <div className={`field-card-v2-value ${!editForm.name ? 'empty' : ''}`}>
                    {editForm.name ? editForm.name : 'Not detected'}
                  </div>
                )}
              </div>
            </div>

            {/* First Name */}
            <div className="col-lg-2 col-md-3 col-6">
              <div className={`field-card-v2 ${editForm.firstName ? 'has-value' : 'is-empty'}`}>
                <div className="field-card-v2-header">
                  <span className="field-card-v2-label">First Name</span>
                </div>
                {isEditing ? (
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    value={editForm.firstName || ''}
                    placeholder="First"
                    onChange={(e) => setEditForm({ ...editForm, firstName: e.target.value })}
                  />
                ) : (
                  <div className={`field-card-v2-value ${!editForm.firstName ? 'empty' : ''}`}>
                    {editForm.firstName ? editForm.firstName : '-'}
                  </div>
                )}
              </div>
            </div>

            {/* Last Name */}
            <div className="col-lg-2 col-md-3 col-6">
              <div className={`field-card-v2 ${editForm.lastName ? 'has-value' : 'is-empty'}`}>
                <div className="field-card-v2-header">
                  <span className="field-card-v2-label">Last Name</span>
                </div>
                {isEditing ? (
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    value={editForm.lastName || ''}
                    placeholder="Last"
                    onChange={(e) => setEditForm({ ...editForm, lastName: e.target.value })}
                  />
                ) : (
                  <div className={`field-card-v2-value ${!editForm.lastName ? 'empty' : ''}`}>
                    {editForm.lastName ? editForm.lastName : '-'}
                  </div>
                )}
              </div>
            </div>

            {/* Father / Care of */}
            <div className="col-lg-4 col-md-6">
              <div className={`field-card-v2 ${editForm.fatherName ? 'has-value' : 'is-empty'}`}>
                <div className="field-card-v2-header">
                  <span className="field-card-v2-label">
                    <i className="bi bi-people-fill text-primary"></i> Father / Care Of (fatherName)
                  </span>
                  {editForm.fatherName && !isEditing && (
                    <button
                      className="btn-copy-subtle"
                      onClick={() => handleCopy(String(editForm.fatherName), 'fatherName')}
                      title="Copy Father Name"
                    >
                      <i className={`bi bi-${copiedField === 'fatherName' ? 'check-lg text-success' : 'clipboard'}`}></i>
                    </button>
                  )}
                </div>
                {isEditing ? (
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    value={editForm.fatherName || ''}
                    placeholder="Father / Guardian"
                    onChange={(e) => setEditForm({ ...editForm, fatherName: e.target.value })}
                  />
                ) : (
                  <div className={`field-card-v2-value ${!editForm.fatherName ? 'empty' : ''}`}>
                    {editForm.fatherName ? editForm.fatherName : '-'}
                  </div>
                )}
              </div>
            </div>

            {/* DOB */}
            <div className="col-lg-4 col-md-6">
              <div className={`field-card-v2 ${editForm.dob ? 'has-value' : 'is-empty'}`}>
                <div className="field-card-v2-header">
                  <span className="field-card-v2-label">
                    <i className="bi bi-calendar-event text-primary"></i> Date of Birth (dob)
                  </span>
                  {editForm.dob && !isEditing && (
                    <button
                      className="btn-copy-subtle"
                      onClick={() => handleCopy(String(editForm.dob), 'dob')}
                      title="Copy DOB"
                    >
                      <i className={`bi bi-${copiedField === 'dob' ? 'check-lg text-success' : 'clipboard'}`}></i>
                    </button>
                  )}
                </div>
                {isEditing ? (
                  <input
                    type="text"
                    className="form-control form-control-sm font-monospace"
                    value={editForm.dob || ''}
                    placeholder="DD/MM/YYYY"
                    onChange={(e) => setEditForm({ ...editForm, dob: e.target.value })}
                  />
                ) : (
                  <div className={`field-card-v2-value mono ${!editForm.dob ? 'empty' : ''}`}>
                    {editForm.dob ? editForm.dob : '-'}
                  </div>
                )}
              </div>
            </div>

            {/* Gender */}
            <div className="col-lg-4 col-md-6">
              <div className={`field-card-v2 ${editForm.gender ? 'has-value' : 'is-empty'}`}>
                <div className="field-card-v2-header">
                  <span className="field-card-v2-label">
                    <i className="bi bi-gender-ambiguous text-primary"></i> Gender (gender)
                  </span>
                </div>
                {isEditing ? (
                  <select
                    className="form-select form-select-sm"
                    value={editForm.gender || ''}
                    onChange={(e) => setEditForm({ ...editForm, gender: e.target.value })}
                  >
                    <option value="">Select Gender</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                ) : (
                  <div className={`field-card-v2-value ${!editForm.gender ? 'empty' : ''}`}>
                    {editForm.gender ? editForm.gender : '-'}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Address & Validity Section */}
          <div className="result-category-header">
            <i className="bi bi-geo-alt text-primary"></i>
            <span>Address & Document Dates</span>
          </div>

          <div className="row g-3 mb-4">
            {/* Address */}
            <div className="col-lg-6 col-12">
              <div className={`field-card-v2 ${editForm.address ? 'has-value' : 'is-empty'}`}>
                <div className="field-card-v2-header">
                  <span className="field-card-v2-label">
                    <i className="bi bi-pin-map text-primary"></i> Complete Address (address)
                  </span>
                  {editForm.address && !isEditing && (
                    <button
                      className="btn-copy-subtle"
                      onClick={() => handleCopy(String(editForm.address), 'address')}
                      title="Copy Address"
                    >
                      <i className={`bi bi-${copiedField === 'address' ? 'check-lg text-success' : 'clipboard'}`}></i>
                    </button>
                  )}
                </div>
                {isEditing ? (
                  <textarea
                    rows={2}
                    className="form-control form-control-sm"
                    value={editForm.address || ''}
                    placeholder="Street, City, District, State, Pincode"
                    onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                  />
                ) : (
                  <div className={`field-card-v2-value ${!editForm.address ? 'empty' : ''}`}>
                    {editForm.address ? editForm.address : 'Address not detected (check card back)'}
                  </div>
                )}
              </div>
            </div>

            {/* Issue Date */}
            <div className="col-lg-3 col-md-6">
              <div className={`field-card-v2 ${editForm.issueDate ? 'has-value' : 'is-empty'}`}>
                <div className="field-card-v2-header">
                  <span className="field-card-v2-label">
                    <i className="bi bi-calendar-check text-primary"></i> Issue Date (issueDate)
                  </span>
                </div>
                {isEditing ? (
                  <input
                    type="text"
                    className="form-control form-control-sm font-monospace"
                    value={editForm.issueDate || ''}
                    placeholder="DD/MM/YYYY"
                    onChange={(e) => setEditForm({ ...editForm, issueDate: e.target.value })}
                  />
                ) : (
                  <div className={`field-card-v2-value mono ${!editForm.issueDate ? 'empty' : ''}`}>
                    {editForm.issueDate ? editForm.issueDate : '-'}
                  </div>
                )}
              </div>
            </div>

            {/* Expiry Date */}
            <div className="col-lg-3 col-md-6">
              <div className={`field-card-v2 ${editForm.expiryDate ? 'has-value' : 'is-empty'}`}>
                <div className="field-card-v2-header">
                  <span className="field-card-v2-label">
                    <i className="bi bi-calendar-x text-primary"></i> Expiry Date (expiryDate)
                  </span>
                </div>
                {isEditing ? (
                  <input
                    type="text"
                    className="form-control form-control-sm font-monospace"
                    value={editForm.expiryDate || ''}
                    placeholder="DD/MM/YYYY"
                    onChange={(e) => setEditForm({ ...editForm, expiryDate: e.target.value })}
                  />
                ) : (
                  <div className={`field-card-v2-value mono ${!editForm.expiryDate ? 'empty' : ''}`}>
                    {editForm.expiryDate ? editForm.expiryDate : '-'}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Extra Attributes (dynamic schema fields) */}
          {editForm.extraFields && Object.keys(editForm.extraFields).length > 0 && (
            <>
              <div className="result-category-header">
                <i className="bi bi-tags text-primary"></i>
                <span>Document Specific Attributes (extraFields)</span>
              </div>
              <div className="row g-2">
                {Object.entries(editForm.extraFields).map(([k, v]) => (
                  <div className="col-lg-3 col-md-4 col-sm-6" key={k}>
                    <div className="p-3 rounded-2 border bg-light h-100">
                      <div className="text-muted font-monospace text-uppercase" style={{ fontSize: '0.68rem', letterSpacing: '0.04em' }}>
                        {k}
                      </div>
                      <div className="fw-bold font-monospace text-slate-900 mt-1" style={{ fontSize: '0.92rem' }}>
                        {String(v)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
          </div>
        </div>
      )}

      {/* TAB 2: Extracted Text */}
      {activeTab === 'text' && (
        <div className="card-enterprise p-3">
          <div className="terminal-window">
            <div className="terminal-header">
              <div className="d-flex align-items-center gap-2">
                <div className="terminal-dots">
                  <span className="terminal-dot red"></span>
                  <span className="terminal-dot yellow"></span>
                  <span className="terminal-dot green"></span>
                </div>
                <span className="text-secondary small font-monospace ms-2">
                  ocr-output.txt • {ocrResult?.fullText.length || 0} characters • {(ocrResult?.fullText.split(/\s+/).filter(Boolean).length) || 0} words
                </span>
              </div>
              <div className="d-flex align-items-center gap-2">
                <div className="input-group input-group-sm" style={{ width: '240px' }}>
                  <input
                    type="text"
                    className="form-control form-control-sm bg-dark text-white border-secondary"
                    placeholder="Search in text..."
                    value={textSearch}
                    onChange={(e) => setTextSearch(e.target.value)}
                  />
                  {textSearch && (
                    <button
                      className="btn btn-outline-secondary text-white btn-sm"
                      onClick={() => setTextSearch('')}
                      title="Clear search"
                    >
                      <i className="bi bi-x"></i>
                    </button>
                  )}
                </div>
                {textSearch && (
                  <span className="badge bg-warning text-dark font-monospace">
                    {searchMatchCount} match{searchMatchCount === 1 ? '' : 'es'}
                  </span>
                )}
                <button
                  className="btn btn-sm btn-outline-light d-inline-flex align-items-center gap-1"
                  onClick={() => handleCopy(ocrResult?.fullText || '', 'fulltext')}
                >
                  <i className={`bi bi-${copiedField === 'fulltext' ? 'check-lg text-success' : 'clipboard'}`}></i>
                  <span>{copiedField === 'fulltext' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>
            <div className="terminal-body">
              {highlightedText || <span className="text-muted">No text recognized from this document.</span>}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Word Blocks */}
      {activeTab === 'pages' && (
        <div className="card-enterprise p-4">
          <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
            <div>
              <h6 className="fw-bold mb-1 text-slate-900">
                Page {selectedPage?.pageNumber || 1} Word Bounding Boxes
              </h6>
              <div className="text-muted small">
                Hover over blocks to inspect coordinates `[x, y, w, h]` and OCR confidence score.
              </div>
            </div>

            {/* Confidence Filter Pills */}
            <div className="d-flex align-items-center gap-2 flex-wrap">
              <div className="btn-group btn-group-sm">
                <button
                  className={`btn ${blockFilter === 'ALL' ? 'btn-primary' : 'btn-outline-secondary bg-white'}`}
                  onClick={() => setBlockFilter('ALL')}
                >
                  All ({blockStats.total})
                </button>
                <button
                  className={`btn ${blockFilter === 'HIGH' ? 'btn-success' : 'btn-outline-secondary bg-white'}`}
                  onClick={() => setBlockFilter('HIGH')}
                >
                  High ≥80% ({blockStats.high})
                </button>
                <button
                  className={`btn ${blockFilter === 'MED' ? 'btn-warning' : 'btn-outline-secondary bg-white'}`}
                  onClick={() => setBlockFilter('MED')}
                >
                  Med 60-79% ({blockStats.med})
                </button>
                <button
                  className={`btn ${blockFilter === 'LOW' ? 'btn-danger' : 'btn-outline-secondary bg-white'}`}
                  onClick={() => setBlockFilter('LOW')}
                >
                  Low &lt;60% ({blockStats.low})
                </button>
              </div>

              {ocrResult && ocrResult.totalPages > 1 && (
                <div className="btn-group btn-group-sm">
                  {ocrResult.pages.map((p) => (
                    <button
                      key={p.pageNumber}
                      className={`btn ${selectedPageNum === p.pageNumber ? 'btn-primary' : 'btn-outline-secondary bg-white'}`}
                      onClick={() => setSelectedPageNum(p.pageNumber)}
                    >
                      P{p.pageNumber}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {filteredBlocks.length > 0 ? (
            <div className="d-flex flex-wrap gap-2 p-3 rounded-3 border bg-light" style={{ minHeight: '140px' }}>
              {filteredBlocks.map((b, idx) => {
                let badgeClass = 'block-badge-high';
                if (b.confidence < 60) badgeClass = 'block-badge-low';
                else if (b.confidence < 80) badgeClass = 'block-badge-med';

                return (
                  <span
                    key={idx}
                    className={badgeClass}
                    title={`Bounding Box: x=${b.x}, y=${b.y}, w=${b.width}, h=${b.height} | Confidence: ${b.confidence.toFixed(1)}%`}
                  >
                    {b.text} <span className="opacity-75">({b.confidence.toFixed(0)}%)</span>
                  </span>
                );
              })}
            </div>
          ) : (
            <div className="p-4 text-center text-muted border rounded-3 bg-light">
              No blocks match the selected filter.
            </div>
          )}
        </div>
      )}

      {/* TAB 4: JSON Payload */}
      {activeTab === 'json' && (
        <div className="card-enterprise p-3">
          <div className="terminal-window">
            <div className="terminal-header">
              <div className="d-flex align-items-center gap-2 flex-wrap">
                <div className="terminal-dots">
                  <span className="terminal-dot red"></span>
                  <span className="terminal-dot yellow"></span>
                  <span className="terminal-dot green"></span>
                </div>
                <span className="text-secondary small font-monospace ms-2">
                  payload-response.json
                </span>
                <div className="btn-group btn-group-sm ms-2" role="group" aria-label="JSON payload view mode">
                  <button
                    type="button"
                    data-testid="json-mode-compact"
                    className={`btn btn-sm py-0 px-2 ${compactJsonView ? 'btn-primary' : 'btn-outline-secondary text-light'}`}
                    onClick={() => setCompactJsonView(true)}
                  >
                    Compact
                  </button>
                  <button
                    type="button"
                    data-testid="json-mode-full"
                    className={`btn btn-sm py-0 px-2 ${!compactJsonView ? 'btn-primary' : 'btn-outline-secondary text-light'}`}
                    onClick={() => setCompactJsonView(false)}
                  >
                    Full
                  </button>
                </div>
              </div>
              <button
                className="btn btn-sm btn-outline-light d-inline-flex align-items-center gap-1"
                onClick={() => handleCopy(JSON.stringify(activeJsonPayload, null, 2), 'raw_json')}
              >
                <i className={`bi bi-${copiedField === 'raw_json' ? 'check-lg text-success' : 'clipboard'}`}></i>
                <span>{copiedField === 'raw_json' ? 'Copied' : 'Copy JSON'}</span>
              </button>
            </div>
            <pre className="terminal-body mb-0" data-testid="json-payload-pre">
              {JSON.stringify(activeJsonPayload, null, 2)}
            </pre>
          </div>
        </div>
      )}

      {/* TAB 5: Audit Trail & Milestones (Admin Only) */}
      {isAdminUser() && activeTab === 'audit' && (
        <div className="card-enterprise p-4">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h6 className="fw-bold mb-0 text-slate-900">Document Processing Lifecycle & Audit History</h6>
            <span className="badge bg-light text-muted border font-monospace">{auditLogs.length} Events</span>
          </div>

          <div className="timeline-stream">
            {auditLogs.map((l) => (
              <div key={l.id} className={`timeline-item ${l.status === 'SUCCESS' ? 'success' : l.status === 'ERROR' ? 'error' : ''}`}>
                <div className="timeline-dot-icon">
                  <i className={`bi bi-${l.status === 'SUCCESS' ? 'check' : l.status === 'ERROR' ? 'x' : 'circle-fill'}`}></i>
                </div>
                <div className="timeline-content">
                  <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-1">
                    <div className="d-flex align-items-center gap-2">
                      <span className="badge bg-primary-subtle text-primary border border-primary-subtle font-monospace">
                        {l.action}
                      </span>
                      <span className={`badge ${l.source === 'FRONTEND' ? 'bg-success-subtle text-success' : 'bg-info-subtle text-info'}`}>
                        {l.source}
                      </span>
                    </div>
                    <div className="text-muted font-monospace small" style={{ fontSize: '0.74rem' }}>
                      {new Date(l.createdAt).toLocaleString()}
                    </div>
                  </div>
                  <div className="text-slate-800 small mb-1">{l.details}</div>
                  <div className="text-muted font-monospace" style={{ fontSize: '0.7rem' }}>
                    IP: {l.ipAddress || '127.0.0.1'} • Log ID: #{l.id}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
