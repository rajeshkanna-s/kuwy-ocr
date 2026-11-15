import React, { useState, useMemo } from 'react';
import {
  Home,
  TrendingUp,
  Scale,
  Download,
  RefreshCw,
  CheckCircle2,
  Info,
  BarChart3
} from 'lucide-react';

interface YearlyProjection {
  year: number;
  propertyValue: number;
  remainingLoan: number;
  buyerEquity: number;
  buyerInvestedSurplus: number;
  buyerNetWorth: number;
  annualRentPaid: number;
  monthlyRentEndOfYear: number;
  renterNetWorth: number;
  buyerCumulativeOutflow: number;
  renterCumulativeOutflow: number;
  netAdvantageBuy: number;
}

const formatINR = (val: number): string =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(Number.isFinite(val) ? val : 0);

const formatCompactINR = (val: number): string => {
  const abs = Math.abs(val);
  const sign = val < 0 ? '-' : '';
  if (abs >= 1e7) return `${sign}₹${(abs / 1e7).toFixed(2)} Cr`;
  if (abs >= 1e5) return `${sign}₹${(abs / 1e5).toFixed(2)} L`;
  return formatINR(val);
};

export const RentVsBuyCalculatorPage: React.FC<{ onBack?: () => void }> = () => {
  // Buying inputs
  const [propertyPrice, setPropertyPrice] = useState<number>(8500000);
  const [downPaymentPct, setDownPaymentPct] = useState<number>(20);
  const [stampDutyPct, setStampDutyPct] = useState<number>(6);
  const [loanRatePct, setLoanRatePct] = useState<number>(8.5);
  const [loanTenureYears, setLoanTenureYears] = useState<number>(20);
  const [appreciationPct, setAppreciationPct] = useState<number>(6.0);
  const [monthlyMaintenance, setMonthlyMaintenance] = useState<number>(4500);
  const [maintenanceInflationPct, setMaintenanceInflationPct] = useState<number>(5.0);

  // Renting inputs
  const [monthlyRent, setMonthlyRent] = useState<number>(28000);
  const [rentInflationPct, setRentInflationPct] = useState<number>(7.0);
  const [securityDepositMonths, setSecurityDepositMonths] = useState<number>(3);
  const [sipReturnPct, setSipReturnPct] = useState<number>(12.0);
  const [horizonYears, setHorizonYears] = useState<number>(20);
  const [showFullTable, setShowFullTable] = useState<boolean>(false);

  const handleReset = () => {
    setPropertyPrice(8500000);
    setDownPaymentPct(20);
    setStampDutyPct(6);
    setLoanRatePct(8.5);
    setLoanTenureYears(20);
    setAppreciationPct(6.0);
    setMonthlyMaintenance(4500);
    setMaintenanceInflationPct(5.0);
    setMonthlyRent(28000);
    setRentInflationPct(7.0);
    setSecurityDepositMonths(3);
    setSipReturnPct(12.0);
    setHorizonYears(20);
  };

  const analysis = useMemo(() => {
    const downPayment = (propertyPrice * downPaymentPct) / 100;
    const stampDuty = (propertyPrice * stampDutyPct) / 100;
    const loanPrincipal = Math.max(0, propertyPrice - downPayment);
    const securityDeposit = monthlyRent * securityDepositMonths;

    const totalMonthsLoan = loanTenureYears * 12;
    const rLoanMonthly = loanRatePct / 12 / 100;
    const rSipMonthly = sipReturnPct / 12 / 100;

    let monthlyEmi = 0;
    if (loanPrincipal > 0 && totalMonthsLoan > 0) {
      if (rLoanMonthly === 0) {
        monthlyEmi = loanPrincipal / totalMonthsLoan;
      } else {
        const factor = Math.pow(1 + rLoanMonthly, totalMonthsLoan);
        monthlyEmi = (loanPrincipal * rLoanMonthly * factor) / (factor - 1);
      }
    }

    const totalUpfrontBuyer = downPayment + stampDuty;
    // Renter keeps upfront cash difference invested from Day 1
    let renterCorpus = Math.max(0, totalUpfrontBuyer - securityDeposit);
    let buyerSurplusCorpus = Math.max(0, securityDeposit - totalUpfrontBuyer);

    let remainingLoan = loanPrincipal;
    let totalInterestPaid = 0;
    let buyerCumulativeOutflow = totalUpfrontBuyer;
    let renterCumulativeOutflow = securityDeposit;

    const projections: YearlyProjection[] = [];
    let breakEvenYear: number | null = null;

    for (let yr = 1; yr <= 30; yr++) {
      const currentMonthlyRent = monthlyRent * Math.pow(1 + rentInflationPct / 100, yr - 1);
      const currentMonthlyMaint = monthlyMaintenance * Math.pow(1 + maintenanceInflationPct / 100, yr - 1);
      let annualRentPaid = 0;

      for (let m = 1; m <= 12; m++) {
        const globalMonth = (yr - 1) * 12 + m;
        const activeEmi = globalMonth <= totalMonthsLoan && remainingLoan > 0.01 ? monthlyEmi : 0;

        if (activeEmi > 0) {
          const interestForMonth = remainingLoan * rLoanMonthly;
          const principalForMonth = Math.min(remainingLoan, Math.max(0, activeEmi - interestForMonth));
          remainingLoan = Math.max(0, remainingLoan - principalForMonth);
          totalInterestPaid += interestForMonth;
        }

        const buyerMonthOutflow = activeEmi + currentMonthlyMaint;
        const renterMonthOutflow = currentMonthlyRent;

        buyerCumulativeOutflow += buyerMonthOutflow;
        renterCumulativeOutflow += renterMonthOutflow;
        annualRentPaid += renterMonthOutflow;

        // Compound existing investment portfolios
        renterCorpus *= 1 + rSipMonthly;
        buyerSurplusCorpus *= 1 + rSipMonthly;

        // Whoever spends less in this month invests the monthly savings into SIP
        const diff = buyerMonthOutflow - renterMonthOutflow;
        if (diff > 0) {
          renterCorpus += diff;
        } else if (diff < 0) {
          buyerSurplusCorpus += Math.abs(diff);
        }
      }

      const propertyValue = propertyPrice * Math.pow(1 + appreciationPct / 100, yr);
      const buyerEquity = propertyValue - remainingLoan;
      const buyerNetWorth = buyerEquity + buyerSurplusCorpus;
      const renterNetWorth = renterCorpus + securityDeposit;
      const netAdvantageBuy = buyerNetWorth - renterNetWorth;

      if (breakEvenYear === null && netAdvantageBuy > 0) {
        breakEvenYear = yr;
      }

      projections.push({
        year: yr,
        propertyValue: Math.round(propertyValue),
        remainingLoan: Math.round(remainingLoan),
        buyerEquity: Math.round(buyerEquity),
        buyerInvestedSurplus: Math.round(buyerSurplusCorpus),
        buyerNetWorth: Math.round(buyerNetWorth),
        annualRentPaid: Math.round(annualRentPaid),
        monthlyRentEndOfYear: Math.round(currentMonthlyRent),
        renterNetWorth: Math.round(renterNetWorth),
        buyerCumulativeOutflow: Math.round(buyerCumulativeOutflow),
        renterCumulativeOutflow: Math.round(renterCumulativeOutflow),
        netAdvantageBuy: Math.round(netAdvantageBuy)
      });
    }

    const horizonSummary = projections[Math.min(29, Math.max(0, horizonYears - 1))];

    return {
      downPayment,
      stampDuty,
      loanPrincipal,
      securityDeposit,
      monthlyEmi: Math.round(monthlyEmi),
      totalInterestPaid: Math.round(totalInterestPaid),
      projections,
      horizonSummary,
      breakEvenYear
    };
  }, [
    propertyPrice,
    downPaymentPct,
    stampDutyPct,
    loanRatePct,
    loanTenureYears,
    appreciationPct,
    monthlyMaintenance,
    maintenanceInflationPct,
    monthlyRent,
    rentInflationPct,
    securityDepositMonths,
    sipReturnPct,
    horizonYears
  ]);

  const activeRows = analysis.projections.slice(0, horizonYears);
  const maxChartValue = useMemo(() => {
    const peak = activeRows.reduce(
      (max, row) => Math.max(max, row.buyerNetWorth, row.renterNetWorth),
      1
    );
    return peak * 1.08;
  }, [activeRows]);

  const svgPoints = useMemo(() => {
    const width = 720;
    const height = 240;
    const padX = 16;
    const padY = 16;
    const plotW = width - padX * 2;
    const plotH = height - padY * 2;

    const toPoints = (getter: (r: YearlyProjection) => number) =>
      activeRows
        .map((row, idx) => {
          const x = padX + (activeRows.length > 1 ? (idx / (activeRows.length - 1)) * plotW : plotW / 2);
          const y = padY + plotH - (getter(row) / maxChartValue) * plotH;
          return `${x.toFixed(1)},${y.toFixed(1)}`;
        })
        .join(' ');

    return {
      width,
      height,
      buyerPath: toPoints(r => r.buyerNetWorth),
      renterPath: toPoints(r => r.renterNetWorth)
    };
  }, [activeRows, maxChartValue]);

  const buyWinsAtHorizon = analysis.horizonSummary.netAdvantageBuy >= 0;

  const handleExportCsv = () => {
    const header =
      'Year,Property Value,Remaining Loan,Buyer Surplus SIP,Buyer Net Worth,Annual Rent,Monthly Rent,Renter Net Worth,Buy Advantage\n';
    const rows = analysis.projections
      .map(
        r =>
          `${r.year},${r.propertyValue},${r.remainingLoan},${r.buyerInvestedSurplus},${r.buyerNetWorth},${r.annualRentPaid},${r.monthlyRentEndOfYear},${r.renterNetWorth},${r.netAdvantageBuy}`
      )
      .join('\n');

    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'rent_vs_buy_30yr_comparison.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6 bg-slate-50 min-h-screen">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="flex items-center gap-2 text-indigo-600 font-bold text-xs tracking-wider uppercase">
            <Scale size={15} />
            <span>Real Estate Decision Engine</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mt-1">
            Rent vs Buy Home Calculator (30-Year Projection)
          </h1>
          <p className="text-slate-500 text-sm mt-1 max-w-2xl">
            Compare owning a home in India against renting and investing your down payment &amp; EMI-to-rent savings in a mutual fund SIP.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start md:self-center">
          <button
            type="button"
            onClick={handleReset}
            className="px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 flex items-center gap-1.5"
          >
            <RefreshCw size={14} />
            <span>Reset Defaults</span>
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

      {/* Verdict Banner */}
      <div
        className={`rounded-3xl p-6 border shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
          buyWinsAtHorizon
            ? 'bg-gradient-to-r from-emerald-50 to-teal-50 border-emerald-200'
            : 'bg-gradient-to-r from-indigo-50 to-sky-50 border-indigo-200'
        }`}
      >
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wide bg-white/80 text-slate-800 border border-slate-200">
            <CheckCircle2 size={14} className={buyWinsAtHorizon ? 'text-emerald-600' : 'text-indigo-600'} />
            <span>Year {horizonYears} Financial Verdict</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
            {buyWinsAtHorizon
              ? `Buying a Home comes ahead by ${formatCompactINR(analysis.horizonSummary.netAdvantageBuy)}`
              : `Renting + SIP Investing comes ahead by ${formatCompactINR(Math.abs(analysis.horizonSummary.netAdvantageBuy))}`}
          </h2>
          <p className="text-sm text-slate-600">
            Monthly Home Loan EMI: <span className="font-bold text-slate-900">{formatINR(analysis.monthlyEmi)}</span>{' '}
            vs Year-1 Monthly Rent: <span className="font-bold text-slate-900">{formatINR(monthlyRent)}</span>{' '}
            {analysis.breakEvenYear !== null
              ? `• Buying overtakes renting at Year ${analysis.breakEvenYear}`
              : '• Renting + SIP leads throughout the entire 30-year simulation'}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 shrink-0">
          <div className="bg-white/90 border border-slate-200 rounded-2xl p-3.5 min-w-[155px]">
            <div className="text-[11px] font-bold uppercase text-slate-400">Buyer Net Worth</div>
            <div className="text-lg font-extrabold text-emerald-700 mt-0.5">
              {formatCompactINR(analysis.horizonSummary.buyerNetWorth)}
            </div>
            <div className="text-[11px] text-slate-500">Property + Surplus SIP</div>
          </div>
          <div className="bg-white/90 border border-slate-200 rounded-2xl p-3.5 min-w-[155px]">
            <div className="text-[11px] font-bold uppercase text-slate-400">Renter Net Worth</div>
            <div className="text-lg font-extrabold text-indigo-700 mt-0.5">
              {formatCompactINR(analysis.horizonSummary.renterNetWorth)}
            </div>
            <div className="text-[11px] text-slate-500">Investment + Deposit</div>
          </div>
        </div>
      </div>

      {/* Inputs Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Buying Card */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Home size={18} className="text-emerald-600" />
              <h3 className="text-base font-bold text-slate-900">Home Buying Parameters</h3>
            </div>
            <span className="text-xs font-bold px-2.5 py-1 bg-emerald-50 text-emerald-700 rounded-lg">
              Loan: {formatCompactINR(analysis.loanPrincipal)}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Property Price (₹)</label>
              <input
                type="number"
                min={500000}
                step={100000}
                value={propertyPrice}
                onChange={e => setPropertyPrice(Math.max(100000, Number(e.target.value) || 0))}
                className="w-full px-3 py-2 text-sm font-bold bg-slate-50 border border-slate-200 rounded-xl"
              />
              <span className="text-[11px] text-slate-400">{formatCompactINR(propertyPrice)}</span>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Down Payment (%)</label>
              <input
                type="number"
                min={0}
                max={90}
                step={1}
                value={downPaymentPct}
                onChange={e => setDownPaymentPct(Math.min(90, Math.max(0, Number(e.target.value) || 0)))}
                className="w-full px-3 py-2 text-sm font-bold bg-slate-50 border border-slate-200 rounded-xl"
              />
              <span className="text-[11px] text-slate-400">{formatCompactINR(analysis.downPayment)} upfront</span>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Stamp Duty &amp; Reg (%)</label>
              <input
                type="number"
                min={0}
                max={15}
                step={0.5}
                value={stampDutyPct}
                onChange={e => setStampDutyPct(Math.min(15, Math.max(0, Number(e.target.value) || 0)))}
                className="w-full px-3 py-2 text-sm font-bold bg-slate-50 border border-slate-200 rounded-xl"
              />
              <span className="text-[11px] text-slate-400">{formatCompactINR(analysis.stampDuty)} sunk fee</span>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Home Loan Interest (% p.a.)</label>
              <input
                type="number"
                min={1}
                max={20}
                step={0.1}
                value={loanRatePct}
                onChange={e => setLoanRatePct(Math.min(20, Math.max(1, Number(e.target.value) || 1)))}
                className="w-full px-3 py-2 text-sm font-bold bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Loan Tenure (Years: {loanTenureYears})</label>
              <input
                type="range"
                min={5}
                max={30}
                value={loanTenureYears}
                onChange={e => setLoanTenureYears(Number(e.target.value))}
                className="w-full accent-emerald-600 mt-2"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Property Appreciation (% / yr)</label>
              <input
                type="number"
                min={0}
                max={20}
                step={0.5}
                value={appreciationPct}
                onChange={e => setAppreciationPct(Math.min(20, Math.max(0, Number(e.target.value) || 0)))}
                className="w-full px-3 py-2 text-sm font-bold bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Monthly Maintenance (₹)</label>
              <input
                type="number"
                min={0}
                step={500}
                value={monthlyMaintenance}
                onChange={e => setMonthlyMaintenance(Math.max(0, Number(e.target.value) || 0))}
                className="w-full px-3 py-2 text-sm font-bold bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Maintenance Growth (% / yr)</label>
              <input
                type="number"
                min={0}
                max={15}
                step={0.5}
                value={maintenanceInflationPct}
                onChange={e => setMaintenanceInflationPct(Math.min(15, Math.max(0, Number(e.target.value) || 0)))}
                className="w-full px-3 py-2 text-sm font-bold bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>
          </div>
        </div>

        {/* Renting Card */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <TrendingUp size={18} className="text-indigo-600" />
              <h3 className="text-base font-bold text-slate-900">Renting &amp; Opportunity Cost</h3>
            </div>
            <span className="text-xs font-bold px-2.5 py-1 bg-indigo-50 text-indigo-700 rounded-lg">
              Horizon: {horizonYears} Years
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Current Monthly Rent (₹)</label>
              <input
                type="number"
                min={1000}
                step={1000}
                value={monthlyRent}
                onChange={e => setMonthlyRent(Math.max(0, Number(e.target.value) || 0))}
                className="w-full px-3 py-2 text-sm font-bold bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Annual Rent Escalation (% / yr)</label>
              <input
                type="number"
                min={0}
                max={20}
                step={0.5}
                value={rentInflationPct}
                onChange={e => setRentInflationPct(Math.min(20, Math.max(0, Number(e.target.value) || 0)))}
                className="w-full px-3 py-2 text-sm font-bold bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Investment Return / SIP (% p.a.)</label>
              <input
                type="number"
                min={1}
                max={25}
                step={0.5}
                value={sipReturnPct}
                onChange={e => setSipReturnPct(Math.min(25, Math.max(0, Number(e.target.value) || 0)))}
                className="w-full px-3 py-2 text-sm font-bold bg-slate-50 border border-slate-200 rounded-xl"
              />
              <span className="text-[11px] text-slate-400">Used for down payment &amp; monthly savings</span>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Security Deposit (Months Rent)</label>
              <input
                type="number"
                min={0}
                max={12}
                value={securityDepositMonths}
                onChange={e => setSecurityDepositMonths(Math.min(12, Math.max(0, Number(e.target.value) || 0)))}
                className="w-full px-3 py-2 text-sm font-bold bg-slate-50 border border-slate-200 rounded-xl"
              />
              <span className="text-[11px] text-slate-400">{formatINR(analysis.securityDeposit)} refundable</span>
            </div>

            <div className="sm:col-span-2">
              <div className="flex items-center justify-between text-xs font-bold text-slate-600 mb-1">
                <span>Comparison Horizon</span>
                <span className="text-indigo-600">{horizonYears} Years</span>
              </div>
              <input
                type="range"
                min={3}
                max={30}
                value={horizonYears}
                onChange={e => setHorizonYears(Number(e.target.value))}
                className="w-full accent-indigo-600"
              />
              <div className="flex justify-between text-[11px] text-slate-400 mt-1">
                <span>3 yrs</span>
                <span>15 yrs</span>
                <span>30 yrs</span>
              </div>
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-600 flex items-start gap-2">
            <Info size={15} className="text-indigo-500 shrink-0 mt-0.5" />
            <span>
              Upfront cash gap ({formatCompactINR(Math.max(0, analysis.downPayment + analysis.stampDuty - analysis.securityDeposit))}) is invested on Day 1 by the Renter. Once the home loan finishes, if Buyer outflow drops below Rent, the Buyer invests the monthly surplus at {sipReturnPct}% p.a.
            </span>
          </div>
        </div>
      </div>

      {/* SVG Wealth Trajectory Chart */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <BarChart3 size={18} className="text-indigo-600" />
              <span>Net Wealth Trajectory (Years 1 – {horizonYears})</span>
            </h3>
            <p className="text-xs text-slate-500">Property equity + post-loan surplus vs Renter SIP investment corpus</p>
          </div>

          <div className="flex items-center gap-4 text-xs font-bold">
            <span className="flex items-center gap-1.5 text-emerald-700">
              <span className="w-3 h-3 rounded-full bg-emerald-500 inline-block" />
              Buy Net Worth
            </span>
            <span className="flex items-center gap-1.5 text-indigo-700">
              <span className="w-3 h-3 rounded-full bg-indigo-600 inline-block" />
              Rent + SIP Net Worth
            </span>
          </div>
        </div>

        <div className="w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${svgPoints.width} ${svgPoints.height}`}
            className="w-full h-56 min-w-[480px] bg-slate-50/70 rounded-xl border border-slate-100"
            role="img"
            aria-label="Buy vs Rent net worth growth chart"
          >
            {[0.25, 0.5, 0.75].map(frac => {
              const y = 16 + (svgPoints.height - 32) * (1 - frac);
              return (
                <g key={frac}>
                  <line x1={16} x2={svgPoints.width - 16} y1={y} y2={y} stroke="#e2e8f0" strokeDasharray="4 4" />
                  <text x={22} y={y - 4} fontSize="10" fill="#64748b" fontWeight="600">
                    {formatCompactINR(maxChartValue * frac)}
                  </text>
                </g>
              );
            })}
            <polyline
              fill="none"
              stroke="#10b981"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={svgPoints.buyerPath}
            />
            <polyline
              fill="none"
              stroke="#4f46e5"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={svgPoints.renterPath}
            />
          </svg>
        </div>
      </div>

      {/* Expandable 30-Year Ledger */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100">
          <div>
            <h3 className="text-base font-bold text-slate-900">Year-by-Year Wealth Ledger</h3>
            <p className="text-xs text-slate-500">Full 30-year cash-flow and equity progression breakdown</p>
          </div>
          <button
            type="button"
            onClick={() => setShowFullTable(v => !v)}
            className="px-4 py-2 text-xs font-bold rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
          >
            {showFullTable ? 'Show Milestone Years (5, 10, 15, 20, 25, 30)' : 'Expand All 30 Years'}
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Year</th>
                <th className="py-3 px-4 text-right">Property Value</th>
                <th className="py-3 px-4 text-right">Loan Balance</th>
                <th className="py-3 px-4 text-right">Buyer Net Worth</th>
                <th className="py-3 px-4 text-right">Monthly Rent</th>
                <th className="py-3 px-4 text-right">Renter Net Worth</th>
                <th className="py-3 px-4 text-center">Winner</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
              {analysis.projections
                .filter(row => showFullTable || row.year === 1 || row.year % 5 === 0 || row.year === horizonYears)
                .map(row => {
                  const buyBetter = row.netAdvantageBuy >= 0;
                  return (
                    <tr
                      key={row.year}
                      className={row.year === horizonYears ? 'bg-indigo-50/50 font-semibold' : 'hover:bg-slate-50'}
                    >
                      <td className="py-3 px-4 font-bold text-slate-900">
                        Year {row.year} {row.year === horizonYears ? '(Selected)' : ''}
                      </td>
                      <td className="py-3 px-4 text-right text-slate-700">{formatCompactINR(row.propertyValue)}</td>
                      <td className="py-3 px-4 text-right text-slate-500">{formatCompactINR(row.remainingLoan)}</td>
                      <td className="py-3 px-4 text-right font-bold text-emerald-700">{formatCompactINR(row.buyerNetWorth)}</td>
                      <td className="py-3 px-4 text-right text-slate-600">{formatINR(row.monthlyRentEndOfYear)}/mo</td>
                      <td className="py-3 px-4 text-right font-bold text-indigo-700">{formatCompactINR(row.renterNetWorth)}</td>
                      <td className="py-3 px-4 text-center">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                            buyBetter ? 'bg-emerald-100 text-emerald-800' : 'bg-indigo-100 text-indigo-800'
                          }`}
                        >
                          {buyBetter ? `Buy (+${formatCompactINR(row.netAdvantageBuy)})` : `Rent (+${formatCompactINR(Math.abs(row.netAdvantageBuy))})`}
                        </span>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
