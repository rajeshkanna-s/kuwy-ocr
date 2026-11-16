import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PDF_TOOLS } from '../pages/PdfToolsHubPage';
import {
  BUSINESS_TAX_TOOLS,
  LOANS_EMI_TOOLS,
  INVESTMENTS_TOOLS,
  UTILITIES_TOOLS,
  DEV_TOOLKIT_TOOLS,
  RAW_DATA_TOOLS,
} from '../tools/dashboardData';

export interface QuickJumpItem {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  path: string;
  icon: string;
}

const FAV_STORAGE_KEY = 'kuwy_cmd_favorites_v1';
const RECENT_STORAGE_KEY = 'kuwy_cmd_recent_v1';

interface CommandPaletteModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({ isOpen, onClose }) => {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(FAV_STORAGE_KEY) || '[]');
    } catch {
      return [];
    }
  });
  const [recentIds, setRecentIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(RECENT_STORAGE_KEY) || '[]');
    } catch {
      return [];
    }
  });

  const allItems = useMemo<QuickJumpItem[]>(() => {
    const list: QuickJumpItem[] = [
      {
        id: 'ocr-auto',
        title: 'Auto-Detect KYC & Document OCR',
        subtitle: 'Automatic classification & Verhoeff/PAN checksum validation',
        category: 'OCR & KYC',
        path: '/ocr?type=AUTO',
        icon: 'bi-upc-scan',
      },
      {
        id: 'ocr-aadhaar',
        title: 'Aadhaar Card OCR & UIDAI Masking',
        subtitle: '12-digit Verhoeff checksum + permanently masked Aadhaar export',
        category: 'OCR & KYC',
        path: '/ocr?type=AADHAR_CARD',
        icon: 'bi-person-badge',
      },
      {
        id: 'ocr-pan',
        title: 'PAN Card OCR',
        subtitle: '10-character ITD structure & holder category extraction',
        category: 'OCR & KYC',
        path: '/ocr?type=PAN_CARD',
        icon: 'bi-credit-card-2-front',
      },
      {
        id: 'ocr-rc',
        title: 'Vehicle RC Book OCR',
        subtitle: 'Vahan RTO registration, chassis, engine & owner extraction',
        category: 'OCR & KYC',
        path: '/ocr?type=RC_BOOK',
        icon: 'bi-car-front-fill',
      },
      {
        id: 'my-documents',
        title: 'My Recent Uploads & PDF Jobs',
        subtitle: 'Your personal OCR scans, KYC packets & processed PDF files',
        category: 'Workspace',
        path: '/my-documents',
        icon: 'bi-clock-history',
      },
    ];

    PDF_TOOLS.forEach((t) => {
      list.push({
        id: `pdf-${t.id}`,
        title: t.title,
        subtitle: t.description,
        category: `PDF • ${t.category}`,
        path: `/pdf-tools/${t.id}`,
        icon: t.icon,
      });
    });

    const addPortalTools = (arr: typeof LOANS_EMI_TOOLS, section: string, label: string, icon: string) => {
      arr.forEach((t) => {
        list.push({
          id: `tool-${t.id}`,
          title: t.title,
          subtitle: t.desc,
          category: label,
          path: `/tools/${section}/${t.id}`,
          icon,
        });
      });
    };

    addPortalTools(LOANS_EMI_TOOLS, 'loans-emi', 'Auto-Finance & Loans', 'bi-calculator-fill');
    addPortalTools(BUSINESS_TAX_TOOLS, 'business-tax', 'Business & Tax', 'bi-graph-up-arrow');
    addPortalTools(INVESTMENTS_TOOLS, 'investments', 'Investments', 'bi-piggy-bank-fill');
    addPortalTools(UTILITIES_TOOLS, 'utilities', 'Utilities', 'bi-tools');
    addPortalTools(DEV_TOOLKIT_TOOLS, 'dev-toolkit', 'Developer Toolkit', 'bi-code-slash');
    addPortalTools(RAW_DATA_TOOLS, 'raw-data', 'India Reference Datasets', 'bi-database-fill');

    return list;
  }, []);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      // Put Favorites first, then Recent, then top tools
      const favItems = allItems.filter((i) => favorites.includes(i.id));
      const recItems = allItems.filter((i) => recentIds.includes(i.id) && !favorites.includes(i.id));
      const others = allItems.filter((i) => !favorites.includes(i.id) && !recentIds.includes(i.id)).slice(0, 18);
      return [...favItems, ...recItems, ...others];
    }
    return allItems
      .filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
      )
      .slice(0, 25);
  }, [allItems, query, favorites, recentIds]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query, isOpen]);

  const toggleFavorite = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setFavorites((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [id, ...prev];
      localStorage.setItem(FAV_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  };

  const handleLaunch = (item: QuickJumpItem) => {
    setRecentIds((prev) => {
      const next = [item.id, ...prev.filter((x) => x !== item.id)].slice(0, 8);
      localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
    onClose();
    navigate(item.path);
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (filteredItems.length > 0 ? (prev + 1) % filteredItems.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) =>
          filteredItems.length > 0 ? (prev - 1 + filteredItems.length) % filteredItems.length : 0
        );
      } else if (e.key === 'Enter' && filteredItems[selectedIndex]) {
        e.preventDefault();
        handleLaunch(filteredItems[selectedIndex]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, filteredItems, selectedIndex]);

  if (!isOpen) return null;

  return (
    <div
      className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-start justify-content-center pt-5 px-3"
      style={{
        zIndex: 2050,
        backgroundColor: 'rgba(15, 23, 42, 0.55)',
        backdropFilter: 'blur(3px)',
      }}
      onClick={onClose}
    >
      <div
        className="bg-white rounded-4 shadow-lg border overflow-hidden w-100"
        style={{ maxWidth: 680 }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Header */}
        <div className="p-3 border-bottom d-flex align-items-center gap-2 bg-light">
          <i className="bi bi-search text-danger fs-5 ms-1"></i>
          <input
            type="text"
            className="form-control border-0 bg-transparent shadow-none fw-semibold"
            placeholder="Quick Jump to any OCR, PDF Tool, Auto-Finance Calculator, or Dataset..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
          />
          <span className="badge bg-white text-secondary border font-monospace">ESC</span>
        </div>

        {/* Results List */}
        <div style={{ maxHeight: 420, overflowY: 'auto' }} className="p-2">
          {filteredItems.length === 0 ? (
            <div className="text-center py-4 text-muted small">
              No matching tools found for "<strong>{query}</strong>"
            </div>
          ) : (
            filteredItems.map((item, idx) => {
              const isFav = favorites.includes(item.id);
              const isRec = recentIds.includes(item.id);
              const isActive = idx === selectedIndex;
              return (
                <div
                  key={item.id}
                  role="button"
                  tabIndex={0}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => handleLaunch(item)}
                  className={`d-flex align-items-center justify-content-between gap-2 p-2.5 rounded-3 transition-all ${
                    isActive ? 'bg-danger-subtle border border-danger-subtle' : ''
                  }`}
                  style={{ cursor: 'pointer' }}
                >
                  <div className="d-flex align-items-center gap-2.5 min-w-0">
                    <div
                      className="rounded-3 bg-light border d-flex align-items-center justify-content-center text-danger flex-shrink-0"
                      style={{ width: 36, height: 36 }}
                    >
                      <i className={`bi ${item.icon}`}></i>
                    </div>
                    <div className="min-w-0">
                      <div className="d-flex align-items-center gap-1.5">
                        <span className="fw-bold small text-slate-900 text-truncate">{item.title}</span>
                        {isFav && (
                          <span className="badge bg-warning-subtle text-warning-emphasis rounded-pill" style={{ fontSize: '0.62rem' }}>
                            Pinned
                          </span>
                        )}
                        {!isFav && isRec && (
                          <span className="badge bg-slate-100 text-muted border rounded-pill" style={{ fontSize: '0.62rem' }}>
                            Recent
                          </span>
                        )}
                      </div>
                      <div className="text-muted text-truncate" style={{ fontSize: '0.73rem' }}>
                        {item.subtitle}
                      </div>
                    </div>
                  </div>

                  <div className="d-flex align-items-center gap-2 flex-shrink-0">
                    <span className="badge bg-light text-secondary border" style={{ fontSize: '0.66rem' }}>
                      {item.category}
                    </span>
                    <button
                      type="button"
                      className="btn btn-sm btn-link p-1 text-warning"
                      title={isFav ? 'Unpin Favorite' : 'Pin to Favorites'}
                      onClick={(e) => toggleFavorite(item.id, e)}
                    >
                      <i className={`bi ${isFav ? 'bi-star-fill' : 'bi-star text-muted'}`}></i>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-3 py-2 bg-light border-top d-flex align-items-center justify-content-between small text-muted" style={{ fontSize: '0.73rem' }}>
          <span>
            <kbd className="bg-white text-dark border px-1.5 py-0.5 rounded me-1">↑↓</kbd> Navigate &bull;{' '}
            <kbd className="bg-white text-dark border px-1.5 py-0.5 rounded mx-1">Enter</kbd> Open &bull;{' '}
            <i className="bi bi-star-fill text-warning ms-1"></i> Pin Favorites
          </span>
          <span>100+ Kuwy Tools Ready</span>
        </div>
      </div>
    </div>
  );
};
