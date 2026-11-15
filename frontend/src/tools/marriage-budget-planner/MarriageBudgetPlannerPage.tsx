import React, { useState, useMemo } from 'react';
import {
  HeartHandshake,
  Plus,
  Trash2,
  Download,
  RefreshCw,
  Search,
  Users,
  Wallet,
  CheckCircle2,
  AlertTriangle,
  Sparkles
} from 'lucide-react';

type WeddingTier = 'intimate' | 'standard' | 'grand';
type SideShare = 'Shared' | 'Bride Side' | 'Groom Side';
type PaymentStatus = 'Pending' | 'Advance Paid' | 'Settled';

interface WeddingExpenseCategory {
  id: string;
  category: string;
  share: SideShare;
  pctShare: number; // default % benchmark of total target budget
  estimatedCost: number;
  actualCost: number;
  paidAmount: number;
  status: PaymentStatus;
  notes: string;
}

const formatINR = (amount: number): string =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(Number.isFinite(amount) ? amount : 0);

const formatCompactINR = (val: number): string => {
  const abs = Math.abs(val);
  const sign = val < 0 ? '-' : '';
  if (abs >= 1e7) return `${sign}₹${(abs / 1e7).toFixed(2)} Cr`;
  if (abs >= 1e5) return `${sign}₹${(abs / 1e5).toFixed(2)} L`;
  return formatINR(val);
};

interface TierPreset {
  label: string;
  budget: number;
  guests: number;
}

const TIER_PRESETS: Record<WeddingTier, TierPreset> = {
  intimate: { label: 'Intimate (₹10L)', budget: 1000000, guests: 150 },
  standard: { label: 'Traditional (₹25L)', budget: 2500000, guests: 450 },
  grand: { label: 'Grand Royal (₹60L)', budget: 6000000, guests: 900 }
};

interface BaseCategoryTemplate {
  id: string;
  category: string;
  share: SideShare;
  pctShare: number;
  notes: string;
}

// Exactly 18 comprehensive Indian wedding expense categories totaling 100% benchmark allocation
const WEDDING_18_CATEGORIES: BaseCategoryTemplate[] = [
  { id: 'c01', category: '1. Mandapam / Wedding Venue & AC Hall', share: 'Shared', pctShare: 11, notes: '2-day muhurtham hall + dining Hall rent & power backup' },
  { id: 'c02', category: '2. Reception Venue & Banquet', share: 'Groom Side', pctShare: 6, notes: 'Evening reception hall / hotel lawn booking' },
  { id: 'c03', category: '3. Wedding Morning & Muhurtham Catering', share: 'Bride Side', pctShare: 12, notes: 'Nalangu, breakfast & traditional banana-leaf lunch' },
  { id: 'c04', category: '4. Reception & Sangeet Catering', share: 'Shared', pctShare: 9, notes: 'Buffet spreads, live chat & dessert counters' },
  { id: 'c05', category: '5. Gold, Diamond & Mangalsutra Jewellery', share: 'Shared', pctShare: 18, notes: 'Necklace sets, bangles, gold coins & thali/mangalsutra' },
  { id: 'c06', category: '6. Bridal Silk Sarees & Lehenga Trousseau', share: 'Bride Side', pctShare: 5, notes: 'Kanchipuram muhurtham saree, sangeet & reception wear' },
  { id: 'c07', category: '7. Groom Sherwani, Silk Veshti & Suit', share: 'Groom Side', pctShare: 3, notes: 'Muhurtham traditional wear, reception suit & accessories' },
  { id: 'c08', category: '8. Photography, Cinematic Video & Drone', share: 'Shared', pctShare: 6, notes: 'Candid stills, 4K film, album & pre-wedding shoot' },
  { id: 'c09', category: '9. Mandap, Stage & Fresh Floral Decor', share: 'Shared', pctShare: 6, notes: 'Malligai backdrop, kalyana mandap & entrance lighting' },
  { id: 'c10', category: '10. Bridal Makeup, Hair & Mehendi Artist', share: 'Bride Side', pctShare: 2.5, notes: 'Muhurtham + reception HD makeup & bridal mehendi' },
  { id: 'c11', category: '11. Nadaswaram, DJ & Sangeet Music', share: 'Shared', pctShare: 2, notes: 'Live mangala vadyam, sound system & DJ setup' },
  { id: 'c12', category: '12. Printed Invitation Cards & Digital E-Vite', share: 'Shared', pctShare: 1.5, notes: 'Boxed family invites, WhatsApp E-vite & courier' },
  { id: 'c13', category: '13. Thamboolam Bags, Dry Fruits & Return Gifts', share: 'Shared', pctShare: 4, notes: 'Silver/brass keepsakes, sweets, coconut & jute bags' },
  { id: 'c14', category: '14. Outstation Guest Hotel Accommodation', share: 'Shared', pctShare: 4.5, notes: 'Deluxe rooms near venue for visiting relatives' },
  { id: 'c15', category: '15. Guest Shuttle & VIP Wedding Car Rental', share: 'Shared', pctShare: 2, notes: 'Airport pickups, tempo travellers & decorated bride/groom car' },
  { id: 'c16', category: '16. Purohit / Priest, Pooja Samagri & Rituals', share: 'Shared', pctShare: 1.5, notes: 'Vedic dakshina, homam items, garlands & coconuts' },
  { id: 'c17', category: '17. Honeymoon & Post-Wedding Travel', share: 'Groom Side', pctShare: 3.5, notes: 'Flights, resort stay & travel bookings' },
  { id: 'c18', category: '18. Emergency Buffer & Miscellaneous Tips', share: 'Shared', pctShare: 2.5, notes: 'Staff gratuities, extra plates & last-minute errands' }
];

