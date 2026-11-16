import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { isAdminUser } from '../services/api';
import type { PdfToolItem } from '../types';

export const PDF_TOOLS: PdfToolItem[] = [
  // Organize
  {
    id: 'merge',
    title: 'Merge PDF',
    category: 'Organize',
    description: 'Combine multiple PDF files into a single unified document in your specified sequence.',
    icon: 'bi-files',
    color: '#2563eb',
    badge: 'Popular',
    endpoint: '/organize/merge',
    multiple: true,
    acceptedFormats: '.pdf',
  },
  {
    id: 'split',
    title: 'Split PDF',
    category: 'Organize',
    description: 'Separate individual pages or extract page ranges into independent PDF documents.',
    icon: 'bi-scissors',
    color: '#0284c7',
    badge: 'Essential',
    endpoint: '/organize/split',
    multiple: false,
    acceptedFormats: '.pdf',
  },
  {
    id: 'rotate',
    title: 'Rotate PDF',
    category: 'Organize',
    description: 'Rotate all or selected PDF pages 90°, 180°, or 270° clockwise with permanent orientation saving.',
    icon: 'bi-arrow-repeat',
    color: '#4f46e5',
    endpoint: '/organize/rotate',
    multiple: false,
    acceptedFormats: '.pdf',
  },
  {
    id: 'delete-pages',
    title: 'Remove Pages',
    category: 'Organize',
    description: 'Delete unwanted, blank, or sensitive pages from your PDF file while keeping remaining pages intact.',
    icon: 'bi-file-earmark-x',
    color: '#dc2626',
    endpoint: '/organize/delete-pages',
    multiple: false,
    acceptedFormats: '.pdf',
  },
  {
    id: 'extract-pages',
    title: 'Extract Pages',
    category: 'Organize',
    description: 'Pick and extract only the relevant pages from your PDF into a brand-new concise document.',
    icon: 'bi-file-earmark-arrow-up',
    color: '#0891b2',
    endpoint: '/organize/extract-pages',
    multiple: false,
    acceptedFormats: '.pdf',
  },
  {
    id: 'organize-pdf',
    title: 'Organize PDF',
    category: 'Organize',
    description: 'Reorder, rotate, or delete PDF pages easily with custom sequence numbers.',
    icon: 'bi-arrow-down-up',
    color: '#0ea5e9',
    badge: 'Organize',
    endpoint: '/organize/organize-pdf',
    multiple: false,
    acceptedFormats: '.pdf',
  },

  // Optimize
  {
    id: 'compress',
    title: 'Compress PDF',
    category: 'Optimize',
    description: 'Reduce PDF file size for fast email sharing and web uploads while preserving crisp reading quality.',
    icon: 'bi-file-zip',
    color: '#059669',
    badge: 'High Impact',
    endpoint: '/optimize/compress',
    multiple: false,
    acceptedFormats: '.pdf',
  },
  {
    id: 'compress-image',
    title: 'Compress Image',
    category: 'Optimize',
    description: 'Compress JPG, PNG, and WebP images to reduce file size without losing visual clarity.',
    icon: 'bi-arrows-angle-contract',
    color: '#0d9488',
    badge: 'Media',
    endpoint: '/optimize/compress-image',
    multiple: true,
    acceptedFormats: '.jpg,.jpeg,.png,.webp',
  },
  {
    id: 'ocr',
    title: 'OCR PDF',
    category: 'Optimize',
    description: 'Convert scanned or image-based PDF pages into searchable, copyable text using Tesseract OCR.',
    icon: 'bi-eye',
    color: '#7c3aed',
    badge: 'Tesseract OCR',
    endpoint: '/optimize/ocr',
    multiple: false,
    acceptedFormats: '.pdf',
  },
  {
    id: 'image-to-text',
    title: 'Image to Text',
    category: 'Optimize',
    description: 'Extract editable text from scanned photos, documents, and receipts using high-precision OCR.',
    icon: 'bi-file-text',
    color: '#8b5cf6',
    badge: 'OCR',
    endpoint: '/optimize/image-to-text',
    multiple: true,
    acceptedFormats: '.jpg,.jpeg,.png,.webp,.bmp,.tiff',
  },

  // Convert
  {
    id: 'word-to-pdf',
    title: 'WORD to PDF',
    category: 'Convert',
    description: 'Make DOC and DOCX files easy to read by converting them to high-fidelity PDF documents.',
    icon: 'bi-file-earmark-word',
    color: '#2563eb',
    badge: 'Popular',
    endpoint: '/convert/word-to-pdf',
    multiple: false,
    acceptedFormats: '.doc,.docx',
  },
  {
    id: 'images-to-pdf',
    title: 'Images to PDF',
    category: 'Convert',
    description: 'Convert JPG, PNG, and WebP photos and scans into a single, beautifully formatted PDF document.',
    icon: 'bi-images',
    color: '#d97706',
    badge: 'Fast',
    endpoint: '/convert/images-to-pdf',
    multiple: true,
    acceptedFormats: '.jpg,.jpeg,.png,.webp',
  },
  {
    id: 'pdf-to-images',
    title: 'PDF to Images',
    category: 'Convert',
    description: 'Extract every page of your PDF file as crystal-clear high-DPI JPG or PNG images (bundled as ZIP).',
    icon: 'bi-file-earmark-image',
    color: '#ea580c',
    endpoint: '/convert/pdf-to-images',
    multiple: false,
    acceptedFormats: '.pdf',
  },
  {
    id: 'html-to-pdf',
    title: 'HTML to PDF',
    category: 'Convert',
    description: 'Convert HTML code, styled documents, and web snippets directly to formatted PDF files.',
    icon: 'bi-filetype-html',
    color: '#6366f1',
    badge: 'Web',
    endpoint: '/convert/html-to-pdf',
    multiple: false,
    acceptedFormats: '.html,.htm',
  },

  // Edit
  {
    id: 'edit-pdf',
    title: 'Edit PDF',
    category: 'Edit',
    description: 'Add text, signature stamps, and notes directly onto your PDF document pages.',
    icon: 'bi-pencil-square',
    color: '#d946ef',
    badge: 'Editor',
    endpoint: '/edit/edit-pdf',
    multiple: false,
    acceptedFormats: '.pdf',
  },
  {
    id: 'crop-pdf',
    title: 'Crop PDF',
    category: 'Edit',
    description: 'Crop margins and resize PDF page boundaries to remove unwanted margins and whitespace.',
    icon: 'bi-crop',
    color: '#ec4899',
    badge: 'Format',
    endpoint: '/edit/crop',
    multiple: false,
    acceptedFormats: '.pdf',
  },

  // Edit
  {
    id: 'watermark',
    title: 'Add Watermark',
    category: 'Edit',
    description: 'Stamp custom diagonal text watermarks (e.g. CONFIDENTIAL, DRAFT, SAMPLE) across your pages.',
    icon: 'bi-badge-ad',
    color: '#e11d48',
    endpoint: '/edit/watermark',
    multiple: false,
    acceptedFormats: '.pdf',
  },
  {
    id: 'page-numbers',
    title: 'Page Numbers',
    category: 'Edit',
    description: 'Insert professional page numbers (Page X of Y) at header or footer positions across your PDF.',
    icon: 'bi-123',
    color: '#475569',
    endpoint: '/edit/page-numbers',
    multiple: false,
    acceptedFormats: '.pdf',
  },

  // Security
  {
    id: 'protect',
    title: 'Protect PDF',
    category: 'Security',
    description: 'Encrypt your confidential PDF with strong 128-bit AES password protection against unauthorized viewing.',
    icon: 'bi-lock-fill',
    color: '#b91c1c',
    badge: 'Security',
    endpoint: '/security/protect',
    multiple: false,
    acceptedFormats: '.pdf',
  },
  {
    id: 'unlock',
    title: 'Unlock PDF',
    category: 'Security',
    description: 'Remove password restrictions and security encryption from authorized password-protected PDF files.',
    icon: 'bi-unlock-fill',
    color: '#15803d',
    endpoint: '/security/unlock',
    multiple: false,
    acceptedFormats: '.pdf',
  },
  {
    id: 'pipeline',
    title: 'Multi-Step PDF Pipeline',
    category: 'Optimize',
    description: 'Chain Merge, Compress, Watermark, Page Numbers, and 256-bit AES Password Protection in one automated workflow.',
    icon: 'bi-diagram-3-fill',
    color: '#7c3aed',
    badge: 'Workflow',
    endpoint: '/pipeline/execute',
    multiple: true,
    acceptedFormats: '.pdf,.jpg,.jpeg,.png,.webp',
  },
];

