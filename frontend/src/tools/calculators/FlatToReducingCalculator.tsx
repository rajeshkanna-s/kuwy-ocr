import React, { useState, useMemo } from 'react';
import { Percent, FileDown } from 'lucide-react';
import { exportCalculatorPdfReport } from '../../utils/exportCalculatorPdfReport';
import './calculators.css';

export const FlatToReducingCalculator: React.FC = () => {
  const [mode, setMode] = useState<'FLAT_TO_RED' | 'RED_TO_FLAT'>('FLAT_TO_RED');
  const [loanAmount, setLoanAmount] = useState<number>(600000);
  const [inputRate, setInputRate] = useState<number>(7.5);
  const [tenureMonths, setTenureMonths] = useState<number>(48);
  const [dealerPayoutPct, setDealerPayoutPct] = useState<number>(1.75);
  const [processingFee, setProcessingFee] = useState<number>(4500);

  const fmt = (n: number) =>
    Math.round(n).toLocaleString('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    });

  // Solve monthly IRR using Newton-Raphson / binary search for given Principal, EMI, Months
  const solveAnnualReducingRate = (principal: number, emi: number, months: number): number => {
    if (emi * months <= principal) return 0;
    let low = 0.0001;
    let high = 0.08; // up to 96% p.a.
    for (let iter = 0; iter < 60; iter++) {
      const mid = (low + high) / 2;
      const calcEmi = (principal * mid * Math.pow(1 + mid, months)) / (Math.pow(1 + mid, months) - 1);
      if (calcEmi > emi) {
        high = mid;
      } else {
        low = mid;
      }
    }
    return ((low + high) / 2) * 12 * 100;
  };

  const result = useMemo(() => {
    const P = Math.max(10000, loanAmount);
    const N = Math.max(6, tenureMonths);
    const years = N / 12;

    if (mode === 'FLAT_TO_RED') {
      const flatRate = inputRate;
      const totalInterest = P * (flatRate / 100) * years;
      const totalPayable = P + totalInterest;
      const emi = totalPayable / N;
      const effectiveReducingRate = solveAnnualReducingRate(P, emi, N);
      const dealerCommission = (P * dealerPayoutPct) / 100;
      const netDisbursedToLender = P + dealerCommission - processingFee;
      const lenderNetYieldIrr = solveAnnualReducingRate(netDisbursedToLender, emi, N);

      return {
        flatRate,
        reducingRate: effectiveReducingRate,
        emi: Math.round(emi),
        totalInterest: Math.round(totalInterest),
        totalPayable: Math.round(totalPayable),
        dealerCommission: Math.round(dealerCommission),
        lenderNetYieldIrr,
      };
    } else {
      const reducingRate = inputRate;
      const r = reducingRate / 12 / 100;
      const emi =
        r > 0 ? (P * r * Math.pow(1 + r, N)) / (Math.pow(1 + r, N) - 1) : P / N;
      const totalPayable = emi * N;
      const totalInterest = Math.max(0, totalPayable - P);
      const equivalentFlatRate = (totalInterest / P / years) * 100;
      const dealerCommission = (P * dealerPayoutPct) / 100;
      const netDisbursedToLender = P + dealerCommission - processingFee;
      const lenderNetYieldIrr = solveAnnualReducingRate(netDisbursedToLender, emi, N);

      return {
        flatRate: equivalentFlatRate,
        reducingRate,
        emi: Math.round(emi),
        totalInterest: Math.round(totalInterest),
        totalPayable: Math.round(totalPayable),
        dealerCommission: Math.round(dealerCommission),
        lenderNetYieldIrr,
      };
    }
  }, [mode, loanAmount, inputRate, tenureMonths, dealerPayoutPct, processingFee]);

  const handleDownloadPdf = () => {
    exportCalculatorPdfReport({
      title: 'Dealer Payout & Flat-to-Reducing IRR Rate Sheet',
      subtitle: 'Auto-Finance Flat Rate vs Reducing Balance IRR & Net Lender Yield Statement',
      category: 'Kuwy Auto-Finance Suite',
      metrics: [
        { label: 'Flat Interest Rate', value: `${result.flatRate.toFixed(2)}% p.a.` },
        { label: 'Effective Reducing IRR', value: `${result.reducingRate.toFixed(2)}% p.a.`, highlight: true },
        { label: 'Monthly EMI', value: fmt(result.emi) },
        { label: 'Dealer Payout Commission', value: fmt(result.dealerCommission), highlight: true },
      ],
      tables: [
        {
          heading: 'Interest Rate & Dealer Subvention Breakdown',
          headers: ['Metric', 'Value'],
          rows: [
            ['Loan Principal Amount', fmt(loanAmount)],
            ['Loan Tenure', `${tenureMonths} Months (${(tenureMonths / 12).toFixed(1)} Years)`],
            ['Flat Rate (p.a.)', `${result.flatRate.toFixed(2)}%`],
            ['Effective Reducing Rate (Customer IRR)', `${result.reducingRate.toFixed(2)}%`],
            ['Monthly EMI', fmt(result.emi)],
            ['Total Interest Outflow', fmt(result.totalInterest)],
            ['Dealer Payout (${dealerPayoutPct}%)', fmt(result.dealerCommission)],
            ['Processing Fee Collected', fmt(processingFee)],
            ['Lender Net Yield IRR (Post Dealer Payout)', `${result.lenderNetYieldIrr.toFixed(2)}% p.a.`],
          ],
        },
      ],
    });
  };

  return (
    <div className="container-xl py-3">
      <div className="bg-white rounded-4 border p-4 shadow-xs">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-4 pb-3 border-bottom">
          <div className="d-flex align-items-center gap-2.5">
            <div className="p-2.5 rounded-3 bg-danger text-white">
              <Percent size={22} />
            </div>
            <div>
              <h2 className="h5 fw-bold text-slate-900 mb-0">
                Dealer Payout &amp; Flat-to-Reducing Interest Rate Converter
              </h2>
              <p className="text-muted small mb-0">
                Convert quoted Flat Rate % to true Reducing Balance IRR % and compute Lender Net Yield after dealer payout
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
          <div className="col-12 col-lg-6">
            <div className="p-3.5 bg-light rounded-4 border">
              <div className="btn-group w-100 mb-3" role="group">
                <button
                  type="button"
                  className={`btn btn-sm fw-bold ${
                    mode === 'FLAT_TO_RED' ? 'btn-danger' : 'btn-outline-secondary'
                  }`}
                  onClick={() => {
                    setMode('FLAT_TO_RED');
                    setInputRate(7.5);
                  }}
                >
                  Flat Rate &rarr; Reducing IRR
                </button>
                <button
                  type="button"
                  className={`btn btn-sm fw-bold ${
                    mode === 'RED_TO_FLAT' ? 'btn-danger' : 'btn-outline-secondary'
                  }`}
                  onClick={() => {
                    setMode('RED_TO_FLAT');
                    setInputRate(13.5);
                  }}
                >
                  Reducing IRR &rarr; Flat Rate
                </button>
              </div>

              <div className="row g-3">
                <div className="col-6">
                  <label className="form-label small fw-bold">Loan Amount (₹)</label>
                  <input
                    type="number"
                    className="form-control form-control-sm"
                    value={loanAmount}
                    onChange={(e) => setLoanAmount(Number(e.target.value) || 0)}
                  />
                </div>
                <div className="col-6">
                  <label className="form-label small fw-bold">
                    {mode === 'FLAT_TO_RED' ? 'Quoted Flat Rate (% p.a.)' : 'Reducing Rate (% p.a.)'}
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    className="form-control form-control-sm"
                    value={inputRate}
                    onChange={(e) => setInputRate(Number(e.target.value) || 0)}
                  />
                </div>
                <div className="col-4">
                  <label className="form-label small fw-bold">Tenure (Months)</label>
                  <input
                    type="number"
                    className="form-control form-control-sm"
                    value={tenureMonths}
                    onChange={(e) => setTenureMonths(Number(e.target.value) || 12)}
                  />
                </div>
                <div className="col-4">
                  <label className="form-label small fw-bold">Dealer Payout (%)</label>
                  <input
                    type="number"
                    step="0.25"
                    className="form-control form-control-sm"
                    value={dealerPayoutPct}
                    onChange={(e) => setDealerPayoutPct(Number(e.target.value) || 0)}
                  />
                </div>
                <div className="col-4">
                  <label className="form-label small fw-bold">Proc. Fee (₹)</label>
                  <input
                    type="number"
                    className="form-control form-control-sm"
                    value={processingFee}
                    onChange={(e) => setProcessingFee(Number(e.target.value) || 0)}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="col-12 col-lg-6">
            <div className="row g-3">
              <div className="col-6">
                <div className="p-3 rounded-4 border bg-danger bg-opacity-10 border-danger border-opacity-25">
                  <span className="small text-muted d-block">Effective Reducing Rate</span>
                  <div className="h3 fw-bold text-danger mb-0">{result.reducingRate.toFixed(2)}%</div>
                  <span className="small text-muted">True Customer IRR p.a.</span>
                </div>
              </div>
              <div className="col-6">
                <div className="p-3 rounded-4 border bg-primary bg-opacity-10 border-primary border-opacity-25">
                  <span className="small text-muted d-block">Equivalent Flat Rate</span>
                  <div className="h3 fw-bold text-primary mb-0">{result.flatRate.toFixed(2)}%</div>
                  <span className="small text-muted">Flat Interest p.a.</span>
                </div>
              </div>
              <div className="col-12">
                <div className="p-3.5 rounded-4 border bg-white">
                  <div className="d-flex justify-content-between py-1.5 border-bottom small">
                    <span className="text-muted">Monthly EMI:</span>
                    <strong className="fs-6">{fmt(result.emi)}</strong>
                  </div>
                  <div className="d-flex justify-content-between py-1.5 border-bottom small">
                    <span className="text-muted">Total Interest Payable:</span>
                    <strong>{fmt(result.totalInterest)}</strong>
                  </div>
                  <div className="d-flex justify-content-between py-1.5 border-bottom small">
                    <span className="text-muted">Dealer Payout Commission ({dealerPayoutPct}%):</span>
                    <strong className="text-success">{fmt(result.dealerCommission)}</strong>
                  </div>
                  <div className="d-flex justify-content-between pt-2 small">
                    <span className="fw-bold">Net Lender Yield IRR (after Dealer Payout &amp; Fee):</span>
                    <strong className="text-primary">{result.lenderNetYieldIrr.toFixed(2)}% p.a.</strong>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