const buildCategoriesFromBudget = (budget: number): WeddingExpenseCategory[] =>
  WEDDING_18_CATEGORIES.map((tpl, index) => {
    const est = Math.round((budget * tpl.pctShare) / 100);
    const isInitialBooked = index < 4;
    const isFirstBooked = index === 0;
    return {
      id: tpl.id,
      category: tpl.category,
      share: tpl.share,
      pctShare: tpl.pctShare,
      estimatedCost: est,
      actualCost: isInitialBooked ? est : 0,
      paidAmount: isFirstBooked ? Math.round(est * 0.4) : isInitialBooked ? Math.round(est * 0.25) : 0,
      status: isInitialBooked ? 'Advance Paid' : 'Pending',
      notes: tpl.notes
    };
  });

const STATUS_BADGE: Record<PaymentStatus, string> = {
  Pending: 'bg-slate-100 text-slate-700 border-slate-200',
  'Advance Paid': 'bg-amber-50 text-amber-700 border-amber-200',
  Settled: 'bg-emerald-50 text-emerald-700 border-emerald-200'
};

export const MarriageBudgetPlannerPage: React.FC<{ onBack?: () => void }> = () => {
  const [tier, setTier] = useState<WeddingTier>('standard');
  const [targetBudget, setTargetBudget] = useState<number>(TIER_PRESETS.standard.budget);
  const [guestCount, setGuestCount] = useState<number>(TIER_PRESETS.standard.guests);
  const [categories, setCategories] = useState<WeddingExpenseCategory[]>(() =>
    buildCategoriesFromBudget(TIER_PRESETS.standard.budget)
  );

  const [searchTerm, setSearchTerm] = useState('');
  const [shareFilter, setShareFilter] = useState<string>('ALL');
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryShare, setNewCategoryShare] = useState<SideShare>('Shared');
  const [newCategoryEst, setNewCategoryEst] = useState<number>(50000);

  const applyTierPreset = (nextTier: WeddingTier) => {
    const preset = TIER_PRESETS[nextTier];
    setTier(nextTier);
    setTargetBudget(preset.budget);
    setGuestCount(preset.guests);
    setCategories(buildCategoriesFromBudget(preset.budget));
    setShareFilter('ALL');
    setSearchTerm('');
  };

  const scaleToTargetBudget = () => {
    setCategories(prev =>
      prev.map(item => ({
        ...item,
        estimatedCost: item.pctShare > 0 ? Math.round((targetBudget * item.pctShare) / 100) : item.estimatedCost
      }))
    );
  };

  const handleUpdateRow = (id: string, patch: Partial<WeddingExpenseCategory>) => {
    setCategories(prev => prev.map(row => (row.id === id ? { ...row, ...patch } : row)));
  };

  const handleCycleStatus = (id: string, current: PaymentStatus) => {
    const order: PaymentStatus[] = ['Pending', 'Advance Paid', 'Settled'];
    const nextStatus = order[(order.indexOf(current) + 1) % order.length];
    setCategories(prev =>
      prev.map(row => {
        if (row.id !== id) return row;
        const effectiveTotal = row.actualCost > 0 ? row.actualCost : row.estimatedCost;
        let nextPaid = row.paidAmount;
        let nextActual = row.actualCost;
        if (nextStatus === 'Settled') {
          nextActual = effectiveTotal;
          nextPaid = effectiveTotal;
        } else if (nextStatus === 'Advance Paid' && row.paidAmount === 0) {
          nextActual = effectiveTotal;
          nextPaid = Math.round(effectiveTotal * 0.25);
        }
        return { ...row, status: nextStatus, actualCost: nextActual, paidAmount: nextPaid };
      })
    );
  };

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    const item: WeddingExpenseCategory = {
      id: `custom_${Date.now()}`,
      category: `${categories.length + 1}. ${newCategoryName.trim()}`,
      share: newCategoryShare,
      pctShare: 0,
      estimatedCost: Math.max(0, Math.round(newCategoryEst || 0)),
      actualCost: 0,
      paidAmount: 0,
      status: 'Pending',
      notes: 'Custom wedding budget line item'
    };
    setCategories(prev => [...prev, item]);
    setNewCategoryName('');
    setNewCategoryEst(50000);
  };

  const handleDeleteRow = (id: string) => {
    setCategories(prev => prev.filter(row => row.id !== id));
  };

  const totals = useMemo(() => {
    const totalEstimated = categories.reduce((s, r) => s + r.estimatedCost, 0);
    const totalCommittedOrActual = categories.reduce(
      (s, r) => s + (r.actualCost > 0 ? r.actualCost : r.estimatedCost),
      0
    );
    const totalPaid = categories.reduce((s, r) => s + r.paidAmount, 0);
    const balanceDue = Math.max(0, totalCommittedOrActual - totalPaid);
    const budgetVariance = targetBudget - totalCommittedOrActual;
    const perGuestCost = guestCount > 0 ? Math.round(totalCommittedOrActual / guestCount) : 0;

    const sideTotals = (['Shared', 'Bride Side', 'Groom Side'] as SideShare[]).map(side => {
      const subset = categories.filter(c => c.share === side);
      const amount = subset.reduce((s, r) => s + (r.actualCost > 0 ? r.actualCost : r.estimatedCost), 0);
      const paid = subset.reduce((s, r) => s + r.paidAmount, 0);
      return {
        side,
        amount,
        paid,
        pct: totalCommittedOrActual > 0 ? Math.round((amount / totalCommittedOrActual) * 100) : 0
      };
    });

    const topSpends = [...categories]
      .map(c => ({
        id: c.id,
        label: c.category.replace(/^\d+\.\s*/, ''),
        amount: c.actualCost > 0 ? c.actualCost : c.estimatedCost
      }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5);

    return {
      totalEstimated,
      totalCommittedOrActual,
      totalPaid,
      balanceDue,
      budgetVariance,
      perGuestCost,
      sideTotals,
      topSpends
    };
  }, [categories, targetBudget, guestCount]);

  const filteredCategories = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return categories.filter(c => {
      if (shareFilter !== 'ALL' && c.share !== shareFilter) return false;
      if (q && !c.category.toLowerCase().includes(q) && !c.notes.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [categories, shareFilter, searchTerm]);

  const handleExportCsv = () => {
    const header = 'Category,Responsibility,Estimated Cost,Actual Quote,Paid Amount,Balance Due,Status,Notes\n';
    const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const rows = categories
      .map(c => {
        const eff = c.actualCost > 0 ? c.actualCost : c.estimatedCost;
        const due = Math.max(0, eff - c.paidAmount);
        return [
          esc(c.category),
          esc(c.share),
          c.estimatedCost,
          c.actualCost,
          c.paidAmount,
          due,
          c.status,
          esc(c.notes)
        ].join(',');
      })
      .join('\n');

    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `indian_marriage_budget_${tier}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6 bg-slate-50 min-h-screen">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="flex items-center gap-2 text-rose-600 font-bold text-xs tracking-wider uppercase">
            <Sparkles size={15} />
            <span>18-Category Wedding Planner</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mt-1">
            Indian Marriage Budget Planner
          </h1>
          <p className="text-slate-500 text-sm mt-1 max-w-2xl">
            Plan Mandapam, gold jewellery, catering, decor, photography, and guest logistics with side-by-side payment &amp; vendor tracking.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(Object.keys(TIER_PRESETS) as WeddingTier[]).map(key => (
            <button
              key={key}
              type="button"
              onClick={() => applyTierPreset(key)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                tier === key
                  ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-rose-300'
              }`}
            >
              {TIER_PRESETS[key].label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => applyTierPreset(tier)}
            className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 flex items-center gap-1.5"
          >
            <RefreshCw size={14} />
            <span>Reset</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="px-3.5 py-2 bg-slate-900 text-white rounded-xl text-xs font-bold hover:bg-slate-800 flex items-center gap-1.5"
          >
            <Download size={14} />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Over-budget Notice */}
      {totals.budgetVariance < 0 && (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 flex items-center gap-3 text-rose-800">
          <AlertTriangle size={20} className="text-rose-600 shrink-0" />
          <p className="text-sm">
            Projected wedding expenses exceed your target budget by{' '}
            <span className="font-bold">{formatCompactINR(Math.abs(totals.budgetVariance))}</span>. Trim non-essential categories or adjust your target budget below.
          </p>
        </div>
      )}

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-400">
            <span>Target Wedding Budget</span>
            <Wallet size={16} className="text-rose-500" />
          </div>
          <div className="mt-2 flex items-center gap-2">
            <input
              type="number"
              min={100000}
              step={50000}
              value={targetBudget}
              onChange={e => setTargetBudget(Math.max(100000, Number(e.target.value) || 0))}
              aria-label="Target wedding budget"
              className="w-full text-xl font-extrabold text-slate-900 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5"
            />
          </div>
          <div className="mt-2 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">{formatCompactINR(targetBudget)}</span>
            <button
              type="button"
              onClick={scaleToTargetBudget}
              className="text-[11px] font-bold text-indigo-600 hover:underline"
            >
              Auto-scale 18 estimates
            </button>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-400">
            <span>Projected Total Spend</span>
            <HeartHandshake size={16} className="text-indigo-500" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900">
            {formatCompactINR(totals.totalCommittedOrActual)}
          </div>
          <p className={`text-xs font-semibold mt-2 ${totals.budgetVariance >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
            {totals.budgetVariance >= 0
              ? `Under budget by ${formatCompactINR(totals.budgetVariance)}`
              : `Over budget by ${formatCompactINR(Math.abs(totals.budgetVariance))}`}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-400">
            <span>Paid vs Balance Due</span>
            <CheckCircle2 size={16} className="text-emerald-500" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-emerald-700">
            {formatCompactINR(totals.totalPaid)}
          </div>
          <p className="text-xs font-semibold mt-2 text-slate-500">
            Balance remaining: <span className="text-slate-800">{formatCompactINR(totals.balanceDue)}</span>
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-400">
            <span>Expected Guests</span>
            <Users size={16} className="text-amber-500" />
          </div>
          <div className="mt-2 flex items-center gap-2">
            <input
              type="number"
              min={20}
              step={25}
              value={guestCount}
              onChange={e => setGuestCount(Math.max(10, Number(e.target.value) || 10))}
              aria-label="Expected guest count"
              className="w-full text-xl font-extrabold text-slate-900 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5"
            />
          </div>
          <p className="text-xs font-semibold mt-2 text-slate-500">
            Cost per guest: <span className="text-slate-900">{formatINR(totals.perGuestCost)}</span>
          </p>
        </div>
      </div>

      {/* Analytics + Add Custom Line Item */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-slate-900">Cost Split &amp; Top Spends</h2>
          <div className="space-y-3">
            {totals.sideTotals.map(item => (
              <div key={item.side} className="space-y-1">
                <div className="flex justify-between text-xs font-bold">
                  <span className="text-slate-700">{item.side}</span>
                  <span className="text-slate-900">
                    {formatCompactINR(item.amount)} ({item.pct}%)
                  </span>
                </div>
                <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-rose-500 to-indigo-500 rounded-full"
                    style={{ width: `${item.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-slate-100">
            <h3 className="text-xs font-extrabold uppercase text-slate-400 mb-2">Top 5 Budget Drivers</h3>
            <ul className="space-y-1.5 text-xs">
              {totals.topSpends.map(sp => (
                <li key={sp.id} className="flex items-center justify-between gap-2">
                  <span className="text-slate-600 truncate">{sp.label}</span>
                  <span className="font-bold text-slate-900 shrink-0">{formatCompactINR(sp.amount)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Add Custom Category Card */}
        <form
          onSubmit={handleAddCategory}
          className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-4"
        >
          <div>
            <h2 className="text-base font-bold text-slate-900 mb-1">Add Custom Wedding Expense Line</h2>
            <p className="text-xs text-slate-500 mb-4">
              Need an extra line beyond the 18 standard categories (e.g., Haldi Pool Party, Choreographer, Baraat Horse/Band)? Add it below.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-1">
                <label className="block text-xs font-bold text-slate-600 mb-1">Expense Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Haldi & Mehendi Decor"
                  value={newCategoryName}
                  onChange={e => setNewCategoryName(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Responsibility</label>
                <select
                  value={newCategoryShare}
                  onChange={e => setNewCategoryShare(e.target.value as SideShare)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl"
                >
                  <option value="Shared">Shared</option>
                  <option value="Bride Side">Bride Side</option>
                  <option value="Groom Side">Groom Side</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Estimated Cost (₹)</label>
                <input
                  type="number"
                  min={0}
                  step={5000}
                  value={newCategoryEst}
                  onChange={e => setNewCategoryEst(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <span className="text-xs text-slate-500">
              Currently tracking <strong className="text-slate-900">{categories.length}</strong> categories. Click any status badge below to update payment progress.
            </span>
            <button
              type="submit"
              className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl flex items-center gap-1.5"
            >
              <Plus size={15} />
              <span>Add Expense Category</span>
            </button>
          </div>
        </form>
      </div>

      {/* 18-Category Interactive Expense Sheet */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search wedding category or vendor note..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(['ALL', 'Shared', 'Bride Side', 'Groom Side'] as const).map(side => (
              <button
                key={side}
                type="button"
                onClick={() => setShareFilter(side)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                  shareFilter === side
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {side === 'ALL' ? 'All Sides' : side}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Category &amp; Notes</th>
                <th className="py-3 px-4">Side</th>
                <th className="py-3 px-4 text-right">Estimated (₹)</th>
                <th className="py-3 px-4 text-right">Actual Quote (₹)</th>
                <th className="py-3 px-4 text-right">Paid (₹)</th>
                <th className="py-3 px-4 text-right">Balance Due</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-right">Del</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
              {filteredCategories.map(row => {
                const effTotal = row.actualCost > 0 ? row.actualCost : row.estimatedCost;
                const due = Math.max(0, effTotal - row.paidAmount);
                return (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 min-w-[230px]">
                      <div className="font-bold text-slate-900">{row.category}</div>
                      <input
                        type="text"
                        value={row.notes}
                        onChange={e => handleUpdateRow(row.id, { notes: e.target.value })}
                        className="mt-1 w-full text-[11px] text-slate-500 bg-transparent border-b border-transparent focus:border-slate-300 focus:outline-none"
                      />
                    </td>
                    <td className="py-3 px-4">
                      <select
                        value={row.share}
                        onChange={e => handleUpdateRow(row.id, { share: e.target.value as SideShare })}
                        className="px-2 py-1 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg"
                      >
                        <option value="Shared">Shared</option>
                        <option value="Bride Side">Bride Side</option>
                        <option value="Groom Side">Groom Side</option>
                      </select>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <input
                        type="number"
                        min={0}
                        step={5000}
                        value={row.estimatedCost}
                        onChange={e => handleUpdateRow(row.id, { estimatedCost: Math.max(0, Number(e.target.value) || 0) })}
                        className="w-28 px-2 py-1 text-xs text-right font-semibold bg-white border border-slate-200 rounded-lg"
                      />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <input
                        type="number"
                        min={0}
                        step={5000}
                        value={row.actualCost}
                        onChange={e => handleUpdateRow(row.id, { actualCost: Math.max(0, Number(e.target.value) || 0) })}
                        className="w-28 px-2 py-1 text-xs text-right font-semibold bg-white border border-slate-200 rounded-lg text-indigo-700"
                      />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <input
                        type="number"
                        min={0}
                        step={5000}
                        value={row.paidAmount}
                        onChange={e => handleUpdateRow(row.id, { paidAmount: Math.max(0, Number(e.target.value) || 0) })}
                        className="w-28 px-2 py-1 text-xs text-right font-semibold bg-white border border-slate-200 rounded-lg text-emerald-700"
                      />
                    </td>
                    <td className="py-3 px-4 text-right font-bold text-slate-700 whitespace-nowrap">
                      {formatINR(due)}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <button
                        type="button"
                        onClick={() => handleCycleStatus(row.id, row.status)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${STATUS_BADGE[row.status]}`}
                      >
                        {row.status}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteRow(row.id)}
                        aria-label={`Delete ${row.category}`}
                        className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50"
                      >
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                );
              })}

              {filteredCategories.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-sm text-slate-400">
                    No wedding categories match your current filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