export const PdfToolsHubPage: React.FC = () => {
  const navigate = useNavigate();
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const categories: { key: string; label: string; count: number; icon: string }[] = [
    { key: 'ALL', label: 'All Tools', count: PDF_TOOLS.length, icon: 'bi-grid-fill' },
    { key: 'Organize', label: 'Organize PDF', count: PDF_TOOLS.filter((t) => t.category === 'Organize').length, icon: 'bi-folder-symlink' },
    { key: 'Optimize', label: 'Optimize PDF', count: PDF_TOOLS.filter((t) => t.category === 'Optimize').length, icon: 'bi-lightning-charge-fill' },
    { key: 'Convert', label: 'Convert', count: PDF_TOOLS.filter((t) => t.category === 'Convert').length, icon: 'bi-arrow-left-right' },
    { key: 'Edit', label: 'Edit PDF', count: PDF_TOOLS.filter((t) => t.category === 'Edit').length, icon: 'bi-pencil-square' },
    { key: 'Security', label: 'Security', count: PDF_TOOLS.filter((t) => t.category === 'Security').length, icon: 'bi-shield-lock-fill' },
  ];

  const filteredTools = PDF_TOOLS.filter((tool) => {
    const matchesCat = selectedCategory === 'ALL' || tool.category === selectedCategory;
    const matchesSearch =
      searchQuery.trim() === '' ||
      tool.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tool.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tool.category.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCat && matchesSearch;
  });

  return (
    <div className="container-fluid px-lg-4 px-3 py-3 animate-fade-in">
      {/* Executive Hero Banner */}
      <div
        className="card border-0 text-white p-4 p-lg-5 mb-4 shadow-sm"
        style={{
          background: 'linear-gradient(135deg, #090d16 0%, #1e1b4b 55%, #0f172a 100%)',
          borderRadius: '18px',
          position: 'relative',
          overflow: 'hidden',
          border: '1px solid rgba(255, 255, 255, 0.08)',
        }}
      >
        <div className="row align-items-center">
          <div className="col-lg-8">
            <div
              className="d-inline-flex align-items-center gap-2 px-3 py-1 rounded-pill mb-3 shadow-xs"
              style={{
                background: 'rgba(59, 130, 246, 0.16)',
                border: '1px solid rgba(96, 165, 250, 0.35)',
              }}
            >
              <span
                style={{
                  width: '6px',
                  height: '6px',
                  borderRadius: '50%',
                  backgroundColor: '#38bdf8',
                  animation: 'kuwyPulseGlow 2s infinite',
                  display: 'inline-block',
                }}
              ></span>
              <span className="small fw-bold text-info text-uppercase" style={{ fontSize: '0.74rem', letterSpacing: '0.05em' }}>
                Apache PDFBox 3.x & Tess4J OCR Processing Platform
              </span>
            </div>
            <h2 className="fw-bold text-white mb-2" style={{ letterSpacing: '-0.02em' }}>
              Kuwy Tools — Every PDF Tool You Need
            </h2>
            <p className="text-slate-300 mb-0" style={{ maxWidth: '640px', fontSize: '0.96rem', lineHeight: '1.6' }}>
              Organize, convert, edit, compress, secure, and run optical character recognition on your PDF documents. Fully local, high-speed processing without external cloud data sharing.
            </p>
          </div>

          <div className="col-lg-4 text-lg-end mt-3 mt-lg-0">
            <div className="d-flex justify-content-lg-end gap-2 flex-wrap">
              <button
                className="btn btn-primary d-inline-flex align-items-center gap-2 px-3 py-2 fw-semibold shadow-xs"
                onClick={() => navigate('/ocr')}
              >
                <i className="bi bi-file-earmark-person"></i>
                <span>Document OCR</span>
              </button>
              {isAdminUser() && (
                <button
                  className="btn btn-outline-light d-inline-flex align-items-center gap-2 px-3 py-2 fw-semibold"
                  onClick={() => navigate('/documents')}
                >
                  <i className="bi bi-folder2-open"></i>
                  <span>Repository</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Filter Ribbon & Live Search Toolbar */}
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
        {/* Category Pills */}
        <div className="d-flex gap-1.5 flex-wrap">
          {categories.map((c) => {
            const active = selectedCategory === c.key;
            return (
              <button
                key={c.key}
                className={`btn btn-sm ${active ? 'btn-primary shadow-xs' : 'btn-outline-secondary bg-white'
                  } fw-semibold d-inline-flex align-items-center gap-1.5 transition-all`}
                style={{ fontSize: '0.8rem', borderRadius: '10px', padding: '6px 14px' }}
                onClick={() => setSelectedCategory(c.key)}
              >
                <i className={`bi ${c.icon}`}></i>
                <span>{c.label}</span>
                <span className={`badge ms-1 ${active ? 'bg-white text-primary' : 'bg-light text-muted border'}`}>
                  {c.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search Input & Counter */}
        <div className="d-flex align-items-center gap-2 w-100 w-md-auto">
          <div className="input-group input-group-sm w-100" style={{ maxWidth: '320px' }}>
            <span className="input-group-text bg-white border-end-0 text-muted">
              <i className="bi bi-search"></i>
            </span>
            <input
              type="text"
              className="form-control bg-white border-start-0"
              placeholder="Search PDF tools..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                className="btn btn-outline-secondary bg-white border-start-0"
                onClick={() => setSearchQuery('')}
              >
                <i className="bi bi-x"></i>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Empty State */}
      {filteredTools.length === 0 ? (
        <div className="card bg-white border p-5 text-center my-4" style={{ borderRadius: '16px' }}>
          <div
            className="mx-auto mb-3 d-flex align-items-center justify-content-center bg-light text-muted"
            style={{ width: '60px', height: '60px', borderRadius: '14px', fontSize: '1.75rem' }}
          >
            <i className="bi bi-funnel"></i>
          </div>
          <h5 className="fw-bold text-slate-800 mb-1">No matching PDF tools found</h5>
          <p className="text-muted small mb-3">Try adjusting your search terms or clearing the selected category.</p>
          <div>
            <button
              className="btn btn-sm btn-outline-primary px-3 py-1.5 rounded-pill fw-semibold"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('ALL');
              }}
            >
              Reset Filters
            </button>
          </div>
        </div>
      ) : (
        /* PDF Tool Cards Grid */
        <div className="row g-3">
          {filteredTools.map((tool) => (
            <div className="col-xl-3 col-lg-4 col-md-6 col-12" key={tool.id}>
              <div
                className="pdf-tool-card h-100 p-3 d-flex flex-column justify-content-between"
                onClick={() => navigate(`/pdf-tools/${tool.id}`)}
                style={{
                  ['--tool-color' as any]: tool.color,
                }}
              >
                <div>
                  <div className="d-flex align-items-center justify-content-between mb-3">
                    <div
                      className="pdf-tool-icon-wrapper d-flex align-items-center justify-content-center shadow-xs"
                      style={{
                        width: '46px',
                        height: '46px',
                        borderRadius: '12px',
                        background: `${tool.color}18`,
                        color: tool.color,
                        fontSize: '1.35rem',
                      }}
                    >
                      <i className={`bi ${tool.icon}`}></i>
                    </div>

                    <div className="d-flex align-items-center gap-1">
                      {tool.badge && (
                        <span
                          className="badge font-monospace"
                          style={{
                            background: `${tool.color}15`,
                            color: tool.color,
                            border: `1px solid ${tool.color}35`,
                            fontSize: '0.68rem',
                          }}
                        >
                          {tool.badge}
                        </span>
                      )}
                      <span className="badge bg-light text-muted border font-monospace" style={{ fontSize: '0.68rem' }}>
                        {tool.category}
                      </span>
                    </div>
                  </div>

                  <h6 className="fw-bold text-slate-900 mb-1" style={{ fontSize: '0.98rem' }}>
                    {tool.title}
                  </h6>
                  <p className="text-muted small mb-3" style={{ fontSize: '0.78rem', lineHeight: '1.5' }}>
                    {tool.description}
                  </p>
                </div>

                <div className="pt-2 border-top d-flex align-items-center justify-content-between">
                  <span className="text-muted small font-monospace" style={{ fontSize: '0.7rem' }}>
                    {tool.multiple ? 'Batch files supported' : 'Single PDF file'}
                  </span>
                  <span className="text-primary fw-bold small d-inline-flex align-items-center gap-1 pdf-tool-arrow">
                    <span>Open Tool</span>
                    <i className="bi bi-arrow-right"></i>
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
