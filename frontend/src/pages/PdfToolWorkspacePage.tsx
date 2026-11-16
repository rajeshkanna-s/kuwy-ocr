import React, { useState, useRef, useEffect } from 'react';
import type { DragEvent } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { PDF_TOOLS } from './PdfToolsHubPage';
import { api, getStoredToken, isAdminUser } from '../services/api';
import { AuthModal } from '../components/AuthModal';
import type { PdfJobResponse, PdfThumbnailPage } from '../types';

type LevelTier = 'LOW' | 'MEDIUM' | 'HIGH';

interface PdfTextAnnotation {
  id: string;
  page: number;
  text: string;
  x: number;
  y: number;
  fontSize: number;
  color: string;
}

interface PdfRedactionBox {
  id: string;
  page: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

const createEditItemId = (prefix: string): string =>
  `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

const isAcceptedFileForTool = (file: File, acceptedFormats?: string): boolean => {
  if (!acceptedFormats || !acceptedFormats.trim()) return true;
  const allowedExts = acceptedFormats
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const lowerName = file.name.toLowerCase();
  const hasMatchingExt = allowedExts.some((ext) => {
    if (ext === '.jpg' || ext === '.jpeg') {
      return lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg');
    }
    return lowerName.endsWith(ext);
  });
  if (hasMatchingExt) return true;
  if (file.type === 'application/pdf' && allowedExts.includes('.pdf')) return true;
  if (file.type.startsWith('image/') && allowedExts.some((e) => ['.jpg', '.jpeg', '.png', '.webp'].includes(e))) {
    return true;
  }
  return false;
};

// Lightweight PDF trailer/XRef check used when no auth session exists for backend PDFBox probing
const hasPdfEncryptDictionary = async (file: File): Promise<boolean> => {
  const headSize = Math.min(file.size, 32 * 1024);
  const tailStart = Math.max(0, file.size - 128 * 1024);
  const decoder = new TextDecoder('latin1');
  const headText = decoder.decode(await file.slice(0, headSize).arrayBuffer());
  if (/\/Encrypt\b/.test(headText)) return true;
  if (tailStart > 0) {
    const tailText = decoder.decode(await file.slice(tailStart, file.size).arrayBuffer());
    return /\/Encrypt\b/.test(tailText);
  }
  return false;
};

const getMergeFileKey = (file: File): string => `${file.name}:${file.size}:${file.lastModified}`;

const estimatePdfPagesClientSide = async (file: File): Promise<number | null> => {
  try {
    const sliceLimit = Math.min(file.size, 2 * 1024 * 1024);
    const text = new TextDecoder('latin1').decode(await file.slice(0, sliceLimit).arrayBuffer());
    const pagesTreeCounts = [...text.matchAll(/\/Type\s*\/Pages\b[\s\S]{0,400}?\/Count\s+(\d+)/g)]
      .map((m) => parseInt(m[1], 10))
      .filter((n) => Number.isFinite(n) && n > 0);
    if (pagesTreeCounts.length > 0) {
      return Math.max(...pagesTreeCounts);
    }
    const leafPages = text.match(/\/Type\s*\/Page(?!s)\b/g);
    if (leafPages && leafPages.length > 0) {
      return leafPages.length;
    }
  } catch {
    // Ignore client-side parse errors and fall back to null
  }
  return null;
};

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

const RotatedThumbImg: React.FC<{
  src: string;
  rotation: number;
  alt: string;
  className?: string;
  style?: React.CSSProperties;
  onImageLoad?: () => void;
}> = ({ src, rotation, alt, className, style, onImageLoad }) => {
  const [rotatedSrc, setRotatedSrc] = useState<string>(src);
  const normRot = ((rotation % 360) + 360) % 360;

  useEffect(() => {
    if (normRot === 0) {
      setRotatedSrc(src);
      return;
    }
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      const swap = normRot === 90 || normRot === 270;
      const canvas = document.createElement('canvas');
      canvas.width = swap ? img.height : img.width;
      canvas.height = swap ? img.width : img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        setRotatedSrc(src);
        return;
      }
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((normRot * Math.PI) / 180);
      ctx.drawImage(img, -img.width / 2, -img.height / 2);
      setRotatedSrc(canvas.toDataURL('image/png'));
    };
    img.src = src;
    return () => {
      cancelled = true;
    };
  }, [src, normRot]);

  return (
    <img
      src={rotatedSrc}
      alt={alt}
      className={className}
      draggable={false}
      onDragStart={(e) => e.preventDefault()}
      onLoad={onImageLoad}
      style={style}
    />
  );
};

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
  const [checkingProtection, setCheckingProtection] = useState(false);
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
  const [watermarkXPercent, setWatermarkXPercent] = useState<number>(50);
  const [watermarkYPercent, setWatermarkYPercent] = useState<number>(50);
  const [watermarkAngle, setWatermarkAngle] = useState<number>(45);
  const [watermarkColor, setWatermarkColor] = useState<string>('#9ca3af');
  const [watermarkCropEnabled, setWatermarkCropEnabled] = useState<boolean>(false);
  const [dragWatermarkState, setDragWatermarkState] = useState<{
    startClientX: number;
    startClientY: number;
    origXPercent: number;
    origYPercent: number;
    widthScale: number;
    heightScale: number;
  } | null>(null);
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
  const [customText, setCustomText] = useState<string>('');
  const [xPos, setXPos] = useState<number>(50);
  const [yPos, setYPos] = useState<number>(700);
  const [customFontSize, setCustomFontSize] = useState<number>(14);
  const [textColor, setTextColor] = useState<string>('#000000');
  const [pageOrder, setPageOrder] = useState<string>('1');
  const [htmlContent, setHtmlContent] = useState<string>('');

  // Interactive PDF Page Thumbnails (Merge, Split, Rotate, Organize, Remove, Extract, Edit)
  const [thumbnails, setThumbnails] = useState<PdfThumbnailPage[]>([]);
  const [loadingThumbnails, setLoadingThumbnails] = useState<boolean>(false);
  const [organizedPages, setOrganizedPages] = useState<Array<{ pageNumber: number; extraRotation: number }>>([]);
  const [selectedThumbPages, setSelectedThumbPages] = useState<number[]>([1]);
  const [dragThumbIdx, setDragThumbIdx] = useState<number | null>(null);
  const [dragOverThumbIdx, setDragOverThumbIdx] = useState<number | null>(null);
  const [dragFileIdx, setDragFileIdx] = useState<number | null>(null);
  const [dragOverFileIdx, setDragOverFileIdx] = useState<number | null>(null);

  // Interactive Edit PDF: Text Annotations, Signature Canvas, Target Page & Redaction Blackout Boxes
  const [targetPage, setTargetPage] = useState<number>(1);
  const [editCanvasClickMode, setEditCanvasClickMode] = useState<'text' | 'signature' | 'redact'>('text');
  const [textAnnotations, setTextAnnotations] = useState<PdfTextAnnotation[]>([]);
  const [activeTextId, setActiveTextId] = useState<string | null>(null);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [signatureDataUrl, setSignatureDataUrl] = useState<string>('');
  const [signaturePage, setSignaturePage] = useState<number>(1);
  const [signaturePlaced, setSignaturePlaced] = useState<boolean>(false);
  const [sigX, setSigX] = useState<number>(220);
  const [sigY, setSigY] = useState<number>(100);
  const [sigWidth, setSigWidth] = useState<number>(150);
  const [sigHeight, setSigHeight] = useState<number>(55);
  const [redactionList, setRedactionList] = useState<PdfRedactionBox[]>([]);
  const [activeRedactId, setActiveRedactId] = useState<string | null>(null);
  const [redactBoxWidth, setRedactBoxWidth] = useState<number>(140);
  const [redactBoxHeight, setRedactBoxHeight] = useState<number>(22);
  const sigCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawingSig, setIsDrawingSig] = useState<boolean>(false);
  const editPageSurfaceRef = useRef<HTMLDivElement | null>(null);
  const [editCanvasMetrics, setEditCanvasMetrics] = useState<{ width: number; height: number }>({ width: 0, height: 0 });
  const suppressNextCanvasClickRef = useRef<boolean>(false);
  const [dragCanvasState, setDragCanvasState] = useState<{
    kind: 'text' | 'signature' | 'redact';
    id?: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    pdfW: number;
    pdfH: number;
    moved: boolean;
  } | null>(null);

  // Interactive Crop PDF: Draggable handles / selection box synchronized with cropTop/Bottom/Left/Right
  type CropDragHandle = 'move' | 'n' | 's' | 'w' | 'e' | 'nw' | 'ne' | 'sw' | 'se' | 'draw';
  const cropSurfaceRef = useRef<HTMLDivElement | null>(null);
  const [dragCropState, setDragCropState] = useState<{
    handle: CropDragHandle;
    startClientX: number;
    startClientY: number;
    anchorXPt: number;
    anchorYPt: number;
    origTop: number;
    origBottom: number;
    origLeft: number;
    origRight: number;
    pdfW: number;
    pdfH: number;
  } | null>(null);

  // Multi-Step PDF Pipeline state
  const [pipelineSteps, setPipelineSteps] = useState<string[]>(['MERGE', 'COMPRESS', 'WATERMARK', 'PAGE_NUMBERS']);
  const [pipelinePreviewFileIdx, setPipelinePreviewFileIdx] = useState<number>(0);

  // Merge PDF per-file page count metadata
  const [mergeFilePageCounts, setMergeFilePageCounts] = useState<Record<string, number | null>>({});
  const [loadingMergePageKeys, setLoadingMergePageKeys] = useState<Record<string, boolean>>({});
  const mergeFetchInFlightRef = useRef<Set<string>>(new Set());
  const activeToolIdRef = useRef<string>(tool.id);
  activeToolIdRef.current = tool.id;

  const getCompressionTier = (pct: number): LevelTier => getTierFromBounds(pct, 35, 65);
  const computedImageQuality = Number((0.95 - (imageCompressPercent / 100) * 0.8).toFixed(2));

  const formatFileSize = (bytes: number): string => {
    if (!bytes || bytes <= 0) return '0 B';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const clearSigCanvas = () => {
    const canvas = sigCanvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    }
    setSignatureDataUrl('');
    setSignaturePlaced(false);
  };

  const resetEditPdfState = () => {
    setTextAnnotations([]);
    setActiveTextId(null);
    setEditingTextId(null);
    setCustomText('');
    setSignaturePage(1);
    setActiveRedactId(null);
    setRedactionList([]);
    setTargetPage(1);
    clearSigCanvas();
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
    setThumbnails([]);
    setOrganizedPages([]);
    setSelectedThumbPages([1]);
    setDragThumbIdx(null);
    setDragOverThumbIdx(null);
    setDragFileIdx(null);
    setDragOverFileIdx(null);
    setPipelinePreviewFileIdx(0);
    setMergeFilePageCounts({});
    setLoadingMergePageKeys({});
    mergeFetchInFlightRef.current.clear();
    setDegrees(toolId === 'organize-pdf' || toolId === 'pipeline' ? 0 : 90);
    setCropTop(36);
    setCropBottom(36);
    setCropLeft(36);
    setCropRight(36);
    setWatermarkXPercent(50);
    setWatermarkYPercent(50);
    setWatermarkAngle(45);
    setWatermarkColor('#9ca3af');
    setWatermarkCropEnabled(false);
    resetEditPdfState();
  }, [toolId]);

  // Drag-to-move window pointer listeners for Interactive Watermark positioning
  useEffect(() => {
    if (!dragWatermarkState) return;
    const handlePointerMove = (ev: PointerEvent) => {
      const surface = cropSurfaceRef.current;
      if (!surface) return;
      const rect = surface.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const dxPct = ((ev.clientX - dragWatermarkState.startClientX) / (rect.width * dragWatermarkState.widthScale)) * 100;
      const dyPct = -((ev.clientY - dragWatermarkState.startClientY) / (rect.height * dragWatermarkState.heightScale)) * 100;
      setWatermarkXPercent(Math.max(5, Math.min(95, Math.round(dragWatermarkState.origXPercent + dxPct))));
      setWatermarkYPercent(Math.max(5, Math.min(95, Math.round(dragWatermarkState.origYPercent + dyPct))));
    };
    const handlePointerUp = () => setDragWatermarkState(null);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [dragWatermarkState]);

  // Drag-to-resize / drag-to-move / drag-to-draw Crop PDF frame window listeners
  useEffect(() => {
    if (!dragCropState) return;
    const minKeptPt = 55;
    const handlePointerMove = (ev: PointerEvent) => {
      const surface = cropSurfaceRef.current;
      if (!surface) return;
      const rect = surface.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const { handle, pdfW, pdfH, origTop, origBottom, origLeft, origRight } = dragCropState;
      const dxPt = ((ev.clientX - dragCropState.startClientX) / rect.width) * pdfW;
      const dyPt = ((ev.clientY - dragCropState.startClientY) / rect.height) * pdfH;

      let nextLeft = origLeft;
      let nextRight = origRight;
      let nextTop = origTop;
      let nextBottom = origBottom;

      if (handle === 'draw') {
        const curX = Math.max(0, Math.min(pdfW, ((ev.clientX - rect.left) / rect.width) * pdfW));
        const curY = Math.max(0, Math.min(pdfH, ((ev.clientY - rect.top) / rect.height) * pdfH));
        let minX = Math.min(dragCropState.anchorXPt, curX);
        let maxX = Math.max(dragCropState.anchorXPt, curX);
        let minY = Math.min(dragCropState.anchorYPt, curY);
        let maxY = Math.max(dragCropState.anchorYPt, curY);
        if (maxX - minX < minKeptPt) {
          maxX = Math.min(pdfW, minX + minKeptPt);
          minX = Math.max(0, maxX - minKeptPt);
        }
        if (maxY - minY < minKeptPt) {
          maxY = Math.min(pdfH, minY + minKeptPt);
          minY = Math.max(0, maxY - minKeptPt);
        }
        nextLeft = minX;
        nextRight = pdfW - maxX;
        nextTop = minY;
        nextBottom = pdfH - maxY;
      } else if (handle === 'move') {
        const keptW = Math.max(minKeptPt, pdfW - origLeft - origRight);
        const keptH = Math.max(minKeptPt, pdfH - origTop - origBottom);
        const maxLeft = Math.max(0, pdfW - keptW);
        const maxTop = Math.max(0, pdfH - keptH);
        nextLeft = Math.max(0, Math.min(maxLeft, origLeft + dxPt));
        nextRight = Math.max(0, pdfW - nextLeft - keptW);
        nextTop = Math.max(0, Math.min(maxTop, origTop + dyPt));
        nextBottom = Math.max(0, pdfH - nextTop - keptH);
      } else {
        if (handle.includes('w')) {
          nextLeft = Math.max(0, Math.min(pdfW - origRight - minKeptPt, origLeft + dxPt));
        }
        if (handle.includes('e')) {
          nextRight = Math.max(0, Math.min(pdfW - nextLeft - minKeptPt, origRight - dxPt));
        }
        if (handle.includes('n')) {
          nextTop = Math.max(0, Math.min(pdfH - origBottom - minKeptPt, origTop + dyPt));
        }
        if (handle.includes('s')) {
          nextBottom = Math.max(0, Math.min(pdfH - nextTop - minKeptPt, origBottom - dyPt));
        }
      }

      setCropLeft(Math.round(nextLeft));
      setCropRight(Math.round(nextRight));
      setCropTop(Math.round(nextTop));
      setCropBottom(Math.round(nextBottom));
    };

    const handlePointerUp = () => setDragCropState(null);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [dragCropState]);

  // Measure rendered Edit PDF / Watermark / Pipeline preview surface dimensions so overlays scale 1:1 with PDF pts
  useEffect(() => {
    const el =
      tool.id === 'watermark' || tool.id === 'pipeline' ? cropSurfaceRef.current : editPageSurfaceRef.current;
    if (!el || (tool.id !== 'edit-pdf' && tool.id !== 'watermark' && tool.id !== 'pipeline')) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setEditCanvasMetrics({ width: rect.width, height: rect.height });
      }
    };
    updateSize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateSize) : null;
    ro?.observe(el);
    window.addEventListener('resize', updateSize);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', updateSize);
    };
  }, [tool.id, thumbnails, targetPage, watermarkCropEnabled, pipelinePreviewFileIdx]);

  // Drag-to-move window pointer listeners for Edit PDF canvas overlays (text, signature, redaction)
  useEffect(() => {
    if (!dragCanvasState) return;
    const handlePointerMove = (ev: PointerEvent) => {
      const surface = editPageSurfaceRef.current;
      if (!surface) return;
      const rect = surface.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const deltaPxX = ev.clientX - dragCanvasState.startClientX;
      const deltaPxY = ev.clientY - dragCanvasState.startClientY;
      if (!dragCanvasState.moved && Math.hypot(deltaPxX, deltaPxY) > 3) {
        dragCanvasState.moved = true;
      }

      const dxPt = (deltaPxX / rect.width) * dragCanvasState.pdfW;
      const dyPt = -(deltaPxY / rect.height) * dragCanvasState.pdfH;

      if (dragCanvasState.kind === 'text' && dragCanvasState.id) {
        const nextX = Math.max(0, Math.min(Math.round(dragCanvasState.origX + dxPt), dragCanvasState.pdfW - 24));
        const nextY = Math.max(8, Math.min(Math.round(dragCanvasState.origY + dyPt), dragCanvasState.pdfH - 8));
        setTextAnnotations((prev) =>
          prev.map((ann) => (ann.id === dragCanvasState.id ? { ...ann, x: nextX, y: nextY } : ann))
        );
        setXPos(nextX);
        setYPos(nextY);
      } else if (dragCanvasState.kind === 'signature') {
        const nextX = Math.max(0, Math.min(Math.round(dragCanvasState.origX + dxPt), Math.max(0, dragCanvasState.pdfW - sigWidth)));
        const nextY = Math.max(0, Math.min(Math.round(dragCanvasState.origY + dyPt), Math.max(0, dragCanvasState.pdfH - sigHeight)));
        setSigX(nextX);
        setSigY(nextY);
      } else if (dragCanvasState.kind === 'redact' && dragCanvasState.id) {
        setRedactionList((prev) =>
          prev.map((box) => {
            if (box.id !== dragCanvasState.id) return box;
            const nextX = Math.max(0, Math.min(Math.round(dragCanvasState.origX + dxPt), Math.max(0, dragCanvasState.pdfW - box.w)));
            const nextY = Math.max(0, Math.min(Math.round(dragCanvasState.origY + dyPt), Math.max(0, dragCanvasState.pdfH - box.h)));
            return { ...box, x: nextX, y: nextY };
          })
        );
      }
    };

    const handlePointerUp = () => {
      if (dragCanvasState.moved) {
        suppressNextCanvasClickRef.current = true;
        setTimeout(() => {
          suppressNextCanvasClickRef.current = false;
        }, 60);
      }
      setDragCanvasState(null);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [dragCanvasState, sigWidth, sigHeight]);

  // Automatically fetch interactive page thumbnails when a PDF (or image in Pipeline) file is loaded
  useEffect(() => {
    const needsThumbs = [
      'split',
      'rotate',
      'delete-pages',
      'extract-pages',
      'organize-pdf',
      'edit-pdf',
      'crop-pdf',
      'crop',
      'watermark',
      'pipeline',
    ].includes(tool.id);
    if (!needsThumbs || files.length === 0) {
      setThumbnails([]);
      return;
    }

    const safeIdx = tool.id === 'pipeline' ? Math.min(pipelinePreviewFileIdx, files.length - 1) : 0;
    const targetFile = files[safeIdx];
    const lowerName = targetFile.name.toLowerCase();
    const isPdfFile = lowerName.endsWith('.pdf') || targetFile.type === 'application/pdf';
    const isImgFile = tool.id === 'pipeline' && (targetFile.type.startsWith('image/') || /\.(jpg|jpeg|png|webp|gif|bmp)$/.test(lowerName));

    if (!isPdfFile && !isImgFile) {
      setThumbnails([]);
      return;
    }

    let cancelled = false;
    setLoadingThumbnails(true);

    if (isImgFile) {
      const reader = new FileReader();
      reader.onload = () => {
        if (cancelled) return;
        const dataUrl = String(reader.result || '');
        const img = new Image();
        img.onload = () => {
          if (cancelled) return;
          setThumbnails([
            {
              pageNumber: 1,
              width: img.naturalWidth || 595,
              height: img.naturalHeight || 842,
              rotation: 0,
              thumbnailDataUrl: dataUrl,
            },
          ]);
          setLoadingThumbnails(false);
        };
        img.onerror = () => {
          if (!cancelled) {
            setThumbnails([]);
            setLoadingThumbnails(false);
          }
        };
        img.src = dataUrl;
      };
      reader.readAsDataURL(targetFile);
      return () => {
        cancelled = true;
      };
    }

    api
      .previewPdfThumbnails(targetFile, 24)
      .then((res) => {
        if (cancelled) return;
        setThumbnails(res.pages || []);
        const initOrg = (res.pages || []).map((p) => ({ pageNumber: p.pageNumber, extraRotation: 0 }));
        setOrganizedPages(initOrg);
        setPageOrder(initOrg.map((p) => `${p.pageNumber}`).join(','));
        setSelectedThumbPages([1]);
        setPagesInput('1');
        setPageRanges(res.pageCount > 1 ? `1-${Math.min(2, res.pageCount)}` : '1');
      })
      .catch(() => {
        if (!cancelled) setThumbnails([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingThumbnails(false);
      });
    return () => {
      cancelled = true;
    };
  }, [files, tool.id, pipelinePreviewFileIdx]);

  // Fetch accurate per-file page counts for Merge PDF right-sidebar summary
  useEffect(() => {
    if (tool.id !== 'merge' || files.length === 0) return;

    const missing = files.filter((f) => {
      const key = getMergeFileKey(f);
      return !(key in mergeFilePageCounts) && !mergeFetchInFlightRef.current.has(key);
    });
    if (missing.length === 0) return;

    missing.forEach((f) => mergeFetchInFlightRef.current.add(getMergeFileKey(f)));
    setLoadingMergePageKeys((prev) => {
      const next = { ...prev };
      missing.forEach((f) => {
        next[getMergeFileKey(f)] = true;
      });
      return next;
    });

    missing.forEach(async (file) => {
      const key = getMergeFileKey(file);
      let count: number | null = null;
      try {
        if (getStoredToken()) {
          const res = await api.previewPdfThumbnails(file, 0);
          if (typeof res.pageCount === 'number' && res.pageCount > 0) {
            count = res.pageCount;
          }
        }
      } catch {
        // Fallback below if preview endpoint is unavailable or token expired
      }
      if (count === null) {
        count = await estimatePdfPagesClientSide(file);
      }
      mergeFetchInFlightRef.current.delete(key);
      if (activeToolIdRef.current !== 'merge') return;
      setMergeFilePageCounts((prev) => ({ ...prev, [key]: count }));
      setLoadingMergePageKeys((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    });
  }, [tool.id, files, mergeFilePageCounts]);

  // Sync organizedPages array into pageOrder string ("3:90,1:0,2:180")
  const updateOrganizedPages = (next: Array<{ pageNumber: number; extraRotation: number }>) => {
    setOrganizedPages(next);
    const formatted = next
      .map((item) => (item.extraRotation ? `${item.pageNumber}:${item.extraRotation}` : `${item.pageNumber}`))
      .join(',');
    setPageOrder(formatted || '1');
  };

  const toggleThumbPageSelection = (pageNumber: number) => {
    setSelectedThumbPages((prev) => {
      const next = prev.includes(pageNumber) ? prev.filter((p) => p !== pageNumber) : [...prev, pageNumber].sort((a, b) => a - b);
      const safe = next.length > 0 ? next : [pageNumber];
      setPagesInput(safe.join(', '));
      setPageRanges(safe.join(', '));
      return safe;
    });
  };

  // Signature Canvas Drawing Helpers (Pointer Events + CSS-to-Canvas coordinate scaling)
  const getSigCanvasPoint = (canvas: HTMLCanvasElement, clientX: number, clientY: number) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = rect.width > 0 ? canvas.width / rect.width : 1;
    const scaleY = rect.height > 0 ? canvas.height / rect.height : 1;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  };

  const startSigDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.setPointerCapture?.(e.pointerId);
    const pt = getSigCanvasPoint(canvas, e.clientX, e.clientY);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    setIsDrawingSig(true);
  };

  const moveSigDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingSig) return;
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const pt = getSigCanvasPoint(canvas, e.clientX, e.clientY);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  };

  const endSigDraw = (e?: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingSig) return;
    setIsDrawingSig(false);
    const canvas = sigCanvasRef.current;
    if (e && canvas?.hasPointerCapture?.(e.pointerId)) {
      canvas.releasePointerCapture?.(e.pointerId);
    }
    if (canvas) {
      setSignatureDataUrl(canvas.toDataURL('image/png'));
      setSignaturePlaced(true);
      setSignaturePage((prev) => prev || targetPage);
    }
  };

  // Record completed PDF / image / pipeline compression runs for side-by-side comparison
  useEffect(() => {
    const isCompressTool =
      tool.id === 'compress' ||
      tool.id === 'compress-image' ||
      (tool.id === 'pipeline' && pipelineSteps.includes('COMPRESS'));
    if (!isCompressTool || !jobResponse || jobResponse.status !== 'COMPLETED') {
      return;
    }
    const activePct = tool.id === 'compress-image' ? imageCompressPercent : compressionPercent;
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

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const incoming = Array.from(fileList);
    const validFiles = incoming.filter((f) => isAcceptedFileForTool(f, tool.acceptedFormats));
    const rejectedCount = incoming.length - validFiles.length;

    if (validFiles.length === 0) {
      setError(
        `Unsupported file "${incoming[0].name}". ${tool.title} only accepts ${tool.acceptedFormats} files.`
      );
      return;
    }

    if (tool.id === 'unlock') {
      const candidate = validFiles[0];
      setCheckingProtection(true);
      try {
        let encrypted = false;
        if (getStoredToken()) {
          try {
            const probe = await api.checkPdfEncrypted(candidate);
            encrypted = Boolean(probe.encrypted);
          } catch (err: any) {
            if (err?.response?.status === 400 && err?.response?.data?.message) {
              setError(err.response.data.message);
              return;
            }
            // Fallback to binary trailer check if unauthenticated or token expired
            encrypted = await hasPdfEncryptDictionary(candidate);
          }
        } else {
          encrypted = await hasPdfEncryptDictionary(candidate);
        }

        if (!encrypted) {
          setError(
            `"${candidate.name}" is not password protected. Unlock PDF only accepts password-protected PDF files.`
          );
          return;
        }
        setPassword('');
      } finally {
        setCheckingProtection(false);
      }
    }

    if (tool.multiple) {
      setFiles((prev) => [...prev, ...validFiles]);
    } else {
      setFiles([validFiles[0]]);
      if (tool.id === 'edit-pdf') {
        resetEditPdfState();
      }
      if (tool.id === 'crop-pdf' || tool.id === 'crop') {
        setCropTop(36);
        setCropBottom(36);
        setCropLeft(36);
        setCropRight(36);
        setTargetPage(1);
      }
      if (tool.id === 'watermark') {
        setWatermarkXPercent(50);
        setWatermarkYPercent(50);
        setWatermarkAngle(45);
        setWatermarkCropEnabled(false);
        setTargetPage(1);
      }
    }
    setCompressionRuns([]);
    setError(
      rejectedCount > 0
        ? `${rejectedCount} incompatible file${rejectedCount > 1 ? 's were' : ' was'} skipped (${tool.acceptedFormats} only).`
        : null
    );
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

  const reorderList = <T,>(items: T[], fromIdx: number, toIdx: number): T[] => {
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= items.length || toIdx >= items.length) {
      return items;
    }
    const copy = [...items];
    const [moved] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, moved);
    return copy;
  };

  const activeTextAnnotation = textAnnotations.find((a) => a.id === activeTextId) || null;

  const getEffectiveTextAnnotations = (): PdfTextAnnotation[] => {
    const validPlaced = textAnnotations.filter((a) => a.text.trim().length > 0);
    if (!activeTextAnnotation && customText.trim().length > 0) {
      return [
        ...validPlaced,
        {
          id: 'draft',
          page: targetPage,
          text: customText,
          x: xPos,
          y: yPos,
          fontSize: customFontSize,
          color: textColor,
        },
      ];
    }
    return validPlaced;
  };

  const addEditTextAnnotation = (
    page: number,
    x: number,
    y: number,
    initialText: string,
    openInlineEditor: boolean
  ) => {
    const newId = createEditItemId('txt');
    const clampedX = Math.max(0, Math.round(x));
    const clampedY = Math.max(10, Math.round(y));
    const nextAnn: PdfTextAnnotation = {
      id: newId,
      page,
      text: initialText,
      x: clampedX,
      y: clampedY,
      fontSize: customFontSize,
      color: textColor,
    };
    setTextAnnotations((prev) => [...prev, nextAnn]);
    setActiveTextId(newId);
    setXPos(clampedX);
    setYPos(clampedY);
    setEditingTextId(openInlineEditor ? newId : null);
    return newId;
  };

  const updateEditTextAnnotation = (id: string, patch: Partial<PdfTextAnnotation>) => {
    setTextAnnotations((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
    if (patch.x !== undefined) setXPos(patch.x);
    if (patch.y !== undefined) setYPos(patch.y);
    if (patch.fontSize !== undefined) setCustomFontSize(patch.fontSize);
    if (patch.color !== undefined) setTextColor(patch.color);
  };

  const removeEditTextAnnotation = (id: string) => {
    setTextAnnotations((prev) => prev.filter((item) => item.id !== id));
    if (activeTextId === id) setActiveTextId(null);
    if (editingTextId === id) setEditingTextId(null);
  };

  const commitOrPruneEditText = (id: string) => {
    const target = textAnnotations.find((item) => item.id === id);
    if (target && !target.text.trim()) {
      setTextAnnotations((prev) => prev.filter((item) => item.id !== id));
      if (activeTextId === id) setActiveTextId(null);
    }
    setEditingTextId((cur) => (cur === id ? null : cur));
  };

  const getSafeCropMetrics = (pdfW: number, pdfH: number) => {
    const safeLeft = Math.max(0, Math.min(cropLeft, Math.max(0, pdfW - 55)));
    const safeRight = Math.max(0, Math.min(cropRight, Math.max(0, pdfW - safeLeft - 55)));
    const safeTop = Math.max(0, Math.min(cropTop, Math.max(0, pdfH - 55)));
    const safeBottom = Math.max(0, Math.min(cropBottom, Math.max(0, pdfH - safeTop - 55)));
    const keptW = Math.max(0, Math.round(pdfW - safeLeft - safeRight));
    const keptH = Math.max(0, Math.round(pdfH - safeTop - safeBottom));
    return {
      safeLeft,
      safeRight,
      safeTop,
      safeBottom,
      keptW,
      keptH,
      topPct: (safeTop / pdfH) * 100,
      bottomPct: (safeBottom / pdfH) * 100,
      leftPct: (safeLeft / pdfW) * 100,
      rightPct: (safeRight / pdfW) * 100,
    };
  };

  const startCropDrag = (handle: CropDragHandle, pdfW: number, pdfH: number, e: React.PointerEvent<HTMLElement>) => {
    e.stopPropagation();
    e.preventDefault();
    const { safeLeft, safeRight, safeTop, safeBottom } = getSafeCropMetrics(pdfW, pdfH);
    const surface = cropSurfaceRef.current;
    const rect = surface?.getBoundingClientRect();
    const anchorXPt =
      rect && rect.width > 0 ? Math.max(0, Math.min(pdfW, ((e.clientX - rect.left) / rect.width) * pdfW)) : 0;
    const anchorYPt =
      rect && rect.height > 0 ? Math.max(0, Math.min(pdfH, ((e.clientY - rect.top) / rect.height) * pdfH)) : 0;
    setDragCropState({
      handle,
      startClientX: e.clientX,
      startClientY: e.clientY,
      anchorXPt,
      anchorYPt,
      origTop: safeTop,
      origBottom: safeBottom,
      origLeft: safeLeft,
      origRight: safeRight,
      pdfW,
      pdfH,
    });
  };

  const renderCropOverlays = (pdfW: number, pdfH: number) => {
    const { topPct, bottomPct, leftPct, rightPct } = getSafeCropMetrics(pdfW, pdfH);
    const cropHandles: Array<{ id: CropDragHandle; cursor: string; style: React.CSSProperties }> = [
      { id: 'nw', cursor: 'nwse-resize', style: { top: -7, left: -7, width: 14, height: 14, borderRadius: 4 } },
      { id: 'ne', cursor: 'nesw-resize', style: { top: -7, right: -7, width: 14, height: 14, borderRadius: 4 } },
      { id: 'sw', cursor: 'nesw-resize', style: { bottom: -7, left: -7, width: 14, height: 14, borderRadius: 4 } },
      { id: 'se', cursor: 'nwse-resize', style: { bottom: -7, right: -7, width: 14, height: 14, borderRadius: 4 } },
      { id: 'n', cursor: 'ns-resize', style: { top: -5, left: '50%', transform: 'translateX(-50%)', width: 34, height: 10, borderRadius: 99 } },
      { id: 's', cursor: 'ns-resize', style: { bottom: -5, left: '50%', transform: 'translateX(-50%)', width: 34, height: 10, borderRadius: 99 } },
      { id: 'w', cursor: 'ew-resize', style: { left: -5, top: '50%', transform: 'translateY(-50%)', width: 10, height: 34, borderRadius: 99 } },
      { id: 'e', cursor: 'ew-resize', style: { right: -5, top: '50%', transform: 'translateY(-50%)', width: 10, height: 34, borderRadius: 99 } },
    ];
    return (
      <>
        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: `${topPct}%`, backgroundColor: 'rgba(15, 23, 42, 0.45)', pointerEvents: 'none' }} />
        <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: `${bottomPct}%`, backgroundColor: 'rgba(15, 23, 42, 0.45)', pointerEvents: 'none' }} />
        <div style={{ position: 'absolute', top: `${topPct}%`, bottom: `${bottomPct}%`, left: 0, width: `${leftPct}%`, backgroundColor: 'rgba(15, 23, 42, 0.45)', pointerEvents: 'none' }} />
        <div style={{ position: 'absolute', top: `${topPct}%`, bottom: `${bottomPct}%`, right: 0, width: `${rightPct}%`, backgroundColor: 'rgba(15, 23, 42, 0.45)', pointerEvents: 'none' }} />
        <div
          data-testid="crop-frame"
          title="Drag to move crop selection"
          onPointerDown={(e) => startCropDrag('move', pdfW, pdfH, e)}
          style={{
            position: 'absolute',
            top: `${topPct}%`,
            bottom: `${bottomPct}%`,
            left: `${leftPct}%`,
            right: `${rightPct}%`,
            border: '2px solid #dc2626',
            boxShadow: 'inset 0 0 0 1px rgba(255, 255, 255, 0.8)',
            cursor: 'move',
            zIndex: 10,
          }}
        >
          {cropHandles.map((h) => (
            <div
              key={h.id}
              data-crop-handle={h.id}
              title={`Drag ${h.id.toUpperCase()} edge`}
              onPointerDown={(e) => startCropDrag(h.id, pdfW, pdfH, e)}
              style={{
                position: 'absolute',
                backgroundColor: '#dc2626',
                border: '2px solid #ffffff',
                boxShadow: '0 1px 4px rgba(0,0,0,0.35)',
                cursor: h.cursor,
                zIndex: 12,
                ...h.style,
              }}
            />
          ))}
        </div>
      </>
    );
  };

  const setUniformCropMargins = (pt: number) => {
    setCropTop(pt);
    setCropBottom(pt);
    setCropLeft(pt);
    setCropRight(pt);
  };

  const renderCropMarginInputs = () => (
    <>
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
      <div className="d-flex gap-2">
        <button
          type="button"
          className="btn btn-xs btn-outline-secondary py-1 px-2 flex-fill small"
          onClick={() => setUniformCropMargins(0)}
        >
          No Crop (0 pt)
        </button>
        <button
          type="button"
          className="btn btn-xs btn-outline-secondary py-1 px-2 flex-fill small"
          onClick={() => setUniformCropMargins(36)}
        >
          Standard (36 pt)
        </button>
      </div>
      <div className="text-muted small" style={{ fontSize: '0.75rem' }}>
        Drag handles directly on the PDF preview or adjust margin values above (72 pt = 1 in).
      </div>
    </>
  );

  const renderPdfCompressionSection = (rangeId: string) => {
    const activeTier = getCompressionTier(compressionPercent);
    const totalInputBytes = files.reduce((sum, f) => sum + f.size, 0);
    const estCompressedBytes = Math.round(totalInputBytes * (1 - (compressionPercent * 0.72) / 100));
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
      <div className="d-flex flex-column gap-3">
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
          rangeId={rangeId}
          scaleLabels={['Low (10–35%)', 'Medium (40–65%)', 'High (70–90%)']}
          onChange={setCompressionPercent}
        />
        <div className="p-3 bg-white rounded-3 border small">
          <div className="fw-bold text-dark mb-2 d-flex align-items-center gap-1.5">
            <i className="bi bi-bar-chart-line text-success"></i>
            <span>Size Comparison Preview ({files.length} {files.length === 1 ? 'File' : 'Files'})</span>
          </div>
          <div className="d-flex justify-content-between text-muted mb-1">
            <span>Original Input:</span>
            <strong className="text-dark">{formatFileSize(totalInputBytes)}</strong>
          </div>
          <div className="d-flex justify-content-between text-muted">
            <span>Estimated Output:</span>
            <strong className="text-success">~{formatFileSize(estCompressedBytes)}</strong>
          </div>
        </div>
      </div>
    );
  };

  const renderPageNumberControls = () => (
    <div className="d-flex flex-column gap-2.5">
      <div>
        <label className="form-label small fw-bold text-dark mb-1">Page Number Position:</label>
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
        <label className="form-label small fw-bold text-dark mb-1">Page Number Format:</label>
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
  );

  const renderWatermarkStyleControls = (rangeId: string) => {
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
      <div className="d-flex flex-column gap-3">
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
          rangeId={rangeId}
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
        <div>
          <div className="d-flex align-items-center justify-content-between mb-1">
            <label className="form-label small fw-bold text-dark mb-0">Rotation: {watermarkAngle}°</label>
            <div className="btn-group btn-group-sm">
              {[
                { label: '-45°', val: -45 },
                { label: '0°', val: 0 },
                { label: '45°', val: 45 },
              ].map((a) => (
                <button
                  key={a.val}
                  type="button"
                  className={`btn btn-sm py-0 px-2 ${watermarkAngle === a.val ? 'btn-danger' : 'btn-outline-secondary'}`}
                  onClick={() => setWatermarkAngle(a.val)}
                >
                  {a.label}
                </button>
              ))}
            </div>
          </div>
          <input
            type="range"
            className="form-range"
            min={-90}
            max={90}
            step={5}
            value={watermarkAngle}
            onChange={(e) => setWatermarkAngle(parseInt(e.target.value, 10))}
          />
        </div>
        <div className="row g-2 align-items-end">
          <div className="col-6">
            <label className="form-label small fw-bold text-dark mb-1">Watermark Color:</label>
            <input
              type="color"
              className="form-control form-control-sm form-control-color w-100"
              value={watermarkColor}
              onChange={(e) => setWatermarkColor(e.target.value)}
            />
          </div>
          <div className="col-6">
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary w-100"
              onClick={() => {
                setWatermarkXPercent(50);
                setWatermarkYPercent(50);
              }}
            >
              Center ({watermarkXPercent}%, {watermarkYPercent}%)
            </button>
          </div>
        </div>
      </div>
    );
  };

  const isExternalFileDrag = (e: DragEvent<HTMLElement>): boolean => {
    if (
      dragThumbIdx !== null ||
      dragFileIdx !== null ||
      dragCanvasState !== null ||
      dragCropState !== null ||
      dragWatermarkState !== null
    ) {
      return false;
    }
    const types = e.dataTransfer?.types ? Array.from(e.dataTransfer.types) : [];
    return types.includes('Files');
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    if (!isExternalFileDrag(e)) return;
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    if (!isExternalFileDrag(e)) return;
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    if (!isExternalFileDrag(e)) return;
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFiles(e.dataTransfer.files);
    }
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
          xPercent: watermarkXPercent,
          yPercent: watermarkYPercent,
          angle: watermarkAngle,
          color: watermarkColor,
          cropEnabled: watermarkCropEnabled,
          ...(watermarkCropEnabled
            ? {
                top: cropTop,
                bottom: cropBottom,
                left: cropLeft,
                right: cropRight,
              }
            : {}),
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
      case 'edit-pdf': {
        const redactionBoxes = redactionList
          .map((r) => `${r.page},${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.w)},${Math.round(r.h)}`)
          .join(';');
        const effectiveTexts = getEffectiveTextAnnotations();
        const firstText = effectiveTexts[0];
        const includeSig = Boolean(signatureDataUrl && signaturePlaced);
        return {
          text: firstText?.text || undefined,
          x: firstText?.x ?? xPos,
          y: firstText?.y ?? yPos,
          fontSize: firstText?.fontSize ?? customFontSize,
          color: firstText?.color ?? textColor,
          textAnnotations: effectiveTexts.length > 0 ? JSON.stringify(effectiveTexts) : undefined,
          signatureDataUrl: includeSig ? signatureDataUrl : undefined,
          signaturePage: includeSig ? signaturePage : undefined,
          signatureX: sigX,
          signatureY: sigY,
          signatureWidth: sigWidth,
          signatureHeight: sigHeight,
          targetPage,
          redactionBoxes: redactionBoxes || undefined,
        };
      }
      case 'organize-pdf':
        return { pageOrder, degrees };
      case 'pipeline':
        return {
          pipelineSteps: pipelineSteps.join(','),
          compressionLevel: getCompressionTier(compressionPercent),
          compressionPercent,
          watermarkText: watermarkText || 'KUWY VERIFIED',
          watermarkOpacity,
          watermarkFontSize,
          watermarkXPercent,
          watermarkYPercent,
          watermarkAngle,
          watermarkColor,
          pageNumberPosition,
          pageNumberFormat,
          password: password || undefined,
          encryptionBits,
          pageOrder: pageOrder !== '1' ? pageOrder : undefined,
          degrees: pipelineSteps.includes('ROTATE') ? (degrees || 90) : undefined,
        };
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

    if (tool.id === 'pipeline') {
      if (files.length < 2 && pipelineSteps.filter((s) => s !== 'MERGE').length === 0) {
        setError('Enable at least one pipeline transformation stage or upload multiple files to merge.');
        return;
      }
      if (pipelineSteps.includes('PROTECT') && !password.trim()) {
        setError('Please enter an AES encryption password for the Protect stage, or uncheck Protect.');
        return;
      }
    }

    if (tool.id === 'crop-pdf' || tool.id === 'crop' || (tool.id === 'watermark' && watermarkCropEnabled)) {
      if (cropTop < 0 || cropBottom < 0 || cropLeft < 0 || cropRight < 0) {
        setError('Crop margins cannot be negative.');
        return;
      }
      const refPage = thumbnails.find((t) => t.pageNumber === targetPage) || thumbnails[0];
      if (refPage && (refPage.width - cropLeft - cropRight <= 50 || refPage.height - cropTop - cropBottom <= 50)) {
        setError('Crop margins exceed page dimensions (at least 50 pt width and height must remain).');
        return;
      }
    }

    if (tool.id === 'edit-pdf') {
      const effectiveTexts = getEffectiveTextAnnotations();
      const hasSig = Boolean(signatureDataUrl && signaturePlaced);
      if (effectiveTexts.length === 0 && !hasSig && redactionList.length === 0) {
        setError('Add at least one text annotation, signature stamp, or blackout redaction before running Edit PDF.');
        return;
      }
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
    if (tool.id === 'edit-pdf') {
      resetEditPdfState();
    }
    if (tool.id === 'crop-pdf' || tool.id === 'crop') {
      setCropTop(36);
      setCropBottom(36);
      setCropLeft(36);
      setCropRight(36);
      setTargetPage(1);
    }
    if (tool.id === 'watermark') {
      setWatermarkXPercent(50);
      setWatermarkYPercent(50);
      setWatermarkAngle(45);
      setWatermarkColor('#9ca3af');
      setWatermarkCropEnabled(false);
      setTargetPage(1);
    }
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
                    <i className={`bi ${checkingProtection ? 'bi-hourglass-split' : 'bi-cloud-arrow-up-fill'} fs-5`}></i>
                    <span>
                      {checkingProtection ? (
                        'Verifying PDF protection...'
                      ) : (
                        <>
                          Select{' '}
                          {tool.id === 'word-to-pdf'
                            ? 'WORD'
                            : tool.id === 'images-to-pdf' || tool.id === 'compress-image' || tool.id === 'image-to-text'
                              ? 'IMAGE'
                              : tool.id === 'html-to-pdf'
                                ? 'HTML'
                                : tool.id === 'unlock'
                                  ? 'Protected PDF'
                                  : 'PDF'}{' '}
                          {tool.multiple ? 'Files' : 'File'}
                        </>
                      )}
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
                          : tool.id === 'unlock'
                            ? 'password-protected PDF'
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

                {/* File Specs & Batch Pill Bar */}
                <div className="d-flex justify-content-center align-items-center gap-2 flex-wrap mt-2">
                  <span className="workspace-specs-pill">
                    <i className="bi bi-file-earmark-check text-primary"></i>
                    Formats: {tool.acceptedFormats.replace(/\./g, ' ').toUpperCase()}
                  </span>
                  <span className="workspace-specs-pill">
                    <i className="bi bi-hdd-network text-success"></i>
                    Max 50 MB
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

              {error && (
                <div
                  className="alert alert-danger py-2.5 px-3 mt-3 mx-auto small d-flex align-items-center justify-content-between gap-2 shadow-xs rounded-3"
                  style={{ maxWidth: '640px' }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="d-flex align-items-center gap-2">
                    <i className="bi bi-exclamation-triangle-fill text-danger"></i>
                    <span>{error}</span>
                  </div>
                  <button
                    type="button"
                    className="btn-close btn-sm"
                    aria-label="Dismiss error"
                    onClick={() => setError(null)}
                  />
                </div>
              )}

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
                      <div className="fw-bold text-dark small mb-1">Role-Gated Access</div>
                      <div className="text-muted" style={{ fontSize: '0.72rem' }}>
                        Restricted to authenticated @kuwy.in staff accounts.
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
                const canDragFile = tool.multiple && files.length > 1;
                const isDraggedFile = dragFileIdx === idx;
                const isDropFileTarget = dragFileIdx !== null && dragOverFileIdx === idx && dragFileIdx !== idx;

                return (
                  <div
                    key={`${file.name}-${file.size}-${idx}`}
                    className={`kuwy-doc-card ${isDropFileTarget ? 'border-danger border-2 bg-danger-subtle' : ''}`}
                    draggable={canDragFile}
                    style={{
                      cursor: canDragFile ? (isDraggedFile ? 'grabbing' : 'grab') : 'default',
                      opacity: isDraggedFile ? 0.45 : 1,
                      userSelect: 'none',
                      transition: 'transform 0.15s ease, opacity 0.15s ease, border-color 0.15s ease',
                    }}
                    onDragStart={(e) => {
                      if (!canDragFile) return;
                      e.stopPropagation();
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', `file:${idx}`);
                      setDragFileIdx(idx);
                      setDragOverFileIdx(idx);
                    }}
                    onDragEnter={(e) => {
                      if (!canDragFile || dragFileIdx === null) return;
                      e.preventDefault();
                      e.stopPropagation();
                      setDragOverFileIdx(idx);
                    }}
                    onDragOver={(e) => {
                      if (!canDragFile || dragFileIdx === null) return;
                      e.preventDefault();
                      e.stopPropagation();
                      if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
                      if (dragOverFileIdx !== idx) setDragOverFileIdx(idx);
                    }}
                    onDrop={(e) => {
                      if (!canDragFile) return;
                      e.preventDefault();
                      e.stopPropagation();
                      const raw = e.dataTransfer?.getData('text/plain') || '';
                      const fromIdx =
                        dragFileIdx !== null
                          ? dragFileIdx
                          : raw.startsWith('file:')
                            ? parseInt(raw.slice(5), 10)
                            : -1;
                      if (!Number.isNaN(fromIdx) && fromIdx >= 0 && fromIdx !== idx) {
                        setFiles((prev) => reorderList(prev, fromIdx, idx));
                      }
                      setDragFileIdx(null);
                      setDragOverFileIdx(null);
                    }}
                    onDragEnd={() => {
                      setDragFileIdx(null);
                      setDragOverFileIdx(null);
                    }}
                  >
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

            {/* Interactive Visual Page Thumbnails & Edit PDF Canvas */}
            {loadingThumbnails && (
              <div className="mt-4 p-3 bg-white rounded-4 border shadow-xs text-center" style={{ maxWidth: 760 }}>
                <span className="spinner-border spinner-border-sm text-danger me-2"></span>
                <span className="small text-muted fw-semibold">Rendering interactive PDF page thumbnails...</span>
              </div>
            )}

            {!loadingThumbnails &&
              thumbnails.length > 0 &&
              ['split', 'rotate', 'delete-pages', 'extract-pages', 'organize-pdf'].includes(tool.id) && (
                <div className="mt-4 p-3 p-md-4 bg-white rounded-4 border shadow-xs w-100" style={{ maxWidth: 820 }}>
                  <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3 pb-2 border-bottom">
                    <div>
                      <span className="badge bg-danger-subtle text-danger rounded-pill me-2 fw-bold">
                        <i className="bi bi-grid-3x3-gap-fill me-1"></i> Interactive Page Thumbnails
                      </span>
                      <span className="small text-muted">
                        {tool.id === 'organize-pdf'
                          ? 'Drag & drop any page card (or use arrows) to reorder pages, rotate individual pages, or remove unwanted pages.'
                          : 'Click any page thumbnail to select/deselect it for your operation.'}
                      </span>
                    </div>
                    {tool.id === 'organize-pdf' && (
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-secondary rounded-pill px-3 py-1 fw-semibold"
                        onClick={() =>
                          updateOrganizedPages(
                            thumbnails.map((p) => ({ pageNumber: p.pageNumber, extraRotation: 0 }))
                          )
                        }
                      >
                        Reset Order
                      </button>
                    )}
                  </div>

                  {tool.id === 'organize-pdf' ? (
                    <div className="row g-3">
                      {organizedPages.map((entry, idx) => {
                        const meta = thumbnails.find((t) => t.pageNumber === entry.pageNumber);
                        if (!meta) return null;
                        const isDraggingThis = dragThumbIdx === idx;
                        const isDropTarget = dragThumbIdx !== null && dragOverThumbIdx === idx && dragThumbIdx !== idx;
                        return (
                          <div
                            key={`${entry.pageNumber}-${idx}`}
                            className="col-6 col-sm-4 col-md-3"
                          >
                            <div
                              draggable
                              onDragStart={(e) => {
                                e.stopPropagation();
                                e.dataTransfer.effectAllowed = 'move';
                                e.dataTransfer.setData('text/plain', `thumb:${idx}`);
                                setDragThumbIdx(idx);
                                setDragOverThumbIdx(idx);
                              }}
                              onDragEnter={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                if (dragThumbIdx !== null && dragOverThumbIdx !== idx) {
                                  setDragOverThumbIdx(idx);
                                }
                              }}
                              onDragOver={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
                                if (dragThumbIdx !== null && dragOverThumbIdx !== idx) {
                                  setDragOverThumbIdx(idx);
                                }
                              }}
                              onDragLeave={(e) => {
                                if (!e.currentTarget.contains(e.relatedTarget as Node) && dragOverThumbIdx === idx) {
                                  setDragOverThumbIdx(null);
                                }
                              }}
                              onDrop={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                const raw = e.dataTransfer?.getData('text/plain') || '';
                                const fromIdx =
                                  dragThumbIdx !== null
                                    ? dragThumbIdx
                                    : raw.startsWith('thumb:')
                                      ? parseInt(raw.slice(6), 10)
                                      : -1;
                                if (!Number.isNaN(fromIdx) && fromIdx >= 0 && fromIdx !== idx) {
                                  updateOrganizedPages(reorderList(organizedPages, fromIdx, idx));
                                }
                                setDragThumbIdx(null);
                                setDragOverThumbIdx(null);
                              }}
                              onDragEnd={() => {
                                setDragThumbIdx(null);
                                setDragOverThumbIdx(null);
                              }}
                              className={`border rounded-3 p-2 text-center position-relative h-100 shadow-xs ${isDropTarget
                                ? 'border-danger border-2 bg-danger-subtle'
                                : isDraggingThis
                                  ? 'border-primary bg-light'
                                  : 'bg-light'
                                }`}
                              style={{
                                cursor: isDraggingThis ? 'grabbing' : 'grab',
                                opacity: isDraggingThis ? 0.45 : 1,
                                userSelect: 'none',
                                transition: 'transform 0.15s ease, opacity 0.15s ease, border-color 0.15s ease',
                              }}
                            >
                              <div className="d-flex align-items-center justify-content-between mb-1">
                                <span className="badge bg-dark rounded-pill d-inline-flex align-items-center gap-1" style={{ fontSize: '0.68rem' }}>
                                  <i className="bi bi-grip-vertical opacity-75"></i>
                                  <span>Page {entry.pageNumber}</span>
                                </span>
                                {entry.extraRotation > 0 && (
                                  <span className="badge bg-danger rounded-pill" style={{ fontSize: '0.65rem' }}>
                                    +{entry.extraRotation}°
                                  </span>
                                )}
                              </div>
                              <div
                                className="bg-white border rounded-2 overflow-hidden d-flex align-items-center justify-content-center mx-auto mb-2"
                                style={{ height: 130 }}
                              >
                                <img
                                  src={meta.thumbnailDataUrl}
                                  alt={`Page ${entry.pageNumber}`}
                                  draggable={false}
                                  style={{
                                    maxHeight: '100%',
                                    maxWidth: '100%',
                                    pointerEvents: 'none',
                                    userSelect: 'none',
                                    transform: `rotate(${entry.extraRotation}deg)`,
                                    transition: 'transform 0.2s ease',
                                  }}
                                />
                              </div>
                              <div className="d-flex justify-content-center gap-1">
                                <button
                                  type="button"
                                  className="btn btn-sm btn-white border py-1 px-2"
                                  disabled={idx === 0}
                                  title="Move Left"
                                  onMouseDown={(e) => e.stopPropagation()}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    updateOrganizedPages(reorderList(organizedPages, idx, idx - 1));
                                  }}
                                >
                                  <i className="bi bi-arrow-left" style={{ fontSize: '0.7rem' }}></i>
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-white border py-1 px-2 text-primary"
                                  title="Rotate Page +90°"
                                  onMouseDown={(e) => e.stopPropagation()}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    const copy = [...organizedPages];
                                    copy[idx] = {
                                      ...copy[idx],
                                      extraRotation: (copy[idx].extraRotation + 90) % 360,
                                    };
                                    updateOrganizedPages(copy);
                                  }}
                                >
                                  <i className="bi bi-arrow-clockwise" style={{ fontSize: '0.72rem' }}></i>
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-white border py-1 px-2 text-danger"
                                  disabled={organizedPages.length <= 1}
                                  title="Remove Page"
                                  onMouseDown={(e) => e.stopPropagation()}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    const copy = organizedPages.filter((_, i) => i !== idx);
                                    updateOrganizedPages(copy);
                                  }}
                                >
                                  <i className="bi bi-trash" style={{ fontSize: '0.7rem' }}></i>
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-white border py-1 px-2"
                                  disabled={idx === organizedPages.length - 1}
                                  title="Move Right"
                                  onMouseDown={(e) => e.stopPropagation()}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    updateOrganizedPages(reorderList(organizedPages, idx, idx + 1));
                                  }}
                                >
                                  <i className="bi bi-arrow-right" style={{ fontSize: '0.7rem' }}></i>
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="row g-3">
                      {thumbnails.map((meta) => {
                        const isSelected = selectedThumbPages.includes(meta.pageNumber);
                        return (
                          <div key={meta.pageNumber} className="col-6 col-sm-4 col-md-3">
                            <div
                              role="button"
                              tabIndex={0}
                              onClick={() => toggleThumbPageSelection(meta.pageNumber)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') toggleThumbPageSelection(meta.pageNumber);
                              }}
                              className={`rounded-3 p-2 text-center border transition-all h-100 ${isSelected ? 'border-danger bg-danger-subtle shadow-sm' : 'bg-light'
                                }`}
                              style={{ cursor: 'pointer' }}
                            >
                              <div className="d-flex align-items-center justify-content-between mb-1">
                                <span className={`badge rounded-pill ${isSelected ? 'bg-danger' : 'bg-secondary'}`}>
                                  Page {meta.pageNumber}
                                </span>
                                <i
                                  className={`bi ${isSelected ? 'bi-check-circle-fill text-danger' : 'bi-circle text-muted'
                                    }`}
                                ></i>
                              </div>
                              <div
                                className="bg-white border rounded-2 overflow-hidden d-flex align-items-center justify-content-center mx-auto"
                                style={{ height: 130 }}
                              >
                                <img
                                  src={meta.thumbnailDataUrl}
                                  alt={`Page ${meta.pageNumber}`}
                                  draggable={false}
                                  onDragStart={(e) => e.preventDefault()}
                                  style={{
                                    maxHeight: '100%',
                                    maxWidth: '100%',
                                    pointerEvents: 'none',
                                    userSelect: 'none',
                                    transform: tool.id === 'rotate' ? `rotate(${degrees}deg)` : undefined,
                                    transition: 'transform 0.2s ease',
                                  }}
                                />
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

            {/* Interactive Edit PDF Page Canvas (Click/Double-Click to Type, Drag-and-Drop to Move Text, Signature, or Redactions) */}
            {!loadingThumbnails && thumbnails.length > 0 && tool.id === 'edit-pdf' && (() => {
              const activePageMeta =
                thumbnails.find((t) => t.pageNumber === targetPage) || thumbnails[0];
              const pdfW = activePageMeta.width || 595;
              const pdfH = activePageMeta.height || 842;
              const pxPerPt = editCanvasMetrics.height > 0 ? editCanvasMetrics.height / pdfH : 0.72;
              const pageTexts = textAnnotations.filter((ann) => ann.page === activePageMeta.pageNumber);
              const pageRedactions = redactionList.filter((box) => box.page === activePageMeta.pageNumber);

              const handleCanvasSurfaceClick = (e: React.MouseEvent<HTMLDivElement>) => {
                if (suppressNextCanvasClickRef.current) return;
                if (editingTextId !== null) {
                  if (e.detail >= 2) return;
                  commitOrPruneEditText(editingTextId);
                  return;
                }
                const rect = e.currentTarget.getBoundingClientRect();
                if (rect.width <= 0 || rect.height <= 0) return;
                const relX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                const relYFromTop = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
                const calcX = Math.round(relX * pdfW);
                const calcY = Math.round((1 - relYFromTop) * pdfH);

                if (editCanvasClickMode === 'text') {
                  const safeX = Math.max(8, Math.min(calcX, Math.max(8, pdfW - 90)));
                  const safeY = Math.max(12, Math.min(calcY, Math.max(16, pdfH - customFontSize)));
                  if (activeTextId === null && customText.trim().length > 0) {
                    addEditTextAnnotation(activePageMeta.pageNumber, safeX, safeY, customText, false);
                    setCustomText('');
                  } else {
                    addEditTextAnnotation(activePageMeta.pageNumber, safeX, safeY, '', true);
                  }
                } else if (editCanvasClickMode === 'signature') {
                  const nextSigX = Math.max(0, Math.min(Math.round(calcX - sigWidth / 2), Math.max(0, pdfW - sigWidth)));
                  const nextSigY = Math.max(0, Math.min(Math.round(calcY - sigHeight / 2), Math.max(0, pdfH - sigHeight)));
                  setSigX(nextSigX);
                  setSigY(nextSigY);
                  setSignaturePage(activePageMeta.pageNumber);
                  setSignaturePlaced(true);
                } else {
                  const boxW = Math.max(20, Math.min(redactBoxWidth, pdfW));
                  const boxH = Math.max(10, Math.min(redactBoxHeight, pdfH));
                  const nextBoxX = Math.max(0, Math.min(Math.round(calcX - boxW / 2), Math.max(0, pdfW - boxW)));
                  const nextBoxY = Math.max(0, Math.min(Math.round(calcY - boxH / 2), Math.max(0, pdfH - boxH)));
                  const newBoxId = createEditItemId('redact');
                  setRedactionList((prev) => [
                    ...prev,
                    { id: newBoxId, page: activePageMeta.pageNumber, x: nextBoxX, y: nextBoxY, w: boxW, h: boxH },
                  ]);
                  setActiveRedactId(newBoxId);
                }
              };

              return (
                <div className="mt-4 p-3.5 bg-white rounded-4 border shadow-xs w-100" style={{ maxWidth: 820 }}>
                  <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2 pb-2 border-bottom">
                    <div className="d-flex align-items-center gap-2 flex-wrap">
                      <span className="badge bg-danger text-white rounded-pill px-2.5 py-1 fw-bold">
                        <i className="bi bi-cursor-fill me-1"></i> Interactive PDF Canvas
                      </span>
                      <span className="small text-muted">
                        {editCanvasClickMode === 'text' && (
                          <>Click or double-click on the page to type text &bull; Drag any item to move</>
                        )}
                        {editCanvasClickMode === 'signature' && (
                          <>Click on the page to place your E-Signature &bull; Drag to reposition</>
                        )}
                        {editCanvasClickMode === 'redact' && (
                          <>Click on the page to add a Redaction Blackout Box &bull; Drag to reposition</>
                        )}
                      </span>
                    </div>
                    {thumbnails.length > 1 && (
                      <div className="d-flex align-items-center gap-1">
                        <span className="small text-muted me-1">Target Page:</span>
                        <select
                          className="form-select form-select-sm py-0"
                          style={{ width: 95 }}
                          value={targetPage}
                          onChange={(e) => {
                            setEditingTextId(null);
                            setTargetPage(Number(e.target.value));
                          }}
                        >
                          {thumbnails.map((t) => (
                            <option key={t.pageNumber} value={t.pageNumber}>
                              Page {t.pageNumber}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>

                  <div className="btn-group btn-group-sm w-100 mb-3" role="group">
                    <button
                      type="button"
                      className={`btn fw-semibold ${editCanvasClickMode === 'text' ? 'btn-danger' : 'btn-outline-secondary'
                        }`}
                      onClick={() => setEditCanvasClickMode('text')}
                    >
                      <i className="bi bi-fonts me-1"></i> Add / Edit Text ({textAnnotations.length})
                    </button>
                    <button
                      type="button"
                      className={`btn fw-semibold ${editCanvasClickMode === 'signature' ? 'btn-danger' : 'btn-outline-secondary'
                        }`}
                      onClick={() => setEditCanvasClickMode('signature')}
                    >
                      <i className="bi bi-pen me-1"></i> E-Signature {signaturePlaced ? `(P${signaturePage}: ${sigX}, ${sigY})` : ''}
                    </button>
                    <button
                      type="button"
                      className={`btn fw-semibold ${editCanvasClickMode === 'redact' ? 'btn-dark' : 'btn-outline-secondary'
                        }`}
                      onClick={() => setEditCanvasClickMode('redact')}
                    >
                      <i className="bi bi-eraser-fill me-1"></i> Blackout Redaction ({redactionList.length})
                    </button>
                  </div>

                  <div className="text-center bg-light p-3 rounded-3 border">
                    <div
                      ref={editPageSurfaceRef}
                      className="d-inline-block position-relative border shadow-sm bg-white"
                      style={{
                        cursor: editCanvasClickMode === 'text' ? 'text' : 'crosshair',
                        maxWidth: 560,
                        userSelect: 'none',
                        touchAction: 'none',
                      }}
                      onDragStart={(e) => e.preventDefault()}
                      onClick={handleCanvasSurfaceClick}
                      onDoubleClick={(e) => {
                        if (editCanvasClickMode !== 'text') return;
                        if (editingTextId !== null) return;
                        handleCanvasSurfaceClick(e);
                      }}
                    >
                      <img
                        src={activePageMeta.thumbnailDataUrl}
                        alt={`PDF Page ${activePageMeta.pageNumber}`}
                        className="img-fluid d-block"
                        draggable={false}
                        onDragStart={(e) => e.preventDefault()}
                        onLoad={() => {
                          const el = editPageSurfaceRef.current;
                          if (el) {
                            const rect = el.getBoundingClientRect();
                            if (rect.width > 0 && rect.height > 0) {
                              setEditCanvasMetrics({ width: rect.width, height: rect.height });
                            }
                          }
                        }}
                        style={{
                          maxHeight: 520,
                          pointerEvents: 'none',
                          userSelect: 'none',
                        }}
                      />

                      {/* Live Redaction Box Overlays */}
                      {pageRedactions.map((box) => {
                        const isSelected = activeRedactId === box.id;
                        return (
                          <div
                            key={box.id}
                            role="presentation"
                            title="Drag to move blackout redaction"
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              e.preventDefault();
                              setActiveRedactId(box.id);
                              setDragCanvasState({
                                kind: 'redact',
                                id: box.id,
                                startClientX: e.clientX,
                                startClientY: e.clientY,
                                origX: box.x,
                                origY: box.y,
                                pdfW,
                                pdfH,
                                moved: false,
                              });
                            }}
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveRedactId(box.id);
                            }}
                            style={{
                              position: 'absolute',
                              left: `${(box.x / pdfW) * 100}%`,
                              bottom: `${(box.y / pdfH) * 100}%`,
                              width: `${(box.w / pdfW) * 100}%`,
                              height: `${(box.h / pdfH) * 100}%`,
                              backgroundColor: 'rgba(15, 23, 42, 0.92)',
                              border: isSelected ? '2px solid #ef4444' : '1px solid rgba(255,255,255,0.45)',
                              cursor: 'move',
                              zIndex: 12,
                            }}
                          >
                            <button
                              type="button"
                              aria-label="Remove redaction box"
                              className="btn btn-danger p-0 d-flex align-items-center justify-content-center shadow-sm"
                              onPointerDown={(e) => e.stopPropagation()}
                              onClick={(e) => {
                                e.stopPropagation();
                                setRedactionList((prev) => prev.filter((r) => r.id !== box.id));
                                if (activeRedactId === box.id) setActiveRedactId(null);
                              }}
                              style={{
                                position: 'absolute',
                                top: -8,
                                right: -8,
                                width: 18,
                                height: 18,
                                borderRadius: '50%',
                                fontSize: '0.65rem',
                                lineHeight: 1,
                              }}
                            >
                              &times;
                            </button>
                          </div>
                        );
                      })}

                      {/* Live E-Signature Stamp Overlay */}
                      {signaturePlaced && signaturePage === activePageMeta.pageNumber && (
                        <div
                          role="presentation"
                          title="Drag to move E-Signature"
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            e.preventDefault();
                            setDragCanvasState({
                              kind: 'signature',
                              startClientX: e.clientX,
                              startClientY: e.clientY,
                              origX: sigX,
                              origY: sigY,
                              pdfW,
                              pdfH,
                              moved: false,
                            });
                          }}
                          onClick={(e) => e.stopPropagation()}
                          style={{
                            position: 'absolute',
                            left: `${(sigX / pdfW) * 100}%`,
                            bottom: `${(sigY / pdfH) * 100}%`,
                            width: `${(sigWidth / pdfW) * 100}%`,
                            height: `${(sigHeight / pdfH) * 100}%`,
                            border: '1.5px dashed #dc2626',
                            backgroundColor: signatureDataUrl ? 'rgba(255,255,255,0.22)' : 'rgba(254,226,226,0.72)',
                            borderRadius: 4,
                            cursor: 'move',
                            zIndex: 14,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          {signatureDataUrl ? (
                            <img
                              src={signatureDataUrl}
                              alt="Signature preview"
                              draggable={false}
                              onDragStart={(e) => e.preventDefault()}
                              style={{
                                width: '100%',
                                height: '100%',
                                objectFit: 'contain',
                                pointerEvents: 'none',
                                userSelect: 'none',
                              }}
                            />
                          ) : (
                            <span className="text-danger fw-semibold px-1" style={{ fontSize: '0.68rem' }}>
                              Draw signature on right &rarr;
                            </span>
                          )}
                          <button
                            type="button"
                            aria-label="Remove signature placement"
                            className="btn btn-danger p-0 d-flex align-items-center justify-content-center shadow-sm"
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSignaturePlaced(false);
                            }}
                            style={{
                              position: 'absolute',
                              top: -8,
                              right: -8,
                              width: 18,
                              height: 18,
                              borderRadius: '50%',
                              fontSize: '0.65rem',
                              lineHeight: 1,
                            }}
                          >
                            &times;
                          </button>
                        </div>
                      )}

                      {/* Live Text Annotation Overlays (Click/Double-Click to Edit Inline, Drag to Move) */}
                      {pageTexts.map((ann) => {
                        const isSelected = activeTextId === ann.id;
                        const isEditing = editingTextId === ann.id;
                        const topPct = Math.max(0, Math.min(95, ((pdfH - ann.y - ann.fontSize * 0.88) / pdfH) * 100));
                        const leftPct = Math.max(0, Math.min(92, (ann.x / pdfW) * 100));
                        const fontPx = Math.max(9, ann.fontSize * pxPerPt);

                        return (
                          <div
                            key={ann.id}
                            role="presentation"
                            style={{
                              position: 'absolute',
                              left: `${leftPct}%`,
                              top: `${topPct}%`,
                              zIndex: isEditing ? 30 : isSelected ? 22 : 16,
                              maxWidth: `${Math.max(18, 98 - leftPct)}%`,
                              textAlign: 'left',
                            }}
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveTextId(ann.id);
                              setXPos(ann.x);
                              setYPos(ann.y);
                              setCustomFontSize(ann.fontSize);
                              setTextColor(ann.color);
                            }}
                            onDoubleClick={(e) => {
                              e.stopPropagation();
                              setActiveTextId(ann.id);
                              setEditingTextId(ann.id);
                            }}
                          >
                            {isEditing ? (
                              <textarea
                                autoFocus
                                rows={Math.max(1, Math.min(5, (ann.text || '').split('\n').length))}
                                value={ann.text}
                                placeholder="Type text here..."
                                className="shadow-sm"
                                onClick={(e) => e.stopPropagation()}
                                onPointerDown={(e) => e.stopPropagation()}
                                onChange={(e) => updateEditTextAnnotation(ann.id, { text: e.target.value })}
                                onKeyDown={(e) => {
                                  if (e.key === 'Escape') {
                                    e.stopPropagation();
                                    commitOrPruneEditText(ann.id);
                                  } else if (e.key === 'Enter' && !e.shiftKey) {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    commitOrPruneEditText(ann.id);
                                  }
                                }}
                                onBlur={() => commitOrPruneEditText(ann.id)}
                                style={{
                                  fontFamily: 'Helvetica, Arial, sans-serif',
                                  fontWeight: 700,
                                  fontSize: `${fontPx}px`,
                                  lineHeight: 1.25,
                                  color: ann.color,
                                  backgroundColor: 'rgba(255, 255, 255, 0.94)',
                                  border: '1.5px solid #dc2626',
                                  borderRadius: 4,
                                  padding: '2px 5px',
                                  minWidth: 130,
                                  outline: 'none',
                                  resize: 'both',
                                }}
                              />
                            ) : (
                              <div
                                title="Drag to move • Double-click to edit text"
                                onPointerDown={(e) => {
                                  e.stopPropagation();
                                  e.preventDefault();
                                  setActiveTextId(ann.id);
                                  setXPos(ann.x);
                                  setYPos(ann.y);
                                  setCustomFontSize(ann.fontSize);
                                  setTextColor(ann.color);
                                  setDragCanvasState({
                                    kind: 'text',
                                    id: ann.id,
                                    startClientX: e.clientX,
                                    startClientY: e.clientY,
                                    origX: ann.x,
                                    origY: ann.y,
                                    pdfW,
                                    pdfH,
                                    moved: false,
                                  });
                                }}
                                style={{
                                  fontFamily: 'Helvetica, Arial, sans-serif',
                                  fontWeight: 700,
                                  fontSize: `${fontPx}px`,
                                  lineHeight: 1.25,
                                  color: ann.color,
                                  whiteSpace: 'pre-wrap',
                                  cursor: 'move',
                                  padding: '1px 4px',
                                  borderRadius: 4,
                                  backgroundColor: isSelected ? 'rgba(255, 255, 255, 0.85)' : 'rgba(255, 255, 255, 0.55)',
                                  border: isSelected ? '1.5px solid #dc2626' : '1px dashed rgba(59, 130, 246, 0.65)',
                                  boxShadow: isSelected ? '0 2px 6px rgba(0,0,0,0.12)' : undefined,
                                }}
                              >
                                {ann.text || <span className="text-muted fst-italic">Empty text</span>}
                                {isSelected && (
                                  <span
                                    className="d-inline-flex align-items-center gap-1 shadow-sm bg-dark text-white rounded-pill px-1.5 py-0.5"
                                    style={{
                                      position: 'absolute',
                                      top: -22,
                                      left: 0,
                                      fontSize: '0.62rem',
                                      lineHeight: 1.2,
                                      whiteSpace: 'nowrap',
                                    }}
                                  >
                                    <button
                                      type="button"
                                      className="btn btn-link text-white p-0 text-decoration-none"
                                      style={{ fontSize: '0.62rem' }}
                                      onPointerDown={(e) => e.stopPropagation()}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setEditingTextId(ann.id);
                                      }}
                                      title="Edit text"
                                    >
                                      <i className="bi bi-pencil-fill me-0.5"></i>Edit
                                    </button>
                                    <span className="opacity-50">|</span>
                                    <button
                                      type="button"
                                      className="btn btn-link text-danger p-0 text-decoration-none fw-bold"
                                      style={{ fontSize: '0.68rem' }}
                                      onPointerDown={(e) => e.stopPropagation()}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        removeEditTextAnnotation(ann.id);
                                      }}
                                      title="Delete text box"
                                    >
                                      &times;
                                    </button>
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                    <div className="small text-muted mt-2">
                      Page dimensions: {pdfW} &times; {pdfH} pt
                      {activeTextAnnotation
                        ? ` • Selected Text: (${activeTextAnnotation.x}, ${activeTextAnnotation.y})`
                        : ` • Click PDF to add text`}
                      {signaturePlaced ? ` • Signature (P${signaturePage}): (${sigX}, ${sigY})` : ''}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Interactive Crop PDF Visual Preview & Drag-and-Drop Crop Frame */}
            {!loadingThumbnails && thumbnails.length > 0 && (tool.id === 'crop-pdf' || tool.id === 'crop') && (() => {
              const activePageMeta = thumbnails.find((t) => t.pageNumber === targetPage) || thumbnails[0];
              const pdfW = activePageMeta.width || 595;
              const pdfH = activePageMeta.height || 842;
              const { keptW, keptH } = getSafeCropMetrics(pdfW, pdfH);

              return (
                <div className="mt-4 p-3.5 bg-white rounded-4 border shadow-xs w-100" style={{ maxWidth: 820 }}>
                  <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3 pb-2 border-bottom">
                    <div className="d-flex align-items-center gap-2 flex-wrap">
                      <span className="badge bg-danger text-white rounded-pill px-2.5 py-1 fw-bold">
                        <i className="bi bi-crop me-1"></i> Interactive Crop Preview
                      </span>
                      <span className="small text-muted">
                        Drag edges/corners to adjust crop, drag box to move, or drag anywhere to draw a new crop area.
                      </span>
                    </div>
                    <div className="d-flex align-items-center gap-2">
                      {thumbnails.length > 1 && (
                        <div className="d-flex align-items-center gap-1">
                          <span className="small text-muted">Preview Page:</span>
                          <select
                            className="form-select form-select-sm py-0"
                            style={{ width: 95 }}
                            value={targetPage}
                            onChange={(e) => setTargetPage(Number(e.target.value))}
                          >
                            {thumbnails.map((t) => (
                              <option key={t.pageNumber} value={t.pageNumber}>
                                Page {t.pageNumber}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-secondary py-0.5 px-2.5 rounded-pill fw-semibold"
                        onClick={() => setUniformCropMargins(0)}
                      >
                        Reset (0 pt)
                      </button>
                    </div>
                  </div>

                  <div className="text-center bg-light p-3 rounded-3 border">
                    <div
                      ref={cropSurfaceRef}
                      className="d-inline-block position-relative border shadow-sm bg-white"
                      style={{
                        cursor: 'crosshair',
                        maxWidth: 560,
                        userSelect: 'none',
                        touchAction: 'none',
                      }}
                      onDragStart={(e) => e.preventDefault()}
                      onPointerDown={(e) => startCropDrag('draw', pdfW, pdfH, e)}
                    >
                      <img
                        src={activePageMeta.thumbnailDataUrl}
                        alt={`Crop Preview Page ${activePageMeta.pageNumber}`}
                        className="img-fluid d-block"
                        draggable={false}
                        onDragStart={(e) => e.preventDefault()}
                        style={{
                          maxHeight: 520,
                          pointerEvents: 'none',
                          userSelect: 'none',
                        }}
                      />
                      {renderCropOverlays(pdfW, pdfH)}
                    </div>

                    <div className="small text-muted mt-2">
                      Original: <code>{pdfW} &times; {pdfH} pt</code> &bull; Kept Crop Area:{' '}
                      <code>{keptW} &times; {keptH} pt</code> &bull; Margins (T/B/L/R):{' '}
                      <code>{cropTop}/{cropBottom}/{cropLeft}/{cropRight} pt</code>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Interactive Add Watermark Visual Preview + Drag-and-Drop Positioning & Optional Crop Frame */}
            {!loadingThumbnails && thumbnails.length > 0 && tool.id === 'watermark' && (() => {
              const activePageMeta = thumbnails.find((t) => t.pageNumber === targetPage) || thumbnails[0];
              const pdfW = activePageMeta.width || 595;
              const pdfH = activePageMeta.height || 842;
              const pxPerPt = editCanvasMetrics.height > 0 ? editCanvasMetrics.height / pdfH : 0.62;
              const cropMetrics = getSafeCropMetrics(pdfW, pdfH);
              const widthScale = watermarkCropEnabled ? cropMetrics.keptW / pdfW : 1;
              const heightScale = watermarkCropEnabled ? cropMetrics.keptH / pdfH : 1;
              const wmLeftPct = watermarkCropEnabled
                ? cropMetrics.leftPct + (100 - cropMetrics.leftPct - cropMetrics.rightPct) * (watermarkXPercent / 100)
                : watermarkXPercent;
              const wmBottomPct = watermarkCropEnabled
                ? cropMetrics.bottomPct + (100 - cropMetrics.topPct - cropMetrics.bottomPct) * (watermarkYPercent / 100)
                : watermarkYPercent;
              const scaledFontPx = Math.max(10, watermarkFontSize * pxPerPt);

              return (
                <div className="mt-4 p-3.5 bg-white rounded-4 border shadow-xs w-100" style={{ maxWidth: 820 }}>
                  <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3 pb-2 border-bottom">
                    <div className="d-flex align-items-center gap-2 flex-wrap">
                      <span className="badge bg-danger text-white rounded-pill px-2.5 py-1 fw-bold">
                        <i className="bi bi-badge-ad me-1"></i> Interactive Watermark Preview
                      </span>
                      <span className="small text-muted">
                        Drag watermark anywhere on the page{watermarkCropEnabled ? ' • Drag crop handles to trim margins' : ''}.
                      </span>
                    </div>
                    <div className="d-flex align-items-center gap-2 flex-wrap">
                      {thumbnails.length > 1 && (
                        <div className="d-flex align-items-center gap-1">
                          <span className="small text-muted">Page:</span>
                          <select
                            className="form-select form-select-sm py-0"
                            style={{ width: 92 }}
                            value={targetPage}
                            onChange={(e) => setTargetPage(Number(e.target.value))}
                          >
                            {thumbnails.map((t) => (
                              <option key={t.pageNumber} value={t.pageNumber}>
                                Page {t.pageNumber}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                      <button
                        type="button"
                        className={`btn btn-sm py-0.5 px-2.5 rounded-pill fw-semibold ${
                          watermarkCropEnabled ? 'btn-danger' : 'btn-outline-secondary'
                        }`}
                        onClick={() => {
                          const next = !watermarkCropEnabled;
                          setWatermarkCropEnabled(next);
                          if (next && cropTop === 0 && cropBottom === 0 && cropLeft === 0 && cropRight === 0) {
                            setUniformCropMargins(36);
                          }
                        }}
                      >
                        <i className="bi bi-crop me-1"></i>
                        {watermarkCropEnabled ? 'Crop Frame: ON' : 'Drag & Drop Crop'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-secondary py-0.5 px-2.5 rounded-pill fw-semibold"
                        onClick={() => {
                          setWatermarkXPercent(50);
                          setWatermarkYPercent(50);
                          setWatermarkAngle(45);
                        }}
                      >
                        Center Watermark
                      </button>
                    </div>
                  </div>

                  <div className="text-center bg-light p-3 rounded-3 border">
                    <div
                      ref={cropSurfaceRef}
                      className="d-inline-block position-relative border shadow-sm bg-white"
                      style={{
                        cursor: watermarkCropEnabled ? 'crosshair' : 'default',
                        maxWidth: 560,
                        userSelect: 'none',
                        touchAction: 'none',
                      }}
                      onDragStart={(e) => e.preventDefault()}
                      onPointerDown={(e) => {
                        if (watermarkCropEnabled) {
                          startCropDrag('draw', pdfW, pdfH, e);
                        }
                      }}
                    >
                      <img
                        src={activePageMeta.thumbnailDataUrl}
                        alt={`Watermark Preview Page ${activePageMeta.pageNumber}`}
                        className="img-fluid d-block"
                        draggable={false}
                        onDragStart={(e) => e.preventDefault()}
                        onLoad={() => {
                          const el = cropSurfaceRef.current;
                          if (el) {
                            const rect = el.getBoundingClientRect();
                            if (rect.width > 0 && rect.height > 0) {
                              setEditCanvasMetrics({ width: rect.width, height: rect.height });
                            }
                          }
                        }}
                        style={{
                          maxHeight: 520,
                          pointerEvents: 'none',
                          userSelect: 'none',
                        }}
                      />

                      {watermarkCropEnabled && renderCropOverlays(pdfW, pdfH)}

                      {/* Draggable Live Watermark Stamp */}
                      <div
                        data-testid="watermark-overlay"
                        title="Drag to reposition watermark across the page"
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          e.preventDefault();
                          setDragWatermarkState({
                            startClientX: e.clientX,
                            startClientY: e.clientY,
                            origXPercent: watermarkXPercent,
                            origYPercent: watermarkYPercent,
                            widthScale: Math.max(0.15, widthScale),
                            heightScale: Math.max(0.15, heightScale),
                          });
                        }}
                        style={{
                          position: 'absolute',
                          left: `${wmLeftPct}%`,
                          bottom: `${wmBottomPct}%`,
                          transform: `translate(-50%, 50%) rotate(${-watermarkAngle}deg)`,
                          transformOrigin: 'center center',
                          fontFamily: 'Helvetica, Arial, sans-serif',
                          fontWeight: 800,
                          fontSize: `${scaledFontPx}px`,
                          lineHeight: 1,
                          color: watermarkColor,
                          opacity: watermarkOpacity,
                          whiteSpace: 'nowrap',
                          cursor: dragWatermarkState ? 'grabbing' : 'grab',
                          userSelect: 'none',
                          padding: '4px 10px',
                          borderRadius: 6,
                          border: '1.5px dashed rgba(220, 38, 38, 0.55)',
                          backgroundColor: 'rgba(255, 255, 255, 0.14)',
                          zIndex: 16,
                        }}
                      >
                        {watermarkText.trim() || 'CONFIDENTIAL'}
                      </div>
                    </div>

                    <div className="small text-muted mt-2">
                      Position: <code>({watermarkXPercent}%, {watermarkYPercent}%)</code> &bull; Angle:{' '}
                      <code>{watermarkAngle}°</code> &bull; Size: <code>{watermarkFontSize}pt</code>
                      {watermarkCropEnabled && (
                        <>
                          {' '}
                          &bull; Cropped Area: <code>{cropMetrics.keptW} &times; {cropMetrics.keptH} pt</code> (T/B/L/R:{' '}
                          <code>{cropTop}/{cropBottom}/{cropLeft}/{cropRight}</code>)
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Live Multi-Step PDF Pipeline Preview (Merge -> Rotate -> Compress -> Watermark -> Page Numbers -> Protect) */}
            {!loadingThumbnails && thumbnails.length > 0 && tool.id === 'pipeline' && (() => {
              const activePageMeta = thumbnails.find((t) => t.pageNumber === targetPage) || thumbnails[0];
              const activeRot = pipelineSteps.includes('ROTATE') ? (((degrees || 90) % 360 + 360) % 360) : 0;
              const showRotate = activeRot !== 0;
              const rawW = activePageMeta.width || 595;
              const rawH = activePageMeta.height || 842;
              const swapAxes = activeRot === 90 || activeRot === 270;
              const pdfW = swapAxes ? rawH : rawW;
              const pdfH = swapAxes ? rawW : rawH;
              const pxPerPt = editCanvasMetrics.height > 0 ? editCanvasMetrics.height / pdfH : 0.62;
              const scaledWmFontPx = Math.max(10, watermarkFontSize * pxPerPt);
              const activeTier = getCompressionTier(compressionPercent);
              const totalInputBytes = files.reduce((sum, f) => sum + f.size, 0);
              const estCompressedBytes = Math.round(totalInputBytes * (1 - (compressionPercent * 0.72) / 100));
              const showCompress = pipelineSteps.includes('COMPRESS');
              const showWatermark = pipelineSteps.includes('WATERMARK');
              const showPageNumbers = pipelineSteps.includes('PAGE_NUMBERS');
              const showProtect = pipelineSteps.includes('PROTECT');
              const pageNumLabel =
                pageNumberFormat === 'PAGE_X'
                  ? `Page ${activePageMeta.pageNumber}`
                  : `Page ${activePageMeta.pageNumber} of ${thumbnails.length}`;

              const appliedChain: Array<{ label: string; colorClass: string }> = [];
              if (files.length > 1 || pipelineSteps.includes('MERGE')) {
                appliedChain.push({ label: `Merge (${files.length})`, colorClass: 'bg-secondary-subtle text-dark border' });
              }
              if (showRotate) {
                appliedChain.push({ label: `Rotate (${activeRot}°)`, colorClass: 'bg-warning-subtle text-warning-emphasis border border-warning-subtle' });
              }
              if (showCompress) {
                appliedChain.push({ label: `Compress (${activeTier} • ${compressionPercent}%)`, colorClass: 'bg-success-subtle text-success border border-success-subtle' });
              }
              if (showWatermark) {
                appliedChain.push({ label: `Watermark ("${(watermarkText.trim() || 'KUWY VERIFIED').slice(0, 18)}")`, colorClass: 'bg-danger-subtle text-danger border border-danger-subtle' });
              }
              if (showPageNumbers) {
                appliedChain.push({ label: `Page # (${pageNumberPosition.replace('_', ' ')})`, colorClass: 'bg-primary-subtle text-primary border border-primary-subtle' });
              }
              if (showProtect) {
                appliedChain.push({
                  label: password.trim() ? `AES-${encryptionBits} Lock` : 'Protect (Needs Password)',
                  colorClass: password.trim() ? 'bg-dark text-white' : 'bg-warning text-dark',
                });
              }

              return (
                <div className="mt-4 p-3.5 bg-white rounded-4 border shadow-xs w-100" style={{ maxWidth: 820 }}>
                  <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2 pb-2 border-bottom">
                    <div className="d-flex align-items-center gap-2 flex-wrap">
                      <span className="badge text-white rounded-pill px-2.5 py-1 fw-bold" style={{ backgroundColor: tool.color }}>
                        <i className="bi bi-eye-fill me-1"></i> Live Pipeline Preview
                      </span>
                      <span className="small text-muted">
                        Live preview of all active workflow stages{showWatermark ? ' • Drag watermark to reposition' : ''}.
                      </span>
                    </div>
                    <div className="d-flex align-items-center gap-2 flex-wrap">
                      {files.length > 1 && (
                        <select
                          className="form-select form-select-sm py-0"
                          style={{ width: 155 }}
                          value={Math.min(pipelinePreviewFileIdx, files.length - 1)}
                          onChange={(e) => {
                            setPipelinePreviewFileIdx(Number(e.target.value));
                            setTargetPage(1);
                          }}
                          title="Switch previewed file"
                        >
                          {files.map((f, i) => (
                            <option key={`${f.name}-${i}`} value={i}>
                              File #{i + 1}: {f.name.slice(0, 18)}
                            </option>
                          ))}
                        </select>
                      )}
                      {thumbnails.length > 1 && (
                        <select
                          className="form-select form-select-sm py-0"
                          style={{ width: 95 }}
                          value={targetPage}
                          onChange={(e) => setTargetPage(Number(e.target.value))}
                          title="Switch previewed page"
                        >
                          {thumbnails.map((t) => (
                            <option key={t.pageNumber} value={t.pageNumber}>
                              Page {t.pageNumber}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  </div>

                  {/* Active Pipeline Stages Strip */}
                  <div className="d-flex flex-wrap align-items-center gap-1.5 mb-3">
                    {appliedChain.map((item, idx) => (
                      <React.Fragment key={`${item.label}-${idx}`}>
                        {idx > 0 && <i className="bi bi-arrow-right text-muted small"></i>}
                        <span className={`badge rounded-pill py-1 px-2.5 fw-semibold ${item.colorClass}`} style={{ fontSize: '0.7rem' }}>
                          {idx + 1}. {item.label}
                        </span>
                      </React.Fragment>
                    ))}
                  </div>

                  {/* Composite Live Document Preview */}
                  <div className="text-center bg-light p-3 rounded-3 border position-relative">
                    {showProtect && (
                      <div className="mb-2">
                        <span className={`badge rounded-pill py-1 px-2.5 ${password.trim() ? 'bg-dark text-white' : 'bg-warning-subtle text-dark border'}`}>
                          <i className={`bi ${password.trim() ? 'bi-shield-lock-fill text-success' : 'bi-exclamation-circle-fill text-warning'} me-1`}></i>
                          {password.trim()
                            ? `Final PDF Locked with ${encryptionBits}-bit AES Password`
                            : 'Protect Enabled — Enter Encryption Password in Sidebar'}
                        </span>
                      </div>
                    )}

                    <div
                      ref={cropSurfaceRef}
                      className="d-inline-block position-relative border shadow-sm bg-white overflow-hidden"
                      style={{
                        maxWidth: 560,
                        userSelect: 'none',
                        touchAction: 'none',
                      }}
                      onDragStart={(e) => e.preventDefault()}
                    >
                      <RotatedThumbImg
                        src={activePageMeta.thumbnailDataUrl}
                        rotation={activeRot}
                        alt={`Pipeline Preview Page ${activePageMeta.pageNumber}`}
                        className="img-fluid d-block"
                        onImageLoad={() => {
                          const el = cropSurfaceRef.current;
                          if (el) {
                            const rect = el.getBoundingClientRect();
                            if (rect.width > 0 && rect.height > 0) {
                              setEditCanvasMetrics({ width: rect.width, height: rect.height });
                            }
                          }
                        }}
                        style={{
                          maxHeight: 520,
                          pointerEvents: 'none',
                          userSelect: 'none',
                        }}
                      />

                      {/* Live Draggable Watermark Stamp Preview */}
                      {showWatermark && (
                        <div
                          data-testid="watermark-overlay"
                          title="Drag to position pipeline watermark"
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            e.preventDefault();
                            setDragWatermarkState({
                              startClientX: e.clientX,
                              startClientY: e.clientY,
                              origXPercent: watermarkXPercent,
                              origYPercent: watermarkYPercent,
                              widthScale: 1,
                              heightScale: 1,
                            });
                          }}
                          style={{
                            position: 'absolute',
                            left: `${watermarkXPercent}%`,
                            bottom: `${watermarkYPercent}%`,
                            transform: `translate(-50%, 50%) rotate(${-watermarkAngle}deg)`,
                            transformOrigin: 'center center',
                            fontFamily: 'Helvetica, Arial, sans-serif',
                            fontWeight: 800,
                            fontSize: `${scaledWmFontPx}px`,
                            lineHeight: 1,
                            color: watermarkColor,
                            opacity: watermarkOpacity,
                            whiteSpace: 'nowrap',
                            cursor: dragWatermarkState ? 'grabbing' : 'grab',
                            userSelect: 'none',
                            padding: '4px 10px',
                            borderRadius: 6,
                            border: '1.5px dashed rgba(220, 38, 38, 0.55)',
                            backgroundColor: 'rgba(255, 255, 255, 0.14)',
                            zIndex: 16,
                          }}
                        >
                          {watermarkText.trim() || 'KUWY VERIFIED'}
                        </div>
                      )}

                      {/* Live Page Number Stamp Preview */}
                      {showPageNumbers && (
                        <div
                          data-testid="pipeline-pagenum-overlay"
                          style={{
                            position: 'absolute',
                            ...(pageNumberPosition === 'TOP_CENTER'
                              ? { top: 8, left: '50%', transform: 'translateX(-50%)' }
                              : pageNumberPosition === 'BOTTOM_CENTER'
                                ? { bottom: 8, left: '50%', transform: 'translateX(-50%)' }
                                : { bottom: 8, right: 12 }),
                            backgroundColor: 'rgba(15, 23, 42, 0.78)',
                            color: '#ffffff',
                            fontSize: '0.72rem',
                            fontWeight: 600,
                            padding: '2px 8px',
                            borderRadius: 4,
                            pointerEvents: 'none',
                            zIndex: 15,
                          }}
                        >
                          {pageNumLabel}
                        </div>
                      )}
                    </div>

                    {/* Live Compression & Workflow Preview Readout */}
                    <div className="mt-2 small text-muted d-flex flex-wrap justify-content-center gap-3">
                      <span>
                        Page Size: <code>{pdfW} &times; {pdfH} pt</code>
                      </span>
                      {showCompress && (
                        <span>
                          Compression Preview: <code>{activeTier} ({compressionPercent}%)</code> &bull;{' '}
                          <code>{formatFileSize(totalInputBytes)}</code> &rarr;{' '}
                          <strong className="text-success">~{formatFileSize(estCompressedBytes)}</strong>
                        </span>
                      )}
                      {showWatermark && (
                        <span>
                          Watermark: <code>({watermarkXPercent}%, {watermarkYPercent}%)</code> &bull; <code>{watermarkAngle}°</code>
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}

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
              {tool.id === 'merge' && (() => {
                const knownCounts = files.map((f) => mergeFilePageCounts[getMergeFileKey(f)]);
                const isCalculatingAny = files.some((f) => loadingMergePageKeys[getMergeFileKey(f)]);
                const allResolved = files.length > 0 && knownCounts.every((c) => typeof c === 'number' && c > 0);
                const resolvedTotal = knownCounts.reduce<number>((sum, c) => sum + (typeof c === 'number' && c > 0 ? c : 0), 0);

                return (
                  <div className="text-secondary small mb-4" style={{ lineHeight: '1.6' }}>
                    <div className="p-3 bg-light rounded-3 border">
                      <div className="fw-semibold text-dark mb-1 d-flex align-items-center justify-content-between">
                        <span>
                          <i className="bi bi-layers text-danger me-1"></i>
                          PDF Merge Order
                        </span>
                        <span className="badge bg-white text-dark border" style={{ fontSize: '0.68rem' }}>
                          {files.length} {files.length === 1 ? 'File' : 'Files'}
                        </span>
                      </div>
                      <div className="text-muted mb-2.5" style={{ fontSize: '0.75rem' }}>
                        {files.length}{' '}
                        {files.length === 1 ? 'file queued' : 'files queued'}. Use{' '}
                        <strong className="text-dark">Add file</strong> to append more or{' '}
                        <strong className="text-dark">← / →</strong> arrows on cards to reorder.
                      </div>

                      <div className="d-flex flex-column gap-1.5 pt-2 border-top" data-testid="merge-files-summary">
                        {files.map((f, idx) => {
                          const key = getMergeFileKey(f);
                          const isLoading = Boolean(loadingMergePageKeys[key]);
                          const count = mergeFilePageCounts[key];
                          return (
                            <div
                              key={`${key}-${idx}`}
                              className="d-flex align-items-center justify-content-between gap-2 bg-white px-2.5 py-1.5 rounded-2 border"
                              data-testid={`merge-file-row-${idx}`}
                            >
                              <div className="d-flex align-items-center gap-2" style={{ minWidth: 0 }}>
                                <span
                                  className="badge bg-danger-subtle text-danger fw-bold rounded-pill flex-shrink-0"
                                  style={{ fontSize: '0.66rem' }}
                                >
                                  #{idx + 1}
                                </span>
                                <div style={{ minWidth: 0 }}>
                                  <div
                                    className="fw-semibold text-dark text-truncate"
                                    style={{ fontSize: '0.74rem' }}
                                    title={f.name}
                                  >
                                    {f.name}
                                  </div>
                                  <div className="text-muted" style={{ fontSize: '0.65rem' }}>
                                    {formatFileSize(f.size)}
                                  </div>
                                </div>
                              </div>
                              <span
                                className="badge bg-secondary-subtle text-dark border text-nowrap flex-shrink-0"
                                style={{ fontSize: '0.68rem' }}
                              >
                                {isLoading
                                  ? '...'
                                  : typeof count === 'number' && count > 0
                                    ? `${count} ${count === 1 ? 'page' : 'pages'}`
                                    : '—'}
                              </span>
                            </div>
                          );
                        })}
                      </div>

                      <div
                        className="mt-2.5 pt-2 border-top d-flex align-items-center justify-content-between"
                        data-testid="merge-total-pages"
                      >
                        <span className="fw-bold text-dark" style={{ fontSize: '0.78rem' }}>
                          Total Pages:
                        </span>
                        <span className="badge bg-danger text-white rounded-pill px-2.5 py-1 fw-bold" style={{ fontSize: '0.74rem' }}>
                          {isCalculatingAny && resolvedTotal === 0
                            ? 'Counting...'
                            : allResolved
                              ? `${resolvedTotal} ${resolvedTotal === 1 ? 'page' : 'pages'}`
                              : resolvedTotal > 0
                                ? `${resolvedTotal}+ pages`
                                : '—'}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {tool.id === 'images-to-pdf' && (
                <div className="text-secondary small mb-4" style={{ lineHeight: '1.6' }}>
                  <div className="p-3 bg-light rounded-3 border">
                    <div className="fw-semibold text-dark mb-1">
                      <i className="bi bi-layers text-danger me-1"></i>
                      Image Sequence to PDF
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

              {tool.id === 'watermark' && (
                <div className="d-flex flex-column gap-3 mb-4">
                  {renderWatermarkStyleControls('pdf-watermark-opacity-range')}

                  {/* Optional Drag-and-Drop Crop Margins for Watermark */}
                  <div className="p-2.5 bg-light rounded-3 border">
                    <div className="form-check form-switch mb-0">
                      <input
                        className="form-check-input"
                        type="checkbox"
                        id="wm-crop-toggle"
                        checked={watermarkCropEnabled}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setWatermarkCropEnabled(checked);
                          if (checked && cropTop === 0 && cropBottom === 0 && cropLeft === 0 && cropRight === 0) {
                            setUniformCropMargins(36);
                          }
                        }}
                      />
                      <label className="form-check-label small fw-bold text-dark" htmlFor="wm-crop-toggle">
                        Crop Margins (Drag &amp; Drop Crop)
                      </label>
                    </div>
                    {watermarkCropEnabled && <div className="mt-2 d-flex flex-column gap-2">{renderCropMarginInputs()}</div>}
                  </div>
                </div>
              )}

              {tool.id === 'page-numbers' && (
                <div className="mb-4">
                  {renderPageNumberControls()}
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

              {tool.id === 'compress' && (
                <div className="mb-4">
                  {renderPdfCompressionSection('pdf-compress-range')}
                </div>
              )}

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
                    {renderCropMarginInputs()}
                  </div>
                );
              })()}

              {tool.id === 'edit-pdf' && (() => {
                const activePageMeta = thumbnails.find((t) => t.pageNumber === targetPage) || thumbnails[0];
                const pageW = activePageMeta?.width || 595;
                const pageH = activePageMeta?.height || 842;
                const currentFontSize = activeTextAnnotation ? activeTextAnnotation.fontSize : customFontSize;
                const currentColor = activeTextAnnotation ? activeTextAnnotation.color : textColor;
                const currentX = activeTextAnnotation ? activeTextAnnotation.x : xPos;
                const currentY = activeTextAnnotation ? activeTextAnnotation.y : yPos;
                const currentTextValue = activeTextAnnotation ? activeTextAnnotation.text : customText;

                const updateActiveOrDraft = (patch: Partial<PdfTextAnnotation>) => {
                  if (activeTextAnnotation) {
                    updateEditTextAnnotation(activeTextAnnotation.id, patch);
                  } else {
                    if (patch.text !== undefined) setCustomText(patch.text);
                    if (patch.fontSize !== undefined) setCustomFontSize(patch.fontSize);
                    if (patch.color !== undefined) setTextColor(patch.color);
                    if (patch.x !== undefined) setXPos(patch.x);
                    if (patch.y !== undefined) setYPos(patch.y);
                  }
                };

                return (
                  <div className="d-flex flex-column gap-3 mb-4">
                    {/* Added Text Annotations Strip */}
                    <div className="p-2.5 bg-light rounded-3 border">
                      <div className="d-flex align-items-center justify-content-between gap-2 mb-1.5">
                        <span className="small fw-bold text-dark">
                          <i className="bi bi-fonts text-danger me-1"></i> Text Boxes ({textAnnotations.length})
                        </span>
                        <button
                          type="button"
                          className="btn btn-xs btn-danger py-0.5 px-2 small fw-semibold"
                          onClick={() => {
                            const txt = customText.trim() ? customText : '';
                            setEditCanvasClickMode('text');
                            addEditTextAnnotation(
                              targetPage,
                              Math.round(pageW * 0.18),
                              Math.round(pageH * 0.72),
                              txt,
                              !txt
                            );
                            if (txt) setCustomText('');
                          }}
                        >
                          + Add Text
                        </button>
                      </div>
                      {textAnnotations.length > 0 ? (
                        <div className="d-flex flex-wrap gap-1.5 mt-1">
                          {textAnnotations.map((ann, i) => {
                            const selected = activeTextId === ann.id;
                            return (
                              <div
                                key={ann.id}
                                className={`badge rounded-pill d-inline-flex align-items-center gap-1 py-1 px-2 ${selected ? 'bg-danger text-white' : 'bg-white text-dark border'
                                  }`}
                                style={{ cursor: 'pointer', maxWidth: '100%' }}
                                onClick={() => {
                                  setActiveTextId(ann.id);
                                  setTargetPage(ann.page);
                                  setEditCanvasClickMode('text');
                                }}
                              >
                                <span className="text-truncate" style={{ maxWidth: 145 }}>
                                  P{ann.page}: {ann.text.trim() || `Text #${i + 1}`}
                                </span>
                                <span
                                  role="button"
                                  aria-label="Remove text annotation"
                                  className="fw-bold ms-0.5"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    removeEditTextAnnotation(ann.id);
                                  }}
                                >
                                  &times;
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="text-muted" style={{ fontSize: '0.72rem' }}>
                          Click anywhere on the PDF page to type text directly, or type below and click <strong>+ Add Text</strong>.
                        </div>
                      )}
                    </div>

                    <div>
                      <div className="d-flex align-items-center justify-content-between mb-1">
                        <label className="form-label small fw-bold text-dark mb-0">
                          {activeTextAnnotation ? 'Selected Text Content:' : 'Custom Text / Annotation:'}
                        </label>
                        {activeTextAnnotation && (
                          <button
                            type="button"
                            className="btn btn-xs btn-outline-secondary py-0 px-1.5 small"
                            onClick={() => setActiveTextId(null)}
                          >
                            New Draft
                          </button>
                        )}
                      </div>
                      <textarea
                        rows={2}
                        className="form-control form-control-sm"
                        value={currentTextValue}
                        placeholder="Click on the PDF canvas or type text here..."
                        onChange={(e) => updateActiveOrDraft({ text: e.target.value })}
                      />
                      {!activeTextAnnotation && (
                        <div className="d-flex flex-wrap gap-1 mt-1.5">
                          {['Approved & Verified', 'CONFIDENTIAL', 'Reviewed'].map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              className="btn btn-xs btn-outline-secondary py-0 px-2"
                              style={{ fontSize: '0.68rem' }}
                              onClick={() => setCustomText(preset)}
                            >
                              + {preset}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <div>
                      <div className="d-flex align-items-center justify-content-between mb-1">
                        <label className="form-label small fw-bold text-dark mb-0">
                          Font Size: {currentFontSize}pt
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
                              className={`btn btn-sm py-0 px-2 ${currentFontSize === p.size ? 'btn-danger' : 'btn-outline-secondary'
                                }`}
                              onClick={() => updateActiveOrDraft({ fontSize: p.size })}
                            >
                              {p.label}
                            </button>
                          ))}
                        </div>
                      </div>
                      <input
                        type="range"
                        className="form-range"
                        min={8}
                        max={48}
                        step={2}
                        value={currentFontSize}
                        onChange={(e) => updateActiveOrDraft({ fontSize: parseInt(e.target.value, 10) })}
                      />
                    </div>

                    <div className="row g-2">
                      <div className="col-6">
                        <label className="form-label small fw-bold text-dark mb-1">X Position (pt):</label>
                        <input
                          type="number"
                          className="form-control form-control-sm"
                          value={currentX}
                          onChange={(e) => updateActiveOrDraft({ x: parseFloat(e.target.value) || 0 })}
                        />
                      </div>
                      <div className="col-6">
                        <label className="form-label small fw-bold text-dark mb-1">Y Position (pt):</label>
                        <input
                          type="number"
                          className="form-control form-control-sm"
                          value={currentY}
                          onChange={(e) => updateActiveOrDraft({ y: parseFloat(e.target.value) || 0 })}
                        />
                      </div>
                      <div className="col-12">
                        <label className="form-label small fw-bold text-dark mb-1">Text Color:</label>
                        <input
                          type="color"
                          className="form-control form-control-sm form-control-color w-100"
                          value={currentColor}
                          onChange={(e) => updateActiveOrDraft({ color: e.target.value })}
                        />
                      </div>
                    </div>

                    {/* Interactive E-Signature Drawing Pad */}
                    <div className="p-2.5 bg-light rounded-3 border">
                      <div className="d-flex align-items-center justify-content-between mb-1.5">
                        <label className="small fw-bold text-dark mb-0">
                          <i className="bi bi-pen-fill text-danger me-1"></i> Draw E-Signature Stamp:
                        </label>
                        <div className="d-flex gap-1">
                          {signaturePlaced && !signatureDataUrl && (
                            <button
                              type="button"
                              className="btn btn-xs btn-outline-danger py-0 px-2 small"
                              onClick={() => setSignaturePlaced(false)}
                            >
                              Hide Box
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-xs btn-outline-secondary py-0 px-2 small"
                            onClick={clearSigCanvas}
                          >
                            Clear
                          </button>
                        </div>
                      </div>
                      <canvas
                        ref={sigCanvasRef}
                        width={240}
                        height={85}
                        className="bg-white border rounded-2 w-100 d-block"
                        style={{ cursor: 'crosshair', touchAction: 'none' }}
                        onPointerDown={startSigDraw}
                        onPointerMove={moveSigDraw}
                        onPointerUp={endSigDraw}
                        onPointerCancel={endSigDraw}
                      />
                      <div className="row g-1 mt-1">
                        <div className="col-6">
                          <label className="text-muted" style={{ fontSize: '0.68rem' }}>Sig Width (pt)</label>
                          <input
                            type="number"
                            className="form-control form-control-sm py-0.5"
                            value={sigWidth}
                            onChange={(e) => setSigWidth(Number(e.target.value) || 140)}
                          />
                        </div>
                        <div className="col-6">
                          <label className="text-muted" style={{ fontSize: '0.68rem' }}>Sig Height (pt)</label>
                          <input
                            type="number"
                            className="form-control form-control-sm py-0.5"
                            value={sigHeight}
                            onChange={(e) => setSigHeight(Number(e.target.value) || 50)}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Permanent Redaction Blackout Boxes */}
                    <div className="p-2.5 bg-light rounded-3 border">
                      <div className="d-flex align-items-center justify-content-between mb-1">
                        <span className="small fw-bold text-dark">
                          <i className="bi bi-eye-slash-fill text-dark me-1"></i> Redaction Boxes ({redactionList.length})
                        </span>
                        {redactionList.length > 0 && (
                          <button
                            type="button"
                            className="btn btn-xs btn-outline-danger py-0 px-2 small"
                            onClick={() => {
                              setRedactionList([]);
                              setActiveRedactId(null);
                            }}
                          >
                            Clear All
                          </button>
                        )}
                      </div>
                      <div className="row g-1 mb-1">
                        <div className="col-6">
                          <label className="text-muted" style={{ fontSize: '0.68rem' }}>Box Width (pt)</label>
                          <input
                            type="number"
                            className="form-control form-control-sm py-0.5"
                            value={redactBoxWidth}
                            onChange={(e) => setRedactBoxWidth(Number(e.target.value) || 120)}
                          />
                        </div>
                        <div className="col-6">
                          <label className="text-muted" style={{ fontSize: '0.68rem' }}>Box Height (pt)</label>
                          <input
                            type="number"
                            className="form-control form-control-sm py-0.5"
                            value={redactBoxHeight}
                            onChange={(e) => setRedactBoxHeight(Number(e.target.value) || 22)}
                          />
                        </div>
                      </div>
                      <div className="text-muted" style={{ fontSize: '0.7rem' }}>
                        Switch canvas mode to <strong>Blackout Redaction</strong> and click on the PDF preview to add permanent black redaction bars.
                      </div>
                    </div>
                  </div>
                );
              })()}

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

              {tool.id === 'pipeline' && (
                <div className="d-flex flex-column gap-3 mb-4">
                  <div>
                    <label className="form-label small fw-bold text-dark mb-1.5">1-Click Workflow Presets:</label>
                    <div className="d-flex flex-column gap-1.5">
                      {[
                        {
                          label: 'Loan Packet Seal & Protect',
                          steps: ['MERGE', 'COMPRESS', 'WATERMARK', 'PAGE_NUMBERS', 'PROTECT'],
                          wm: 'KUWY LOAN PACKET VERIFIED',
                        },
                        {
                          label: 'Confidential Stamp & Compress',
                          steps: ['MERGE', 'COMPRESS', 'WATERMARK'],
                          wm: 'CONFIDENTIAL',
                        },
                        {
                          label: 'Archive Ready Numbered PDF',
                          steps: ['MERGE', 'COMPRESS', 'PAGE_NUMBERS'],
                          wm: 'ARCHIVE COPY',
                        },
                      ].map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          className="btn btn-sm btn-outline-dark text-start py-1.5 px-2.5 rounded-3"
                          onClick={() => {
                            setPipelineSteps(preset.steps);
                            setWatermarkText(preset.wm);
                          }}
                        >
                          <div className="fw-bold small">{preset.label}</div>
                          <div className="text-muted" style={{ fontSize: '0.68rem' }}>
                            {preset.steps.join(' → ')}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="p-2.5 bg-light rounded-3 border">
                    <div className="d-flex align-items-center justify-content-between mb-1.5">
                      <label className="form-label small fw-bold text-dark mb-0">Chained Pipeline Stages:</label>
                      {files.length > 1 && (
                        <span className="badge bg-secondary-subtle text-dark border" style={{ fontSize: '0.65rem' }}>
                          Auto-Merge ({files.length} files)
                        </span>
                      )}
                    </div>
                    {[
                      { id: 'COMPRESS', label: 'Compress PDF' },
                      { id: 'ROTATE', label: 'Rotate Pages' },
                      { id: 'WATERMARK', label: 'Stamp Watermark' },
                      { id: 'PAGE_NUMBERS', label: 'Insert Page Numbers' },
                      { id: 'PROTECT', label: 'AES Password Protect' },
                    ].map((st) => (
                      <div className="form-check small mb-1" key={st.id}>
                        <input
                          type="checkbox"
                          className="form-check-input"
                          id={`pipe-${st.id}`}
                          checked={pipelineSteps.includes(st.id)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              if (st.id === 'ROTATE') {
                                setDegrees((d) => (d === 0 ? 90 : d));
                              }
                              setPipelineSteps((prev) => (prev.includes(st.id) ? prev : [...prev, st.id]));
                            } else {
                              setPipelineSteps((prev) => prev.filter((x) => x !== st.id));
                            }
                          }}
                        />
                        <label className="form-check-label fw-semibold" htmlFor={`pipe-${st.id}`}>
                          {st.label}
                        </label>
                      </div>
                    ))}
                  </div>

                  {pipelineSteps.includes('ROTATE') && (
                    <div className="p-2.5 bg-light rounded-3 border">
                      <label className="form-label small fw-bold text-dark mb-1.5 d-flex align-items-center gap-1.5">
                        <i className="bi bi-arrow-clockwise text-danger"></i>
                        <span>Rotate Pages ({degrees || 90}°)</span>
                      </label>
                      <div className="btn-group w-100 btn-group-sm">
                        {[90, 180, 270].map((deg) => (
                          <button
                            key={deg}
                            type="button"
                            className={`btn ${(degrees || 90) === deg ? 'btn-danger' : 'btn-outline-secondary'}`}
                            onClick={() => setDegrees(deg)}
                          >
                            {deg}°
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {pipelineSteps.includes('COMPRESS') && (
                    <div className="p-2.5 bg-light rounded-3 border">
                      <div className="small fw-bold text-dark mb-2 d-flex align-items-center gap-1.5">
                        <i className="bi bi-file-zip text-success"></i>
                        <span>Compression Settings ({compressionPercent}%)</span>
                      </div>
                      {renderPdfCompressionSection('pipe-compress-range')}
                    </div>
                  )}

                  {pipelineSteps.includes('WATERMARK') && (
                    <div className="p-2.5 bg-light rounded-3 border d-flex flex-column gap-2">
                      <div className="small fw-bold text-dark d-flex align-items-center gap-1.5">
                        <i className="bi bi-droplet-half text-danger"></i>
                        <span>Watermark Style &amp; Drag Position</span>
                      </div>
                      {renderWatermarkStyleControls('pipe-watermark-opacity-range')}
                    </div>
                  )}

                  {pipelineSteps.includes('PAGE_NUMBERS') && (
                    <div className="p-2.5 bg-light rounded-3 border">
                      <div className="small fw-bold text-dark mb-2 d-flex align-items-center gap-1.5">
                        <i className="bi bi-123 text-primary"></i>
                        <span>Page Numbering</span>
                      </div>
                      {renderPageNumberControls()}
                    </div>
                  )}

                  {pipelineSteps.includes('PROTECT') && (
                    <div className="p-2.5 bg-light rounded-3 border d-flex flex-column gap-2">
                      <div className="small fw-bold text-dark d-flex align-items-center gap-1.5">
                        <i className="bi bi-shield-lock text-warning"></i>
                        <span>AES Encryption</span>
                      </div>
                      <div>
                        <label className="form-label small fw-bold text-dark mb-1">Password:</label>
                        <div className="input-group input-group-sm">
                          <input
                            type={showPassword ? 'text' : 'password'}
                            className="form-control form-control-sm"
                            placeholder="Enter password to lock final PDF"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                          />
                          <button
                            type="button"
                            className="btn btn-outline-secondary"
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                            onClick={() => setShowPassword((prev) => !prev)}
                          >
                            <i className={`bi ${showPassword ? 'bi-eye-slash' : 'bi-eye'}`}></i>
                          </button>
                        </div>
                      </div>
                      <div>
                        <label className="form-label small fw-bold text-dark mb-1">Encryption Strength:</label>
                        <div className="btn-group btn-group-sm w-100">
                          {[128, 256].map((bits) => (
                            <button
                              key={bits}
                              type="button"
                              className={`btn ${encryptionBits === bits ? 'btn-danger' : 'btn-outline-secondary'}`}
                              onClick={() => setEncryptionBits(bits)}
                            >
                              {bits}-bit AES
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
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
                <span>{jobResponse?.status || 'PROCESSING'}</span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ======================================================================
          STATE 4A: ASYNC FAILURE STATE
          ====================================================================== */}
      {!processing && jobResponse && jobResponse.status === 'FAILED' && (
        <div className="container py-5 my-auto text-center">
          <div className="mx-auto bg-white rounded-4 border p-4 p-md-5 shadow-sm" style={{ maxWidth: '620px' }}>
            <div
              className="rounded-circle bg-danger-subtle text-danger mx-auto mb-3 d-flex align-items-center justify-content-center shadow-sm"
              style={{ width: '64px', height: '64px', fontSize: '1.85rem' }}
            >
              <i className="bi bi-exclamation-triangle-fill"></i>
            </div>
            <h2 className="fw-bolder text-dark mb-2">{tool.title} Failed</h2>
            <p className="text-danger small mb-4">
              {jobResponse.errorMessage || 'An error occurred while processing this document. Please check your inputs and try again.'}
            </p>
            <div className="d-flex justify-content-center gap-2 flex-wrap">
              <button
                type="button"
                className="btn btn-kuwy-primary px-4 py-2 rounded-pill fw-semibold"
                onClick={() => {
                  setJobResponse(null);
                  setProcessing(false);
                }}
              >
                <i className="bi bi-arrow-left me-1.5"></i>Back to Workspace
              </button>
              <button
                type="button"
                className="btn btn-outline-secondary px-4 py-2 rounded-pill fw-semibold"
                onClick={handleReset}
              >
                <i className="bi bi-arrow-repeat me-1.5"></i>Upload Different File
              </button>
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

            {/* Before vs. After Compression Comparison Card (Compress PDF, Compress Image & Pipeline with Compress) */}
            {(tool.id === 'compress' || tool.id === 'compress-image' || (tool.id === 'pipeline' && pipelineSteps.includes('COMPRESS'))) && (() => {
              const totalLocalBytes = files.reduce((sum, f) => sum + f.size, 0);
              const originalBytes = jobResponse.inputFileSize || totalLocalBytes;
              const compressedBytes = jobResponse.outputFileSize || 0;
              const savedBytes = Math.max(0, originalBytes - compressedBytes);
              const savedPct = originalBytes > 0 ? ((savedBytes / originalBytes) * 100) : 0;
              const afterWidthPct = originalBytes > 0
                ? Math.max(6, Math.min(100, Math.round((compressedBytes / originalBytes) * 100)))
                : 100;
              const activePct = tool.id === 'compress-image' ? imageCompressPercent : compressionPercent;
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
                          {files.length > 1 ? `${files.length} ${isImageTool ? 'image' : 'input'} files` : (files[0]?.name || 'Input file')}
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
