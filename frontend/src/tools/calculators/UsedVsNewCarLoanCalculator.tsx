import React, { useState, useMemo } from 'react';
import { Car, FileDown } from 'lucide-react';
import { exportCalculatorPdfReport } from '../../utils/exportCalculatorPdfReport';
import './calculators.css';

export const UsedVsNewCarLoanCalculator: React.FC = () => {
  // New Car Loan Inputs
  const [newPrice, setNewPrice] = useState<number>(1250000);
  const [newDownPct, setNewDownPct] = useState<number>(15);
  const [newRate, setNewRate] = useState<number>(8.85);
  const [newTenureYears, setNewTenureYears] = useState<number>(5);

  // Used Car Loan Inputs
  const [usedPrice, setUsedPrice] = useState<number>(780000);
  const [usedDownPct, setUsedDownPct] = useState<number>(20);
  const [usedRate, setUsedRate] = useState<number>(12.75);
  const [usedTenureYears, setUsedTenureYears] = useState<number>(4);

  const fmt = (n: number) =>
    Math.round(n).toLocaleString('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    });

  const calcVehicleLoan = (price: number, downPct: number, rate: number, years: number, isUsed: boolean) => {
    const downPayment = Math.round((price * downPct) / 100);
    const loanPrincipal = Math.max(0, price - downPayment);
    const months = Math.max(12, Math.round(years * 12));
    const r = rate / 12 / 100;
    const emi =
      r > 0
        ? Math.round((loanPrincipal * r * Math.pow(1 + r, months)) / (Math.pow(1 + r, months) - 1))
        : Math.round(loanPrincipal / months);
    const totalLoanRepayment = emi * months;
    const totalInterest = Math.max(0, totalLoanRepayment - loanPrincipal);
    // Estimated 4-year insurance + RTO transfer + depreciation impact
    const estInsuranceTotal = Math.round(price * (isUsed ? 0.065 : 0.085));
    const estResaleAfterTenure = Math.round(price * (isUsed ? 0.52 : 0.45));
    const totalOutflow = downPayment + totalLoanRepayment + estInsuranceTotal;
    const netOwnershipCost = totalOutflow - estResaleAfterTenure;

    return {
      price,
      downPayment,
      loanPrincipal,
      months,
      rate,
      emi,
      totalInterest,
      totalLoanRepayment,
      estInsuranceTotal,
      estResaleAfterTenure,
      totalOutflow,
      netOwnershipCost,
    };
  };

  const newRes = useMemo(
    () => calcVehicleLoan(newPrice, newDownPct, newRate, newTenureYears, false),
    [newPrice, newDownPct, newRate, newTenureYears]
  );

  const usedRes = useMemo(
    () => calcVehicleLoan(usedPrice, usedDownPct, usedRate, usedTenureYears, true),
    [usedPrice, usedDownPct, usedRate, usedTenureYears]
  );

  const netSavingsWithUsed = newRes.netOwnershipCost - usedRes.netOwnershipCost;
  const emiDifference = newRes.emi - usedRes.emi;

  const handleDownloadPdf = () => {
    exportCalculatorPdfReport({
      title: 'Used vs New Vehicle Loan Comparison Report',
      subtitle: 'Kuwy Auto-Finance Total Cost of Ownership (TCO) & EMI Spread Analysis',
      category: 'Kuwy Auto-Finance Suite',
      metrics: [
        { label: 'New Car Monthly EMI', value: fmt(newRes.emi) },
        { label: 'Used Car Monthly EMI', value: fmt(usedRes.emi) },
        { label: 'Monthly EMI Savings', value: fmt(Math.abs(emiDifference)), highlight: true },
        { label: 'Net Ownership Savings (Used)', value: fmt(netSavingsWithUsed), highlight: true },
      ],
      tables: [
        {
          heading: 'Side-by-Side Vehicle Loan & Ownership Comparison',
          headers: ['Parameter', 'New Vehicle Loan', 'Pre-Owned (Used) Vehicle Loan', 'Variance'],
          rows: [
            ['On-Road / Purchase Price', fmt(newRes.price), fmt(usedRes.price), fmt(newRes.price - usedRes.price)],
            ['Down Payment (Margin)', `${fmt(newRes.downPayment)} (${newDownPct}%)`, `${fmt(usedRes.downPayment)} (${usedDownPct}%)`, fmt(newRes.downPayment - usedRes.downPayment)],
            ['Financed Loan Amount', fmt(newRes.loanPrincipal), fmt(usedRes.loanPrincipal), fmt(newRes.loanPrincipal - usedRes.loanPrincipal)],
            ['Interest Rate (p.a.)', `${newRes.rate}%`, `${usedRes.rate}%`, `${(usedRes.rate - newRes.rate).toFixed(2)}% spread`],
            ['Monthly EMI', fmt(newRes.emi), fmt(usedRes.emi), fmt(newRes.emi - usedRes.emi)],
            ['Total Interest Payable', fmt(newRes.totalInterest), fmt(usedRes.totalInterest), fmt(newRes.totalInterest - usedRes.totalInterest)],
            ['Total Loan Repayment', fmt(newRes.totalLoanRepayment), fmt(usedRes.totalLoanRepayment), fmt(newRes.totalLoanRepayment - usedRes.totalLoanRepayment)],
            ['Est. Resale Value at End', fmt(newRes.estResaleAfterTenure), fmt(usedRes.estResaleAfterTenure), fmt(newRes.estResaleAfterTenure - usedRes.estResaleAfterTenure)],
            ['Net Cost of Ownership (TCO)', fmt(newRes.netOwnershipCost), fmt(usedRes.netOwnershipCost), fmt(netSavingsWithUsed)],
          ],
        },
      ],
      notes: [
        'Pre-owned vehicle loans typically carry a 3.0% to 4.5% higher APR than new car loans, but lower upfront capital and slower depreciation curves often yield significant Total Cost of Ownership (TCO) savings.',
      ],
    });
  };

  return (
    <div className="container-xl py-3">
      <div className="bg-white rounded-4 border p-4 shadow-xs mb-4">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-3 pb-3 border-bottom">
          <div className="d-flex align-items-center gap-2.5">
            <div className="p-2.5 rounded-3 bg-danger text-white">
              <Car size={22} />
            </div>
            <div>
              <h2 className="h5 fw-bold text-slate-900 mb-0">Used vs New Vehicle Loan Comparison</h2>
              <p className="text-muted small mb-0">
                Compare EMI, APR rate spread, LTV down-payment, depreciation, and Total Cost of Ownership (TCO)
              </p>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-danger btn-sm rounded-pill px-3.5 py-1.5 fw-bold d-inline-flex align-items-center gap-1.5"
            onClick={handleDownloadPdf}
          >
            <FileDown size={15} />
            <span>Download PDF Report</span>
          </button>
        </div>

        <div className="row g-4">
          {/* New Car Column */}
          <div className="col-12 col-lg-6">
            <div className="p-3.5 rounded-4 border bg-light h-100">
              <div className="d-flex align-items-center justify-content-between mb-3">
                <span className="badge bg-primary rounded-pill px-3 py-1 fw-bold">Option A: New Vehicle Loan</span>
                <span className="small text-muted fw-semibold">LTV: {100 - newDownPct}%</span>
              </div>

              <div className="mb-3">
                <label className="form-label small fw-bold d-flex justify-content-between">
                  <span>New Vehicle On-Road Price</span>
                  <strong className="text-primary">{fmt(newPrice)}</strong>
                </label>
                <input
                  type="range"
                  className="form-range"
                  min={400000}
                  max={5000000}
                  step={25000}
                  value={newPrice}
                  onChange={(e) => setNewPrice(Number(e.target.value))}
                />
              </div>

              <div className="row g-2 mb-3">
                <div className="col-4">
                  <label className="form-label small fw-bold">Down Payment %</label>
                  <input
                    type="number"
                    className="form-control form-control-sm"
                    min={0}
                    max={80}
                    value={newDownPct}
                    onChange={(e) => setNewDownPct(Number(e.target.value) || 0)}
                  />
                </div>
                <div className="col-4">
                  <label className="form-label small fw-bold">Interest Rate (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    className="form-control form-control-sm"
                    value={newRate}
                    onChange={(e) => setNewRate(Number(e.target.value) || 0)}
                  />
                </div>
                <div className="col-4">
                  <label className="form-label small fw-bold">Tenure (Years)</label>
                  <input
                    type="number"
                    min={1}
                    max={8}
                    className="form-control form-control-sm"
                    value={newTenureYears}
                    onChange={(e) => setNewTenureYears(Number(e.target.value) || 1)}
                  />
                </div>
              </div>

              <div className="bg-white rounded-3 border p-3">
                <div className="d-flex justify-content-between mb-1.5 small">
                  <span className="text-muted">Monthly EMI:</span>
                  <strong className="fs-6 text-primary">{fmt(newRes.emi)}/mo</strong>
                </div>
                <div className="d-flex justify-content-between mb-1 small">
                  <span className="text-muted">Financed Principal:</span>
                  <strong>{fmt(newRes.loanPrincipal)}</strong>
                </div>
                <div className="d-flex justify-content-between mb-1 small">
                  <span className="text-muted">Total Interest:</span>
                  <strong className="text-danger">{fmt(newRes.totalInterest)}</strong>
                </div>
                <div className="d-flex justify-content-between pt-2 border-top small">
                  <span className="fw-bold">Net Ownership Cost (after Resale):</span>
                  <strong className="text-dark">{fmt(newRes.netOwnershipCost)}</strong>
                </div>
              </div>
            </div>
          </div>

          {/* Used Car Column */}
          <div className="col-12 col-lg-6">
            <div className="p-3.5 rounded-4 border bg-light h-100">
              <div className="d-flex align-items-center justify-content-between mb-3">
                <span className="badge bg-success rounded-pill px-3 py-1 fw-bold">
                  Option B: Pre-Owned (Used) Vehicle Loan
                </span>
                <span className="small text-muted fw-semibold">LTV: {100 - usedDownPct}%</span>
              </div>

              <div className="mb-3">
                <label className="form-label small fw-bold d-flex justify-content-between">
                  <span>Used Vehicle Valuation Price</span>
                  <strong className="text-success">{fmt(usedPrice)}</strong>
                </label>
                <input
                  type="range"
                  className="form-range"
                  min={200000}
                  max={4000000}
                  step={20000}
                  value={usedPrice}
                  onChange={(e) => setUsedPrice(Number(e.target.value))}
                />
              </div>

              <div className="row g-2 mb-3">
                <div className="col-4">
                  <label className="form-label small fw-bold">Down Payment %</label>
                  <input
                    type="number"
                    className="form-control form-control-sm"
                    min={0}
                    max={80}
                    value={usedDownPct}
                    onChange={(e) => setUsedDownPct(Number(e.target.value) || 0)}
                  />
                </div>
                <div className="col-4">
                  <label className="form-label small fw-bold">Interest Rate (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    className="form-control form-control-sm"
                    value={usedRate}
                    onChange={(e) => setUsedRate(Number(e.target.value) || 0)}
                  />
                </div>
                <div className="col-4">
                  <label className="form-label small fw-bold">Tenure (Years)</label>
                  <input
                    type="number"
                    min={1}
                    max={7}
                    className="form-control form-control-sm"
                    value={usedTenureYears}
                    onChange={(e) => setUsedTenureYears(Number(e.target.value) || 1)}
                  />
                </div>
              </div>

              <div className="bg-white rounded-3 border p-3">
                <div className="d-flex justify-content-between mb-1.5 small">
                  <span className="text-muted">Monthly EMI:</span>
                  <strong className="fs-6 text-success">{fmt(usedRes.emi)}/mo</strong>
                </div>
                <div className="d-flex justify-content-between mb-1 small">
                  <span className="text-muted">Financed Principal:</span>
                  <strong>{fmt(usedRes.loanPrincipal)}</strong>
                </div>
                <div className="d-flex justify-content-between mb-1 small">
                  <span className="text-muted">Total Interest:</span>
                  <strong className="text-danger">{fmt(usedRes.totalInterest)}</strong>
                </div>
                <div className="d-flex justify-content-between pt-2 border-top small">
                  <span className="fw-bold">Net Ownership Cost (after Resale):</span>
                  <strong className="text-dark">{fmt(usedRes.netOwnershipCost)}</strong>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Verdict Banner */}
        <div className="mt-4 p-3.5 rounded-4 bg-success bg-opacity-10 border border-success border-opacity-25 d-flex flex-wrap align-items-center justify-content-between gap-3">
          <div>
            <span className="badge bg-success mb-1">Kuwy Auto-Finance Insight</span>
            <h6 className="fw-bold text-slate-900 mb-0">
              {netSavingsWithUsed >= 0
                ? `Choosing the Pre-Owned Vehicle saves ${fmt(netSavingsWithUsed)} in Net Ownership Cost and ${fmt(Math.max(0, emiDifference))}/month in EMI.`
                : `New Vehicle option has a lower Net Ownership Cost by ${fmt(Math.abs(netSavingsWithUsed))} due to lower interest rate (${newRate}% vs ${usedRate}%).`}
            </h6>
          </div>
        </div>
      </div>
    </div>
  );
};
