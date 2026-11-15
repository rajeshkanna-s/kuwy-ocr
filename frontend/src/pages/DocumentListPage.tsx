import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import type { DocumentItem } from '../types';
import { DOCUMENT_TYPE_LABELS } from '../types';
import { StatusBadge } from '../components/StatusBadge';
import { formatDuration } from '../utils/duration';
import { formatCsvCell } from '../utils/security';

type SortField =
  | 'id'
  | 'originalFileName'
  | 'format'
  | 'fileType'
  | 'documentType'
  | 'fileSize'
  | 'language'
  | 'status'
  | 'duration'
  | 'extractionCount'
  | 'apiAccessCount'
  | 'frontendAccessCount'
  | 'totalHits'
  | 'createdAt';

const PAGE_SIZE_OPTIONS = [25, 50, 100, 500] as const;
const MAX_PAGES = 100;

export const DocumentListPage: React.FC = () => {
  const navigate = useNavigate();
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [formatFilter, setFormatFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [langFilter, setLangFilter] = useState('ALL');
  const [dateFilter, setDateFilter] = useState<'ALL' | 'TODAY' | 'YESTERDAY' | 'LAST_7_DAYS' | 'LAST_30_DAYS' | 'THIS_MONTH' | 'CUSTOM'>('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // DataTable Sort & Pagination
  const [sortField, setSortField] = useState<SortField>('id');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [pageSize, setPageSize] = useState<number>(25);
  const [currentPage, setCurrentPage] = useState<number>(1);

  const [autoRefresh, setAutoRefresh] = useState(true);
  const [showReports, setShowReports] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState<number | null>(null);

  const fetchDocuments = useCallback(async () => {
    try {
      const data = await api.listDocuments();
      setDocuments(data);
    } catch (err) {
      console.error('Failed to load documents', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => {
      fetchDocuments();
    }, 4000);
    return () => clearInterval(interval);
  }, [autoRefresh, fetchDocuments]);

  // Reset to page 1 when filters or pageSize change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, typeFilter, formatFilter, statusFilter, langFilter, dateFilter, startDate, endDate, pageSize, sortField, sortOrder]);

  const handleDelete = async (id: number, name: string) => {
    if (!window.confirm(`Delete document #${id} ("${name}")?`)) return;
    try {
      setActionLoadingId(id);
      await api.deleteDocument(id);
      setDocuments((prev) => prev.filter((d) => d.id !== id));
    } catch {
      alert('Failed to delete document');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleRetry = async (id: number) => {
    try {
      setActionLoadingId(id);
      await api.retryProcessing(id);
      await fetchDocuments();
    } catch {
      alert('Failed to trigger reprocessing');
    } finally {
      setActionLoadingId(null);
    }
  };

  const getFileExtension = (filename: string): string => {
    const parts = (filename || '').split('.');
    return parts.length > 1 ? parts.pop()!.toUpperCase() : 'UNKNOWN';
  };

  const formatFileSize = (bytes: number): string => {
    if (!bytes || bytes === 0) return '0 B';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const formatDate = (isoStr: string): string => {
    if (!isoStr) return '-';
    try {
      const d = new Date(isoStr);
      return (
        d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) +
        ' ' +
        d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      );
    } catch {
      return isoStr;
    }
  };

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortOrder(field === 'originalFileName' || field === 'format' || field === 'documentType' ? 'asc' : 'desc');
    }
  };

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <i className="bi bi-arrow-down-up text-muted opacity-50 ms-1" style={{ fontSize: '0.68rem' }}></i>;
    }
    return sortOrder === 'asc' ? (
      <i className="bi bi-sort-up text-primary ms-1" style={{ fontSize: '0.78rem' }}></i>
    ) : (
      <i className="bi bi-sort-down text-primary ms-1" style={{ fontSize: '0.78rem' }}></i>
    );
  };

  // Filtered and Sorted Documents
  const filteredDocs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const endOfToday = startOfToday + 86400000 - 1;
    const startOfYesterday = startOfToday - 86400000;
    const endOfYesterday = startOfToday - 1;
    const sevenDaysAgo = startOfToday - 6 * 86400000;
    const thirtyDaysAgo = startOfToday - 29 * 86400000;

    const list = documents.filter((doc) => {
      const ext = getFileExtension(doc.originalFileName);
      const matchesQuery =
        !q ||
        doc.originalFileName.toLowerCase().includes(q) ||
        String(doc.id).includes(q) ||
        (doc.fileType && doc.fileType.toLowerCase().includes(q)) ||
        ext.toLowerCase().includes(q) ||
        (DOCUMENT_TYPE_LABELS[doc.documentType] || doc.documentType).toLowerCase().includes(q);

      const matchesType = typeFilter === 'ALL' || doc.documentType === typeFilter;
      const matchesStatus = statusFilter === 'ALL' || doc.status === statusFilter;
      const matchesLang = langFilter === 'ALL' || (doc.language || 'eng').toLowerCase() === langFilter.toLowerCase();

      let matchesFormat = true;
      if (formatFilter !== 'ALL') {
        if (formatFilter === 'JPG') matchesFormat = ext === 'JPG' || ext === 'JPEG';
        else if (formatFilter === 'DOC') matchesFormat = ext === 'DOC' || ext === 'DOCX';
        else matchesFormat = ext === formatFilter;
      }

      // Date Matching
      let matchesDate = true;
      if (dateFilter !== 'ALL' || startDate || endDate) {
        if (!doc.createdAt) {
          matchesDate = false;
        } else {
          const docDate = new Date(doc.createdAt);
          const docTime = docDate.getTime();
          if (isNaN(docTime)) {
            matchesDate = false;
          } else if (dateFilter === 'TODAY') {
            matchesDate = docTime >= startOfToday && docTime <= endOfToday;
          } else if (dateFilter === 'YESTERDAY') {
            matchesDate = docTime >= startOfYesterday && docTime <= endOfYesterday;
          } else if (dateFilter === 'LAST_7_DAYS') {
            matchesDate = docTime >= sevenDaysAgo && docTime <= endOfToday;
          } else if (dateFilter === 'LAST_30_DAYS') {
            matchesDate = docTime >= thirtyDaysAgo && docTime <= endOfToday;
          } else if (dateFilter === 'THIS_MONTH') {
            matchesDate = docDate.getFullYear() === now.getFullYear() && docDate.getMonth() === now.getMonth();
          } else if (dateFilter === 'CUSTOM' || startDate || endDate) {
            if (startDate) {
              const start = new Date(startDate + 'T00:00:00').getTime();
              if (!isNaN(start) && docTime < start) matchesDate = false;
            }
            if (endDate && matchesDate) {
              const end = new Date(endDate + 'T23:59:59.999').getTime();
              if (!isNaN(end) && docTime > end) matchesDate = false;
            }
          }
        }
      }

      return matchesQuery && matchesType && matchesStatus && matchesLang && matchesFormat && matchesDate;
    });

    return [...list].sort((a, b) => {
      const dir = sortOrder === 'asc' ? 1 : -1;
      switch (sortField) {
        case 'id':
          return (a.id - b.id) * dir;
        case 'originalFileName':
          return (a.originalFileName || '').localeCompare(b.originalFileName || '') * dir;
        case 'format':
          return getFileExtension(a.originalFileName).localeCompare(getFileExtension(b.originalFileName)) * dir;
        case 'fileType':
          return (a.fileType || '').localeCompare(b.fileType || '') * dir;
        case 'documentType':
          return (a.documentType || '').localeCompare(b.documentType || '') * dir;
        case 'fileSize':
          return ((a.fileSize || 0) - (b.fileSize || 0)) * dir;
        case 'language':
          return (a.language || '').localeCompare(b.language || '') * dir;
        case 'status':
          return (a.status || '').localeCompare(b.status || '') * dir;
        case 'duration':
          return ((a.processingTimeMs || 0) - (b.processingTimeMs || 0)) * dir;
        case 'extractionCount':
          return ((a.extractionCount || 0) - (b.extractionCount || 0)) * dir;
        case 'apiAccessCount':
          return ((a.apiAccessCount || 0) - (b.apiAccessCount || 0)) * dir;
        case 'frontendAccessCount':
          return ((a.frontendAccessCount || 0) - (b.frontendAccessCount || 0)) * dir;
        case 'totalHits': {
          const hitsA = (a.apiAccessCount || 0) + (a.frontendAccessCount || 0);
          const hitsB = (b.apiAccessCount || 0) + (b.frontendAccessCount || 0);
          return (hitsA - hitsB) * dir;
        }
        case 'createdAt':
          return (new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime()) * dir;
        default:
          return b.id - a.id;
      }
    });
  }, [documents, searchQuery, typeFilter, formatFilter, statusFilter, langFilter, dateFilter, startDate, endDate, sortField, sortOrder]);

  // Pagination Calculations (Capped at MAX_PAGES = 100)
  const totalFiltered = filteredDocs.length;
  const totalPages = Math.max(1, Math.min(MAX_PAGES, Math.ceil(totalFiltered / pageSize)));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalFiltered);
  const paginatedDocs = useMemo(
    () => filteredDocs.slice(startIndex, endIndex),
    [filteredDocs, startIndex, endIndex]
  );

  // Page numbers window (shows up to 7 page buttons)
  const pageNumbers = useMemo(() => {
    const pages: number[] = [];
    const maxButtons = 7;
    let start = Math.max(1, safePage - Math.floor(maxButtons / 2));
    let end = Math.min(totalPages, start + maxButtons - 1);
    if (end - start + 1 < maxButtons) {
      start = Math.max(1, end - maxButtons + 1);
    }
    for (let i = start; i <= end; i++) {
      pages.push(i);
    }
    return pages;
  }, [safePage, totalPages]);

  // Analytics & Report Aggregations
  const stats = useMemo(() => {
    const total = documents.length;
    const completed = documents.filter((d) => d.status === 'COMPLETED').length;
    const failed = documents.filter((d) => d.status === 'FAILED').length;
    const active = documents.filter((d) => d.status === 'PROCESSING' || d.status === 'QUEUED').length;
    const totalBytes = documents.reduce((acc, d) => acc + (d.fileSize || 0), 0);
    const totalRuns = documents.reduce((acc, d) => acc + (d.extractionCount || 0), 0);
    const apiHits = documents.reduce((acc, d) => acc + (d.apiAccessCount || 0), 0);
    const webHits = documents.reduce((acc, d) => acc + (d.frontendAccessCount || 0), 0);

    const byFormat: Record<string, number> = {};
    const byDocType: Record<string, number> = {};

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const endOfToday = startOfToday + 86400000 - 1;
    const startOfYesterday = startOfToday - 86400000;
    const endOfYesterday = startOfToday - 1;
    const sevenDaysAgo = startOfToday - 6 * 86400000;

    const byDatePeriod = {
      today: 0,
      yesterday: 0,
      last7Days: 0,
      thisMonth: 0,
    };

    documents.forEach((d) => {
      const ext = getFileExtension(d.originalFileName);
      const normExt = ext === 'JPEG' ? 'JPG' : ext === 'DOCX' ? 'DOC' : ext;
      byFormat[normExt] = (byFormat[normExt] || 0) + 1;
      byDocType[d.documentType] = (byDocType[d.documentType] || 0) + 1;

      if (d.createdAt) {
        const docDate = new Date(d.createdAt);
        const docTime = docDate.getTime();
        if (!isNaN(docTime)) {
          if (docTime >= startOfToday && docTime <= endOfToday) {
            byDatePeriod.today++;
          }
          if (docTime >= startOfYesterday && docTime <= endOfYesterday) {
            byDatePeriod.yesterday++;
          }
          if (docTime >= sevenDaysAgo && docTime <= endOfToday) {
            byDatePeriod.last7Days++;
          }
          if (docDate.getFullYear() === now.getFullYear() && docDate.getMonth() === now.getMonth()) {
            byDatePeriod.thisMonth++;
          }
        }
      }
    });

    const completedWithTime = documents.filter((d) => d.status === 'COMPLETED' && d.processingTimeMs && d.processingTimeMs > 0);
    const avgDurationMs = completedWithTime.length > 0
      ? Math.round(completedWithTime.reduce((acc, d) => acc + (d.processingTimeMs || 0), 0) / completedWithTime.length)
      : 0;

    return {
      total,
      completed,
      failed,
      active,
      totalBytes,
      totalRuns,
      apiHits,
      webHits,
      totalHits: apiHits + webHits,
      byFormat,
      byDocType,
      byDatePeriod,
      avgDurationMs,
    };
  }, [documents]);

  const exportCsvReport = () => {
    const headers = [
      'ID',
      'File Name',
      'Format',
      'MIME Type',
      'Document Type',
      'File Size (Bytes)',
      'File Size (Formatted)',
      'Language',
      'Status',
      'Duration (Formatted)',
      'Duration (ms)',
      'Extraction Runs',
      'API Hits',
      'Web Hits',
      'Total Hits',
      'Created At',
      'Updated At',
    ];
    const rows = filteredDocs.map((d) => [
      formatCsvCell(d.id),
      formatCsvCell(d.originalFileName || ''),
      formatCsvCell(getFileExtension(d.originalFileName)),
      formatCsvCell(d.fileType),
      formatCsvCell(d.documentType),
      formatCsvCell(d.fileSize),
      formatCsvCell(formatFileSize(d.fileSize)),
      formatCsvCell(d.language),
      formatCsvCell(d.status),
      formatCsvCell(d.processingTimeMs ? formatDuration(d.processingTimeMs).fullLabel : ''),
      formatCsvCell(d.processingTimeMs || 0),
      formatCsvCell(d.extractionCount),
      formatCsvCell(d.apiAccessCount),
      formatCsvCell(d.frontendAccessCount),
      formatCsvCell((d.apiAccessCount || 0) + (d.frontendAccessCount || 0)),
      formatCsvCell(d.createdAt),
      formatCsvCell(d.updatedAt),
    ]);

    const csvContent = [headers.map((h) => formatCsvCell(h)).join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kuwy_ocr_documents_report_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const resetFilters = () => {
    setSearchQuery('');
    setTypeFilter('ALL');
    setFormatFilter('ALL');
    setStatusFilter('ALL');
    setLangFilter('ALL');
    setDateFilter('ALL');
    setStartDate('');
    setEndDate('');
    setSortField('id');
    setSortOrder('desc');
    setCurrentPage(1);
  };

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    typeFilter !== 'ALL' ||
    formatFilter !== 'ALL' ||
    statusFilter !== 'ALL' ||
    langFilter !== 'ALL' ||
    dateFilter !== 'ALL' ||
    startDate !== '' ||
    endDate !== '';

  const renderFormatBadge = (filename: string) => {
    const ext = getFileExtension(filename);
    const palette: Record<string, { bg: string; color: string; icon: string }> = {
      JPG: { bg: '#eff6ff', color: '#2563eb', icon: 'bi-filetype-jpg' },
      JPEG: { bg: '#eff6ff', color: '#2563eb', icon: 'bi-filetype-jpg' },
      PNG: { bg: '#ecfeff', color: '#0891b2', icon: 'bi-filetype-png' },
      PDF: { bg: '#fef2f2', color: '#dc2626', icon: 'bi-filetype-pdf' },
      TXT: { bg: '#f0fdf4', color: '#16a34a', icon: 'bi-filetype-txt' },
      DOC: { bg: '#eef2ff', color: '#4f46e5', icon: 'bi-filetype-doc' },
      DOCX: { bg: '#eef2ff', color: '#4f46e5', icon: 'bi-filetype-docx' },
    };
    const style = palette[ext] || { bg: '#f1f5f9', color: '#475569', icon: 'bi-file-earmark' };

    return (
      <span
        className="d-inline-flex align-items-center gap-1 font-monospace"
        style={{
          background: style.bg,
          color: style.color,
          border: `1px solid ${style.color}30`,
          padding: '2px 8px',
          borderRadius: '5px',
          fontSize: '0.73rem',
          fontWeight: 700,
        }}
      >
        <i className={`bi ${style.icon}`}></i>
        .{ext}
      </span>
    );
  };

  return (
    <div className="container-fluid px-lg-4 px-3 py-3 animate-fade-in">
      {/* Executive Page Header */}
      <div className="page-header-bar">
        <div className="page-title-group">
          <h4 className="page-title">Document Repository</h4>
          <span className="record-count-pill">
            {totalFiltered} / {documents.length} records
          </span>
        </div>

        <div className="d-flex align-items-center gap-2 flex-wrap">
          <button
            className="btn btn-toolbar-action btn-toolbar-metrics"
            onClick={() => setShowReports(!showReports)}
            title="Toggle executive KPI metric cards"
          >
            <i className={`bi ${showReports ? 'bi-eye-slash-fill text-muted' : 'bi-bar-chart-fill text-primary'}`}></i>
            <span>{showReports ? 'Hide Metrics' : 'Show Metrics'}</span>
          </button>

          <button
            className="btn btn-toolbar-action btn-toolbar-csv"
            onClick={exportCsvReport}
            disabled={totalFiltered === 0}
            title="Export filtered records to CSV"
          >
            <i className="bi bi-file-earmark-excel-fill text-success"></i>
            <span>Export CSV</span>
          </button>

          <button
            className={`btn btn-toolbar-action ${
              autoRefresh ? 'btn-toolbar-sync-on' : 'btn-toolbar-sync-off'
            }`}
            onClick={() => setAutoRefresh(!autoRefresh)}
            title="Toggle real-time auto-refresh"
          >
            <span className={`live-dot ${autoRefresh ? '' : 'opacity-25'}`}></span>
            <span>Auto-Sync {autoRefresh ? 'ON' : 'OFF'}</span>
          </button>

          <button
            className="btn btn-toolbar-action btn-toolbar-upload"
            onClick={() => navigate('/')}
            title="Upload and extract new document"
          >
            <i className="bi bi-cloud-arrow-up-fill"></i>
            <span>New Upload</span>
          </button>
        </div>
      </div>

      {/* Executive KPI Cards Strip */}
      {showReports && (
        <div className="row g-3 mb-3">
          <div className="col-xl-2 col-md-4 col-6">
            <div className="kpi-card accent-blue">
              <div className="kpi-header">
                <span className="kpi-label">Total Files</span>
                <span className="kpi-icon" style={{ background: '#eff6ff', color: '#2563eb' }}>
                  <i className="bi bi-files"></i>
                </span>
              </div>
              <div className="kpi-body">
                <span className="kpi-value">{stats.total}</span>
                <span className="kpi-subtext font-monospace">{formatFileSize(stats.totalBytes)}</span>
              </div>
            </div>
          </div>

          <div className="col-xl-2 col-md-4 col-6">
            <div className="kpi-card accent-emerald">
              <div className="kpi-header">
                <span className="kpi-label">Completed</span>
                <span className="kpi-icon" style={{ background: '#ecfdf5', color: '#059669' }}>
                  <i className="bi bi-check2-circle"></i>
                </span>
              </div>
              <div className="kpi-body">
                <span className="kpi-value" style={{ color: '#059669' }}>{stats.completed}</span>
                <span className="badge bg-success-subtle text-success border border-success-subtle">
                  {stats.total ? Math.round((stats.completed / stats.total) * 100) : 0}%
                </span>
              </div>
            </div>
          </div>

          <div className="col-xl-2 col-md-4 col-6">
            <div className="kpi-card accent-amber">
              <div className="kpi-header">
                <span className="kpi-label">Queue / Failed</span>
                <span className="kpi-icon" style={{ background: '#fffbeb', color: '#d97706' }}>
                  <i className="bi bi-exclamation-triangle"></i>
                </span>
              </div>
              <div className="kpi-body">
                <span className="kpi-value" style={{ color: '#d97706' }}>{stats.active}</span>
                <span className="badge bg-danger-subtle text-danger border border-danger-subtle">
                  {stats.failed} Failed
                </span>
              </div>
            </div>
          </div>

          <div className="col-xl-2 col-md-4 col-6">
            <div className="kpi-card accent-indigo">
              <div className="kpi-header">
                <span className="kpi-label">OCR Runs & Speed</span>
                <span className="kpi-icon" style={{ background: '#eef2ff', color: '#4f46e5' }}>
                  <i className="bi bi-stopwatch-fill"></i>
                </span>
              </div>
              <div className="kpi-body">
                <span className="kpi-value" style={{ color: '#4f46e5' }}>
                  {stats.avgDurationMs > 0 ? formatDuration(stats.avgDurationMs).primary : `${stats.totalRuns}x`}
                </span>
                <span className="kpi-subtext" title={stats.avgDurationMs > 0 ? formatDuration(stats.avgDurationMs).fullLabel : ''}>
                  {stats.avgDurationMs > 0 ? `Avg Speed • ${stats.totalRuns}x runs` : 'Extractions'}
                </span>
              </div>
            </div>
          </div>

          <div className="col-xl-2 col-md-4 col-6">
            <div className="kpi-card accent-blue">
              <div className="kpi-header">
                <span className="kpi-label">API Access</span>
                <span className="kpi-icon" style={{ background: '#eff6ff', color: '#2563eb' }}>
                  <i className="bi bi-braces"></i>
                </span>
              </div>
              <div className="kpi-body">
                <span className="kpi-value">{stats.apiHits}</span>
                <span className="kpi-subtext">REST Hits</span>
              </div>
            </div>
          </div>

          <div className="col-xl-2 col-md-4 col-6">
            <div className="kpi-card accent-slate">
              <div className="kpi-header">
                <span className="kpi-label">Web Access</span>
                <span className="kpi-icon" style={{ background: '#f1f5f9', color: '#334155' }}>
                  <i className="bi bi-window-desktop"></i>
                </span>
              </div>
              <div className="kpi-body">
                <span className="kpi-value">{stats.webHits}</span>
                <span className="kpi-subtext">Total: {stats.totalHits}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Unified Filter & Quick-Facet Surface */}
      <div className="filter-surface">
        {/* Top Row: Quick Facet Distribution Pills */}
        <div className="facet-strip">
          {/* Date Quick Facet Group */}
          <div className="facet-group">
            <span className="facet-group-label">
              <i className="bi bi-calendar3"></i> Dates:
            </span>
            <button
              type="button"
              onClick={() => { setDateFilter('ALL'); setStartDate(''); setEndDate(''); }}
              className={`facet-pill ${dateFilter === 'ALL' && !startDate && !endDate ? 'active' : ''}`}
            >
              All Time
            </button>
            <button
              type="button"
              onClick={() => setDateFilter(dateFilter === 'TODAY' ? 'ALL' : 'TODAY')}
              className={`facet-pill ${dateFilter === 'TODAY' ? 'active' : ''}`}
            >
              <span>Today</span>
              <span className="facet-pill-count">{stats.byDatePeriod.today}</span>
            </button>
            <button
              type="button"
              onClick={() => setDateFilter(dateFilter === 'YESTERDAY' ? 'ALL' : 'YESTERDAY')}
              className={`facet-pill ${dateFilter === 'YESTERDAY' ? 'active' : ''}`}
            >
              <span>Yesterday</span>
              <span className="facet-pill-count">{stats.byDatePeriod.yesterday}</span>
            </button>
            <button
              type="button"
              onClick={() => setDateFilter(dateFilter === 'LAST_7_DAYS' ? 'ALL' : 'LAST_7_DAYS')}
              className={`facet-pill ${dateFilter === 'LAST_7_DAYS' ? 'active' : ''}`}
            >
              <span>Last 7 Days</span>
              <span className="facet-pill-count">{stats.byDatePeriod.last7Days}</span>
            </button>
            <button
              type="button"
              onClick={() => setDateFilter(dateFilter === 'THIS_MONTH' ? 'ALL' : 'THIS_MONTH')}
              className={`facet-pill ${dateFilter === 'THIS_MONTH' ? 'active' : ''}`}
            >
              <span>This Month</span>
              <span className="facet-pill-count">{stats.byDatePeriod.thisMonth}</span>
            </button>
          </div>

          <div className="facet-group">
            <span className="facet-group-label">
              <i className="bi bi-file-earmark-code"></i> Formats:
            </span>
            <button
              type="button"
              onClick={() => setFormatFilter('ALL')}
              className={`facet-pill ${formatFilter === 'ALL' ? 'active' : ''}`}
            >
              All
            </button>
            {Object.entries(stats.byFormat).map(([fmt, count]) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setFormatFilter(formatFilter === fmt ? 'ALL' : fmt)}
                className={`facet-pill font-monospace ${formatFilter === fmt ? 'active' : ''}`}
              >
                <span>.{fmt}</span>
                <span className="facet-pill-count">{count}</span>
              </button>
            ))}
          </div>

          <div className="facet-group">
            <span className="facet-group-label">
              <i className="bi bi-tags"></i> Types:
            </span>
            {Object.entries(stats.byDocType).map(([dt, count]) => (
              <button
                key={dt}
                type="button"
                onClick={() => setTypeFilter(typeFilter === dt ? 'ALL' : dt)}
                className={`facet-pill ${typeFilter === dt ? 'active' : ''}`}
              >
                <span>{DOCUMENT_TYPE_LABELS[dt as keyof typeof DOCUMENT_TYPE_LABELS] || dt}</span>
                <span className="facet-pill-count">{count}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Bottom Row: Search & Multi-Criteria Selects */}
        <div className="filter-controls-row">
          <div className="row g-2 align-items-center">
            <div className="col-xl-3 col-lg-4 col-12">
              <div className="input-group input-group-sm">
                <span className="input-group-text bg-light text-muted">
                  <i className="bi bi-search"></i>
                </span>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Search file name, #ID, MIME, format..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                {searchQuery && (
                  <button className="btn btn-outline-secondary" type="button" onClick={() => setSearchQuery('')}>
                    <i className="bi bi-x-lg"></i>
                  </button>
                )}
              </div>
            </div>

            {/* Date Preset Filter Dropdown */}
            <div className="col-xl-2 col-lg-3 col-6">
              <select
                className="form-select form-select-sm"
                value={dateFilter}
                onChange={(e) => {
                  const val = e.target.value as any;
                  setDateFilter(val);
                  if (val !== 'CUSTOM') {
                    setStartDate('');
                    setEndDate('');
                  }
                }}
              >
                <option value="ALL">📅 Date: All Time</option>
                <option value="TODAY">📅 Date: Today ({stats.byDatePeriod.today})</option>
                <option value="YESTERDAY">📅 Date: Yesterday ({stats.byDatePeriod.yesterday})</option>
                <option value="LAST_7_DAYS">📅 Date: Last 7 Days ({stats.byDatePeriod.last7Days})</option>
                <option value="LAST_30_DAYS">📅 Date: Last 30 Days</option>
                <option value="THIS_MONTH">📅 Date: This Month ({stats.byDatePeriod.thisMonth})</option>
                <option value="CUSTOM">📅 Date: Custom Range...</option>
              </select>
            </div>

            <div className="col-xl-2 col-lg-3 col-6">
              <select className="form-select form-select-sm" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
                <option value="ALL">All Document Types</option>
                {Object.entries(DOCUMENT_TYPE_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>{label}</option>
                ))}
              </select>
            </div>

            <div className="col-xl-2 col-lg-2 col-4">
              <select className="form-select form-select-sm" value={formatFilter} onChange={(e) => setFormatFilter(e.target.value)}>
                <option value="ALL">All File Formats</option>
                <option value="JPG">.JPG / .JPEG</option>
                <option value="PNG">.PNG</option>
                <option value="PDF">.PDF</option>
                <option value="DOC">.DOC / .DOCX</option>
                <option value="TXT">.TXT</option>
              </select>
            </div>

            <div className="col-xl-1 col-lg-2 col-4">
              <select className="form-select form-select-sm" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="ALL">Status: All</option>
                <option value="COMPLETED">Completed</option>
                <option value="PROCESSING">Processing</option>
                <option value="QUEUED">Queued</option>
                <option value="FAILED">Failed</option>
              </select>
            </div>

            <div className="col-xl-1 col-lg-2 col-4">
              <select className="form-select form-select-sm" value={langFilter} onChange={(e) => setLangFilter(e.target.value)}>
                <option value="ALL">Lang: All</option>
                <option value="eng">ENG</option>
                <option value="hin">HIN</option>
                <option value="tam">TAM</option>
              </select>
            </div>

            <div className="col-xl-1 col-lg-2 col-12">
              <button
                className={`btn btn-sm w-100 fw-semibold ${
                  hasActiveFilters ? 'btn-danger' : 'btn-outline-secondary'
                }`}
                onClick={resetFilters}
                title="Reset All Filters"
              >
                <i className="bi bi-arrow-counterclockwise me-1"></i>Reset
              </button>
            </div>
          </div>

          {/* Custom Date Range Picker Subbar */}
          {(dateFilter === 'CUSTOM' || startDate || endDate) && (
            <div className="custom-date-subbar mt-2 d-flex align-items-center gap-2 flex-wrap">
              <div className="d-flex align-items-center gap-1.5 text-muted small fw-semibold">
                <i className="bi bi-calendar3-range text-primary"></i>
                <span>Custom Date Range:</span>
              </div>
              <div className="d-flex align-items-center gap-1">
                <label className="small text-muted mb-0">From:</label>
                <input
                  type="date"
                  className="form-control form-control-sm"
                  style={{ width: '150px' }}
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    setDateFilter('CUSTOM');
                  }}
                />
              </div>
              <div className="d-flex align-items-center gap-1">
                <label className="small text-muted mb-0">To:</label>
                <input
                  type="date"
                  className="form-control form-control-sm"
                  style={{ width: '150px' }}
                  value={endDate}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    setDateFilter('CUSTOM');
                  }}
                />
              </div>
              {(startDate || endDate) && (
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary py-0 px-2"
                  style={{ fontSize: '0.75rem', height: '28px' }}
                  onClick={() => {
                    setStartDate('');
                    setEndDate('');
                    setDateFilter('ALL');
                  }}
                  title="Clear date range"
                >
                  <i className="bi bi-x-circle me-1"></i>Clear Dates
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* DataTable Card */}
      <div className="card-enterprise overflow-hidden">
        {/* DataTable Top Control Bar */}
        <div className="datatable-toolbar">
          <div className="d-flex align-items-center gap-2 flex-wrap">
            <span className="small fw-bold text-muted">Show</span>
            <div className="entries-selector-group" role="group" aria-label="Rows per page">
              {PAGE_SIZE_OPTIONS.map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => setPageSize(size)}
                  className={`entries-btn ${pageSize === size ? 'active' : ''}`}
                >
                  {size}
                </button>
              ))}
            </div>
            <span className="small fw-bold text-muted">entries</span>
            <span className="text-muted small ms-2 d-none d-md-inline">
              | Showing <strong className="text-slate-900">{totalFiltered === 0 ? 0 : startIndex + 1}</strong>–
              <strong className="text-slate-900">{endIndex}</strong> of{' '}
              <strong className="text-slate-900">{totalFiltered}</strong> records
              {totalFiltered !== documents.length && ` (filtered from ${documents.length})`}
            </span>
          </div>

          <div className="d-flex align-items-center gap-2">
            <span className="small text-muted font-monospace">
              Page <strong className="text-slate-900">{safePage}</strong> / <strong>{totalPages}</strong>
            </span>
            <div className="btn-group btn-group-sm">
              <button
                className="btn btn-outline-secondary"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage(1)}
                title="First Page"
              >
                <i className="bi bi-chevron-double-left"></i>
              </button>
              <button
                className="btn btn-outline-secondary"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                title="Previous Page"
              >
                <i className="bi bi-chevron-left"></i>
              </button>
              <button
                className="btn btn-outline-secondary"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                title="Next Page"
              >
                <i className="bi bi-chevron-right"></i>
              </button>
              <button
                className="btn btn-outline-secondary"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage(totalPages)}
                title="Last Page"
              >
                <i className="bi bi-chevron-double-right"></i>
              </button>
            </div>
          </div>
        </div>

        {/* Table Body */}
        {loading ? (
          <div className="p-5 text-center text-muted">
            <div className="spinner-border spinner-border-sm text-primary me-2"></div>
            <span>Loading repository data table...</span>
          </div>
        ) : totalFiltered === 0 ? (
          <div className="p-5 text-center text-muted">
            <i className="bi bi-folder-x fs-2 d-block mb-2"></i>
            <div className="fw-bold text-slate-800">No matching documents found</div>
            <button className="btn btn-sm btn-outline-primary mt-2" onClick={resetFilters}>
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table-enterprise">
              <thead>
                <tr>
                  <th style={{ width: '48px' }} className="text-center">#</th>
                  <th style={{ width: '75px' }} className="sortable-th" onClick={() => handleSort('id')}>
                    ID {renderSortIcon('id')}
                  </th>
                  <th className="sortable-th" onClick={() => handleSort('originalFileName')}>
                    File Name {renderSortIcon('originalFileName')}
                  </th>
                  <th className="sortable-th" onClick={() => handleSort('format')}>
                    Format {renderSortIcon('format')}
                  </th>
                  <th className="sortable-th" onClick={() => handleSort('fileType')}>
                    MIME Type {renderSortIcon('fileType')}
                  </th>
                  <th className="sortable-th" onClick={() => handleSort('documentType')}>
                    Document Type {renderSortIcon('documentType')}
                  </th>
                  <th className="sortable-th" onClick={() => handleSort('fileSize')}>
                    File Size {renderSortIcon('fileSize')}
                  </th>
                  <th className="sortable-th" onClick={() => handleSort('language')}>
                    Lang {renderSortIcon('language')}
                  </th>
                  <th className="sortable-th" onClick={() => handleSort('status')}>
                    Status {renderSortIcon('status')}
                  </th>
                  <th className="sortable-th text-center" onClick={() => handleSort('duration')}>
                    Duration {renderSortIcon('duration')}
                  </th>
                  <th className="text-center sortable-th" onClick={() => handleSort('extractionCount')}>
                    Runs {renderSortIcon('extractionCount')}
                  </th>
                  <th className="text-center sortable-th" onClick={() => handleSort('apiAccessCount')}>
                    API Hits {renderSortIcon('apiAccessCount')}
                  </th>
                  <th className="text-center sortable-th" onClick={() => handleSort('frontendAccessCount')}>
                    Web Hits {renderSortIcon('frontendAccessCount')}
                  </th>
                  <th className="text-center sortable-th" onClick={() => handleSort('totalHits')}>
                    Total {renderSortIcon('totalHits')}
                  </th>
                  <th className="sortable-th" onClick={() => handleSort('createdAt')}>
                    Uploaded At {renderSortIcon('createdAt')}
                  </th>
                  <th className="text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {paginatedDocs.map((doc, idx) => {
                  const totalDocHits = (doc.apiAccessCount || 0) + (doc.frontendAccessCount || 0);
                  const rowNum = startIndex + idx + 1;
                  return (
                    <tr key={doc.id}>
                      <td className="text-center text-muted font-monospace" style={{ fontSize: '0.74rem' }}>
                        {rowNum}
                      </td>

                      <td className="font-monospace fw-bold text-slate-700">#{doc.id}</td>

                      <td>
                        <span
                          className="fw-bold text-primary text-decoration-none d-inline-block text-truncate"
                          style={{ maxWidth: '210px', cursor: 'pointer' }}
                          onClick={() => navigate(`/documents/${doc.id}`)}
                          title={doc.originalFileName}
                        >
                          {doc.originalFileName}
                        </span>
                      </td>

                      <td>{renderFormatBadge(doc.originalFileName)}</td>

                      <td>
                        <span className="text-muted font-monospace" style={{ fontSize: '0.75rem' }}>
                          {doc.fileType || '-'}
                        </span>
                      </td>

                      <td>
                        <span
                          className="badge"
                          style={{
                            background: '#f1f5f9',
                            color: '#1e293b',
                            border: '1px solid #cbd5e1',
                            fontWeight: 600,
                            fontSize: '0.74rem',
                          }}
                        >
                          {DOCUMENT_TYPE_LABELS[doc.documentType] || doc.documentType}
                        </span>
                      </td>

                      <td>
                        <div className="fw-semibold font-monospace text-slate-800" style={{ fontSize: '0.79rem' }}>
                          {formatFileSize(doc.fileSize)}
                        </div>
                        <div className="text-muted font-monospace" style={{ fontSize: '0.68rem' }}>
                          {(doc.fileSize || 0).toLocaleString()} B
                        </div>
                      </td>

                      <td>
                        <span className="badge bg-light text-dark border font-monospace" style={{ fontSize: '0.7rem' }}>
                          {(doc.language || 'eng').toUpperCase()}
                        </span>
                      </td>

                      <td>
                        <StatusBadge status={doc.status} />
                      </td>

                      <td className="text-center">
                        {doc.processingTimeMs ? (
                          <span
                            className="badge d-inline-flex align-items-center gap-1 font-monospace"
                            style={{
                              background: '#f5f3ff',
                              color: '#6d28d9',
                              border: '1px solid #ddd6fe',
                              fontSize: '0.74rem',
                              padding: '3px 7px',
                            }}
                            title={formatDuration(doc.processingTimeMs).fullLabel}
                          >
                            <i className="bi bi-stopwatch"></i>
                            {formatDuration(doc.processingTimeMs).primary}
                          </span>
                        ) : (
                          <span className="text-muted small">-</span>
                        )}
                      </td>

                      <td className="text-center font-monospace fw-semibold">
                        {doc.extractionCount || 0}x
                      </td>

                      <td className="text-center font-monospace text-primary fw-semibold">
                        {doc.apiAccessCount || 0}
                      </td>

                      <td className="text-center font-monospace text-success fw-semibold">
                        {doc.frontendAccessCount || 0}
                      </td>

                      <td className="text-center">
                        <span className="badge bg-dark font-monospace" style={{ fontSize: '0.72rem' }}>
                          {totalDocHits}
                        </span>
                      </td>

                      <td className="text-muted text-nowrap" style={{ fontSize: '0.76rem' }}>
                        {formatDate(doc.createdAt)}
                      </td>

                      <td className="text-end text-nowrap">
                        <div className="btn-group btn-group-sm">
                          <button
                            className="btn btn-primary px-2 py-1"
                            onClick={() => navigate(`/documents/${doc.id}`)}
                            title="Open Result"
                          >
                            <i className="bi bi-eye"></i>
                          </button>
                          <button
                            className="btn btn-outline-secondary px-2 py-1"
                            onClick={() => api.downloadResult(doc.id, 'json', doc.originalFileName)}
                            disabled={doc.status !== 'COMPLETED'}
                            title="Download JSON"
                          >
                            <i className="bi bi-filetype-json"></i>
                          </button>
                          <button
                            className="btn btn-outline-secondary px-2 py-1"
                            onClick={() => api.downloadResult(doc.id, 'txt', doc.originalFileName)}
                            disabled={doc.status !== 'COMPLETED'}
                            title="Download TXT"
                          >
                            <i className="bi bi-filetype-txt"></i>
                          </button>
                          <button
                            className="btn btn-outline-warning px-2 py-1"
                            onClick={() => handleRetry(doc.id)}
                            disabled={actionLoadingId === doc.id}
                            title="Reprocess OCR"
                          >
                            <i className="bi bi-arrow-clockwise"></i>
                          </button>
                          <button
                            className="btn btn-outline-danger px-2 py-1"
                            onClick={() => handleDelete(doc.id, doc.originalFileName)}
                            disabled={actionLoadingId === doc.id}
                            title="Delete"
                          >
                            <i className="bi bi-trash"></i>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* DataTable Bottom Pagination Footer */}
        <div className="datatable-footer">
          <div className="d-flex align-items-center gap-2 flex-wrap">
            <span className="small text-muted">
              Showing <strong className="text-slate-900">{totalFiltered === 0 ? 0 : startIndex + 1}</strong> to{' '}
              <strong className="text-slate-900">{endIndex}</strong> of{' '}
              <strong className="text-slate-900">{totalFiltered}</strong> records
            </span>
            <select
              className="form-select form-select-sm font-monospace"
              style={{ width: '125px', fontSize: '0.76rem' }}
              value={pageSize}
              onChange={(e) => setPageSize(Number(e.target.value))}
            >
              {PAGE_SIZE_OPTIONS.map((sz) => (
                <option key={sz} value={sz}>
                  {sz} / page
                </option>
              ))}
            </select>
          </div>

          <nav aria-label="Document repository pagination">
            <ul className="pagination pagination-sm mb-0">
              <li className={`page-item ${safePage <= 1 ? 'disabled' : ''}`}>
                <button className="page-link" onClick={() => setCurrentPage(1)} title="First Page">
                  « First
                </button>
              </li>
              <li className={`page-item ${safePage <= 1 ? 'disabled' : ''}`}>
                <button className="page-link" onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}>
                  ‹ Prev
                </button>
              </li>

              {pageNumbers[0] > 1 && (
                <>
                  <li className="page-item">
                    <button className="page-link font-monospace" onClick={() => setCurrentPage(1)}>1</button>
                  </li>
                  {pageNumbers[0] > 2 && (
                    <li className="page-item disabled">
                      <span className="page-link">…</span>
                    </li>
                  )}
                </>
              )}

              {pageNumbers.map((num) => (
                <li key={num} className={`page-item ${safePage === num ? 'active' : ''}`}>
                  <button className="page-link font-monospace fw-semibold" onClick={() => setCurrentPage(num)}>
                    {num}
                  </button>
                </li>
              ))}

              {pageNumbers[pageNumbers.length - 1] < totalPages && (
                <>
                  {pageNumbers[pageNumbers.length - 1] < totalPages - 1 && (
                    <li className="page-item disabled">
                      <span className="page-link">…</span>
                    </li>
                  )}
                  <li className="page-item">
                    <button className="page-link font-monospace" onClick={() => setCurrentPage(totalPages)}>
                      {totalPages}
                    </button>
                  </li>
                </>
              )}

              <li className={`page-item ${safePage >= totalPages ? 'disabled' : ''}`}>
                <button className="page-link" onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}>
                  Next ›
                </button>
              </li>
              <li className={`page-item ${safePage >= totalPages ? 'disabled' : ''}`}>
                <button className="page-link" onClick={() => setCurrentPage(totalPages)} title="Last Page">
                  Last »
                </button>
              </li>
            </ul>
          </nav>
        </div>
      </div>
    </div>
  );
};
