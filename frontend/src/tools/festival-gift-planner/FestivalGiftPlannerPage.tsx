import React, { useState, useMemo } from 'react';
import {
  Gift,
  Plus,
  Trash2,
  Download,
  RefreshCw,
  Search,
  CheckCircle2,
  Package,
  Sparkles,
  AlertTriangle,
  Users,
  Wallet
} from 'lucide-react';

type OccasionKey = 'diwali' | 'pongal' | 'eid' | 'christmas' | 'wedding';
type RecipientGroup = 'Immediate Family' | 'Extended Relatives' | 'Friends' | 'Colleagues & Clients' | 'Staff & Charity';
type GiftStatus = 'Planned' | 'Purchased' | 'Wrapped' | 'Gifted';

interface GiftItem {
  id: string;
  recipient: string;
  group: RecipientGroup;
  giftIdea: string;
  quantity: number;
  plannedUnitCost: number;
  actualTotalSpent: number;
  status: GiftStatus;
}

interface OccasionPreset {
  label: string;
  badge: string;
  defaultBudget: number;
  items: GiftItem[];
}

const formatINR = (amount: number): string =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(Number.isFinite(amount) ? amount : 0);

const OCCASION_PRESETS: Record<OccasionKey, OccasionPreset> = {
  diwali: {
    label: 'Diwali Family & Corporate',
    badge: 'Diwali',
    defaultBudget: 35000,
    items: [
      { id: 'd1', recipient: 'Parents', group: 'Immediate Family', giftIdea: '24K 2g Gold Coin & Silk Set', quantity: 2, plannedUnitCost: 7500, actualTotalSpent: 15000, status: 'Purchased' },
      { id: 'd2', recipient: 'Siblings & Spouse', group: 'Immediate Family', giftIdea: 'Smartwatch & Festive Hamper', quantity: 2, plannedUnitCost: 3500, actualTotalSpent: 6400, status: 'Wrapped' },
      { id: 'd3', recipient: 'Uncle & Aunt Families', group: 'Extended Relatives', giftIdea: 'Kaju Katli & Brass Diya Box', quantity: 5, plannedUnitCost: 950, actualTotalSpent: 4500, status: 'Purchased' },
      { id: 'd4', recipient: 'Key Clients / Office Team', group: 'Colleagues & Clients', giftIdea: 'Assorted Dry Fruit Gift Box', quantity: 8, plannedUnitCost: 650, actualTotalSpent: 0, status: 'Planned' },
      { id: 'd5', recipient: 'Domestic Help & Security', group: 'Staff & Charity', giftIdea: 'Sweets Box & Festival Cash Bonus', quantity: 4, plannedUnitCost: 1100, actualTotalSpent: 0, status: 'Planned' }
    ]
  },
  pongal: {
    label: 'Pongal / Makar Sankranti',
    badge: 'Pongal',
    defaultBudget: 20000,
    items: [
      { id: 'p1', recipient: 'Parents & Grandparents', group: 'Immediate Family', giftIdea: 'Pure Silk Veshti & Kanchipuram Saree', quantity: 2, plannedUnitCost: 4500, actualTotalSpent: 8800, status: 'Purchased' },
      { id: 'p2', recipient: 'Sister & In-Laws', group: 'Extended Relatives', giftIdea: 'Brass Pongal Pot & Turmeric Set', quantity: 3, plannedUnitCost: 1800, actualTotalSpent: 0, status: 'Planned' },
      { id: 'p3', recipient: 'Kids in Family', group: 'Immediate Family', giftIdea: 'New Festive Outfits', quantity: 3, plannedUnitCost: 1200, actualTotalSpent: 3400, status: 'Gifted' },
      { id: 'p4', recipient: 'Support Staff & Helpers', group: 'Staff & Charity', giftIdea: 'Sugarcane, Sweets & Bonus', quantity: 4, plannedUnitCost: 750, actualTotalSpent: 0, status: 'Planned' }
    ]
  },
  eid: {
    label: 'Eid Mubarak & Eidi Planner',
    badge: 'Eid',
    defaultBudget: 25000,
    items: [
      { id: 'e1', recipient: 'Parents', group: 'Immediate Family', giftIdea: 'Kashmiri Shawl & Attar Gift Set', quantity: 2, plannedUnitCost: 3500, actualTotalSpent: 6800, status: 'Purchased' },
      { id: 'e2', recipient: 'Nieces, Nephews & Kids', group: 'Extended Relatives', giftIdea: 'Eidi Envelopes', quantity: 8, plannedUnitCost: 500, actualTotalSpent: 4000, status: 'Wrapped' },
      { id: 'e3', recipient: 'Close Friends & Neighbours', group: 'Friends', giftIdea: 'Medjool Dates & Baklava Tin', quantity: 6, plannedUnitCost: 900, actualTotalSpent: 0, status: 'Planned' },
      { id: 'e4', recipient: 'Community / Zakat-al-Fitr', group: 'Staff & Charity', giftIdea: 'Festive Ration & Essentials Kit', quantity: 5, plannedUnitCost: 1200, actualTotalSpent: 0, status: 'Planned' }
    ]
  },
  christmas: {
    label: 'Christmas & New Year',
    badge: 'Christmas',
    defaultBudget: 22000,
    items: [
      { id: 'c1', recipient: 'Spouse & Kids', group: 'Immediate Family', giftIdea: 'Board Games, Books & Winter Jackets', quantity: 3, plannedUnitCost: 3200, actualTotalSpent: 9200, status: 'Wrapped' },
      { id: 'c2', recipient: 'Office Secret Santa', group: 'Colleagues & Clients', giftIdea: 'Artisan Coffee Mug & Roaster Pack', quantity: 2, plannedUnitCost: 1200, actualTotalSpent: 2300, status: 'Gifted' },
      { id: 'c3', recipient: 'Close Friends Circle', group: 'Friends', giftIdea: 'Plum Cake & Scented Candles', quantity: 6, plannedUnitCost: 750, actualTotalSpent: 0, status: 'Planned' },
      { id: 'c4', recipient: 'Orphanage / Shelter', group: 'Staff & Charity', giftIdea: 'Winter Blankets & Chocolates', quantity: 5, plannedUnitCost: 800, actualTotalSpent: 0, status: 'Planned' }
    ]
  },
  wedding: {
    label: 'Family Wedding Return Gifts',
    badge: 'Wedding',
    defaultBudget: 60000,
    items: [
      { id: 'w1', recipient: 'Elders & VVIP Relatives', group: 'Extended Relatives', giftIdea: 'German Silver Diya & Silk Velvet Box', quantity: 12, plannedUnitCost: 1400, actualTotalSpent: 16200, status: 'Purchased' },
      { id: 'w2', recipient: 'Wedding Guests (Thamboolam)', group: 'Friends', giftIdea: 'Brass Bowl, Coconut & Haldi-Kumkum', quantity: 100, plannedUnitCost: 220, actualTotalSpent: 0, status: 'Planned' },
      { id: 'w3', recipient: 'Bridesmaids & Groomsmen', group: 'Friends', giftIdea: 'Personalized Hampers & Stole', quantity: 10, plannedUnitCost: 1100, actualTotalSpent: 10500, status: 'Wrapped' },
      { id: 'w4', recipient: 'Event Coordinators & Drivers', group: 'Staff & Charity', giftIdea: 'Sweets Box & Shagun Envelopes', quantity: 10, plannedUnitCost: 600, actualTotalSpent: 0, status: 'Planned' }
    ]
  }
};

const GROUPS: RecipientGroup[] = [
  'Immediate Family',
  'Extended Relatives',
  'Friends',
  'Colleagues & Clients',
  'Staff & Charity'
];

const STATUS_ORDER: GiftStatus[] = ['Planned', 'Purchased', 'Wrapped', 'Gifted'];

const STATUS_BADGE: Record<GiftStatus, string> = {
  Planned: 'bg-slate-100 text-slate-700 border-slate-200',
  Purchased: 'bg-amber-50 text-amber-700 border-amber-200',
  Wrapped: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Gifted: 'bg-emerald-50 text-emerald-700 border-emerald-200'
};

export const FestivalGiftPlannerPage: React.FC<{ onBack?: () => void }> = () => {
  const [occasion, setOccasion] = useState<OccasionKey>('diwali');
  const [totalBudget, setTotalBudget] = useState<number>(OCCASION_PRESETS.diwali.defaultBudget);
  const [items, setItems] = useState<GiftItem[]>(OCCASION_PRESETS.diwali.items);

  const [searchTerm, setSearchTerm] = useState('');
  const [groupFilter, setGroupFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // New recipient form
  const [newRecipient, setNewRecipient] = useState('');
  const [newGroup, setNewGroup] = useState<RecipientGroup>('Immediate Family');
  const [newGiftIdea, setNewGiftIdea] = useState('');
  const [newQty, setNewQty] = useState<number>(1);
  const [newUnitCost, setNewUnitCost] = useState<number>(1000);

  const handleOccasionChange = (key: OccasionKey) => {
    const preset = OCCASION_PRESETS[key];
    setOccasion(key);
    setTotalBudget(preset.defaultBudget);
    setItems(preset.items.map(item => ({ ...item })));
    setGroupFilter('ALL');
    setStatusFilter('ALL');
    setSearchTerm('');
  };

  const handleReset = () => {
    handleOccasionChange(occasion);
  };

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRecipient.trim() || !newGiftIdea.trim()) return;
    const created: GiftItem = {
      id: `gift_${Date.now()}`,
      recipient: newRecipient.trim(),
      group: newGroup,
      giftIdea: newGiftIdea.trim(),
      quantity: Math.max(1, Math.round(newQty || 1)),
      plannedUnitCost: Math.max(0, Math.round(newUnitCost || 0)),
      actualTotalSpent: 0,
      status: 'Planned'
    };
    setItems(prev => [created, ...prev]);
    setNewRecipient('');
    setNewGiftIdea('');
    setNewQty(1);
    setNewUnitCost(1000);
  };

  const handleUpdateItem = (id: string, patch: Partial<GiftItem>) => {
    setItems(prev => prev.map(it => (it.id === id ? { ...it, ...patch } : it)));
  };

  const handleCycleStatus = (id: string, current: GiftStatus) => {
    const nextIdx = (STATUS_ORDER.indexOf(current) + 1) % STATUS_ORDER.length;
    const nextStatus = STATUS_ORDER[nextIdx];
    setItems(prev =>
      prev.map(it => {
        if (it.id !== id) return it;
        const autoSpent =
          nextStatus !== 'Planned' && it.actualTotalSpent === 0
            ? it.quantity * it.plannedUnitCost
            : it.actualTotalSpent;
        return { ...it, status: nextStatus, actualTotalSpent: autoSpent };
      })
    );
  };

  const handleDeleteItem = (id: string) => {
    setItems(prev => prev.filter(it => it.id !== id));
  };

  const metrics = useMemo(() => {
    const totalPlanned = items.reduce((sum, it) => sum + it.quantity * it.plannedUnitCost, 0);
    const totalActual = items.reduce((sum, it) => sum + it.actualTotalSpent, 0);
    const totalUnits = items.reduce((sum, it) => sum + it.quantity, 0);
    const completedRows = items.filter(it => it.status !== 'Planned').length;
    const remainingVsPlanned = totalBudget - totalPlanned;
    const remainingVsActual = totalBudget - totalActual;
    const effectiveSpend = Math.max(totalPlanned, totalActual);
    const budgetUsagePct = totalBudget > 0 ? Math.min(100, (totalPlanned / totalBudget) * 100) : 0;

    const groupBreakdown = GROUPS.map(group => {
      const groupItems = items.filter(it => it.group === group);
      const planned = groupItems.reduce((sum, it) => sum + it.quantity * it.plannedUnitCost, 0);
      const actual = groupItems.reduce((sum, it) => sum + it.actualTotalSpent, 0);
      return {
        group,
        count: groupItems.length,
        planned,
        actual,
        sharePct: totalPlanned > 0 ? Math.round((planned / totalPlanned) * 100) : 0
      };
    }).filter(g => g.count > 0 || g.planned > 0);

    return {
      totalPlanned,
      totalActual,
      totalUnits,
      completedRows,
      remainingVsPlanned,
      remainingVsActual,
      effectiveSpend,
      budgetUsagePct,
      groupBreakdown
    };
  }, [items, totalBudget]);

  const filteredItems = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return items.filter(it => {
      if (groupFilter !== 'ALL' && it.group !== groupFilter) return false;
      if (statusFilter !== 'ALL' && it.status !== statusFilter) return false;
      if (q && !it.recipient.toLowerCase().includes(q) && !it.giftIdea.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [items, searchTerm, groupFilter, statusFilter]);

  const handleExportCsv = () => {
    const header = 'Recipient,Group,Gift Idea,Quantity,Planned Unit Cost,Planned Total,Actual Spent,Status\n';
    const rows = items
      .map(it => {
        const plannedTotal = it.quantity * it.plannedUnitCost;
        const escape = (val: string) => `"${val.replace(/"/g, '""')}"`;
        return [
          escape(it.recipient),
          escape(it.group),
          escape(it.giftIdea),
          it.quantity,
          it.plannedUnitCost,
          plannedTotal,
          it.actualTotalSpent,
          it.status
        ].join(',');
      })
      .join('\n');

    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${occasion}_gift_budget_plan.csv`;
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
            <span>Celebration Budget Organizer</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mt-1">
            Festival &amp; Wedding Gift Budget Planner
          </h1>
          <p className="text-slate-500 text-sm mt-1 max-w-2xl">
            Organize recipient lists, compare planned vs actual gift spending, and stay within budget across Indian festivals and family celebrations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {(Object.keys(OCCASION_PRESETS) as OccasionKey[]).map(key => (
            <button
              key={key}
              type="button"
              onClick={() => handleOccasionChange(key)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all border ${
                occasion === key
                  ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-rose-300'
              }`}
            >
              {OCCASION_PRESETS[key].badge}
            </button>
          ))}
          <button
            type="button"
            onClick={handleReset}
            title="Reset current occasion preset"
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

      {/* Over-budget warning */}
      {metrics.remainingVsPlanned < 0 && (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 flex items-center gap-3 text-rose-800">
          <AlertTriangle size={20} className="text-rose-600 shrink-0" />
          <div className="text-sm">
            <span className="font-bold">Planned gifts exceed your budget by {formatINR(Math.abs(metrics.remainingVsPlanned))}.</span>{' '}
            Adjust recipient quantities or increase your budget cap below.
          </div>
        </div>
      )}

      {/* Top KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-400">
            <span>Total Gift Budget</span>
            <Wallet size={16} className="text-indigo-500" />
          </div>
          <div className="mt-2 flex items-center gap-2">
            <span className="text-lg font-extrabold text-slate-400">₹</span>
            <input
              type="number"
              min={0}
              step={500}
              value={totalBudget}
              onChange={e => setTotalBudget(Math.max(0, Number(e.target.value) || 0))}
              aria-label="Total gift budget cap"
              className="w-full text-2xl font-extrabold text-slate-900 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
            />
          </div>
          <div className="mt-3">
            <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  metrics.remainingVsPlanned < 0 ? 'bg-rose-500' : 'bg-indigo-600'
                }`}
                style={{ width: `${Math.min(100, metrics.budgetUsagePct)}%` }}
              />
            </div>
            <p className="text-[11px] text-slate-500 mt-1.5 font-medium">
              {Math.round(metrics.budgetUsagePct)}% of cap allocated ({OCCASION_PRESETS[occasion].label})
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-400">
            <span>Planned Allocation</span>
            <Gift size={16} className="text-rose-500" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900">
            {formatINR(metrics.totalPlanned)}
          </div>
          <p className="text-xs font-semibold mt-2 text-slate-500">
            Across {items.length} entries ({metrics.totalUnits} total gift units)
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-400">
            <span>Actual Spent So Far</span>
            <CheckCircle2 size={16} className="text-emerald-500" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-emerald-700">
            {formatINR(metrics.totalActual)}
          </div>
          <p className="text-xs font-semibold mt-2 text-slate-500">
            {metrics.completedRows} of {items.length} groups purchased or gifted
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-400">
            <span>Budget Headroom</span>
            <Package size={16} className="text-amber-500" />
          </div>
          <div
            className={`mt-2 text-2xl font-extrabold ${
              metrics.remainingVsPlanned >= 0 ? 'text-slate-900' : 'text-rose-600'
            }`}
          >
            {metrics.remainingVsPlanned >= 0
              ? formatINR(metrics.remainingVsPlanned)
              : `-${formatINR(Math.abs(metrics.remainingVsPlanned))}`}
          </div>
          <p className="text-xs font-semibold mt-2 text-slate-500">
            Unspent cash vs cap: {formatINR(metrics.remainingVsActual)}
          </p>
        </div>
      </div>

      {/* Main Split: Add Gift + Category Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Add Recipient Form */}
        <form
          onSubmit={handleAddItem}
          className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4"
        >
          <div className="flex items-center gap-2">
            <Users size={18} className="text-rose-600" />
            <h2 className="text-base font-bold text-slate-900">Add Recipient / Gift</h2>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Recipient / Family Name</label>
              <input
                type="text"
                required
                placeholder="e.g., Aunt Kavitha / Engineering Team"
                value={newRecipient}
                onChange={e => setNewRecipient(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-rose-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Relationship Group</label>
              <select
                value={newGroup}
                onChange={e => setNewGroup(e.target.value as RecipientGroup)}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-rose-500"
              >
                {GROUPS.map(g => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Planned Gift Idea</label>
              <input
                type="text"
                required
                placeholder="e.g., Silver Lamp / Gift Voucher"
                value={newGiftIdea}
                onChange={e => setNewGiftIdea(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-rose-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Qty</label>
                <input
                  type="number"
                  min={1}
                  value={newQty}
                  onChange={e => setNewQty(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-rose-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Unit Cost (₹)</label>
                <input
                  type="number"
                  min={0}
                  step={50}
                  value={newUnitCost}
                  onChange={e => setNewUnitCost(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-rose-500"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-2.5 px-4 bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm rounded-xl transition-colors flex items-center justify-center gap-2"
          >
            <Plus size={16} />
            <span>Add to Gift List ({formatINR(newQty * newUnitCost)})</span>
          </button>
        </form>

        {/* Group Breakdown Card */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-slate-900">Allocation by Relationship Group</h2>
              <span className="text-xs font-semibold text-slate-500">Click any status pill in the table to advance progress</span>
            </div>

            <div className="space-y-3.5">
              {metrics.groupBreakdown.map(row => (
                <div key={row.group} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-slate-700">
                      {row.group} <span className="text-slate-400">({row.count} entries)</span>
                    </span>
                    <span className="text-slate-900 font-bold">
                      {formatINR(row.planned)} ({row.sharePct}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-rose-500 to-amber-500 rounded-full transition-all"
                      style={{ width: `${row.sharePct}%` }}
                    />
                  </div>
                </div>
              ))}
              {metrics.groupBreakdown.length === 0 && (
                <p className="text-sm text-slate-400 py-8 text-center">Add recipients to view allocation breakdown.</p>
              )}
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span>Tip: Mark rows as Purchased/Wrapped/Gifted to auto-populate actual spend if left at ₹0.</span>
            <span className="font-bold text-slate-700">
              Avg Planned Cost / Unit: {metrics.totalUnits > 0 ? formatINR(metrics.totalPlanned / metrics.totalUnits) : '₹0'}
            </span>
          </div>
        </div>
      </div>

      {/* Recipient Table & Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search recipient or gift item..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-rose-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={groupFilter}
              onChange={e => setGroupFilter(e.target.value)}
              aria-label="Filter by group"
              className="px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl text-slate-700"
            >
              <option value="ALL">All Groups</option>
              {GROUPS.map(g => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              aria-label="Filter by status"
              className="px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl text-slate-700"
            >
              <option value="ALL">All Statuses</option>
              {STATUS_ORDER.map(s => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Recipient &amp; Group</th>
                <th className="py-3 px-4">Gift Idea</th>
                <th className="py-3 px-4 text-center">Qty</th>
                <th className="py-3 px-4 text-right">Unit Cost (₹)</th>
                <th className="py-3 px-4 text-right">Planned Total</th>
                <th className="py-3 px-4 text-right">Actual Spent (₹)</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredItems.map(it => {
                const rowPlanned = it.quantity * it.plannedUnitCost;
                return (
                  <tr key={it.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">{it.recipient}</div>
                      <div className="text-[11px] text-slate-500">{it.group}</div>
                    </td>
                    <td className="py-3 px-4">
                      <input
                        type="text"
                        value={it.giftIdea}
                        onChange={e => handleUpdateItem(it.id, { giftIdea: e.target.value })}
                        className="w-full min-w-[160px] px-2.5 py-1 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-rose-400"
                      />
                    </td>
                    <td className="py-3 px-4 text-center">
                      <input
                        type="number"
                        min={1}
                        value={it.quantity}
                        onChange={e => handleUpdateItem(it.id, { quantity: Math.max(1, Number(e.target.value) || 1) })}
                        className="w-16 px-2 py-1 text-xs text-center bg-white border border-slate-200 rounded-lg font-semibold"
                      />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <input
                        type="number"
                        min={0}
                        step={50}
                        value={it.plannedUnitCost}
                        onChange={e => handleUpdateItem(it.id, { plannedUnitCost: Math.max(0, Number(e.target.value) || 0) })}
                        className="w-24 px-2 py-1 text-xs text-right bg-white border border-slate-200 rounded-lg font-semibold"
                      />
                    </td>
                    <td className="py-3 px-4 text-right font-bold text-slate-800 whitespace-nowrap">
                      {formatINR(rowPlanned)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <input
                        type="number"
                        min={0}
                        step={50}
                        value={it.actualTotalSpent}
                        onChange={e => handleUpdateItem(it.id, { actualTotalSpent: Math.max(0, Number(e.target.value) || 0) })}
                        className="w-24 px-2 py-1 text-xs text-right bg-white border border-slate-200 rounded-lg font-semibold text-emerald-700"
                      />
                    </td>
                    <td className="py-3 px-4 text-center">
                      <button
                        type="button"
                        onClick={() => handleCycleStatus(it.id, it.status)}
                        title="Click to cycle gift status"
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-transform active:scale-95 ${STATUS_BADGE[it.status]}`}
                      >
                        {it.status}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteItem(it.id)}
                        aria-label={`Remove ${it.recipient}`}
                        className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors"
                      >
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                );
              })}

              {filteredItems.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-sm text-slate-400">
                    No gift entries match your current filter.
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
