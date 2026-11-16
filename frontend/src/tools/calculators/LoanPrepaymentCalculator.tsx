import React, { useState, useMemo } from 'react';
import { TrendingDown, FileDown } from 'lucide-react';
import { exportCalculatorPdfReport } from '../../utils/exportCalculatorPdfReport';
import './calculators.css';

export const LoanPrepaymentCalculator: React.FC = () => {
  const [loanAmount, setLoanAmount] = useState<number>(850000);
  const [annualRate, setAnnualRate] = useState<number>(10.5);
  const [tenureMonths, setTenureMonths] = useState<number>(60);
  const [emisPaid, setEmisPaid] = useState<number>(18);
  const [prepaymentType, setPrepaymentType] = useState<'FORECLOSE' | 'PARTIAL'>('PARTIAL');
  const [partialAmount, setPartialAmount] = useState<number>(200000);
  const [foreclosureFeePct, setForeclosureFeePct] = useState<number>(3.0);

  const fmt = (n: number) =>
    Math.round(n).toLocaleString('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    });

  const analysis = useMemo(() => {
    const r = annualRate / 12 / 100;
    const n = Math.max(12, tenureMonths);
    const paidMonths = Math.max(1, Math.min(emisPaid, n - 1));
    const emi =
      r > 0
        ? (loanAmount * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1)
        : loanAmount / n;

    // Simulate month-by-month up to paidMonths
    let balance = loanAmount;
    let interestPaidSoFar = 0;
    for (let m = 1; m <= paidMonths; m++) {
      const intPart = balance * r;
      const prinPart = emi - intPart;
      interestPaidSoFar += intPart;
      balance = Math.max(0, balance - prinPart);
    }

    const remainingMonthsOriginal = n - paidMonths;
    const remainingInterestOriginal = Math.max(0, emi * remainingMonthsOriginal - balance);

    if (prepaymentType === 'FORECLOSE') {
      const penalty = (balance * foreclosureFeePct) / 100;
      const gstOnPenalty = penalty * 0.18;
      const totalForeclosurePayable = balance + penalty + gstOnPenalty;
      const netInterestSaved = Math.max(0, remainingInterestOriginal - (penalty + gstOnPenalty));
      return {
        emi: Math.round(emi),
        outstandingPrincipal: Math.round(balance),
        interestPaidSoFar: Math.round(interestPaidSoFar),
        remainingInterestOriginal: Math.round(remainingInterestOriginal),
        penaltyWithGst: Math.round(penalty + gstOnPenalty),
        totalOutflowNow: Math.round(totalForeclosurePayable),
        newRemainingMonths: 0,
        monthsSaved: remainingMonthsOriginal,
        netInterestSaved: Math.round(netInterestSaved),
      };
    } else {
      const prepay = Math.min(balance - 1000, Math.max(0, partialAmount));
      const penalty = (prepay * foreclosureFeePct) / 100;
      const gstOnPenalty = penalty * 0.18;
      let newBalance = balance - prepay;
      let newMonths = 0;
      let newRemainingInterest = 0;
      while (newBalance > 1 && newMonths < 360) {
        const intPart = newBalance * r;
        const prinPart = Math.min(newBalance, emi - intPart);
        if (prinPart <= 0) break;
        newRemainingInterest += intPart;
        newBalance -= prinPart;
        newMonths++;
      }
      const netInterestSaved = Math.max(
        0,
        remainingInterestOriginal - newRemainingInterest - (penalty + gstOnPenalty)
      );
      return {
        emi: Math.round(emi),
        outstandingPrincipal: Math.round(balance),
        interestPaidSoFar: Math.round(interestPaidSoFar),
        remainingInterestOriginal: Math.round(remainingInterestOriginal),
        penaltyWithGst: Math.round(penalty + gstOnPenalty),
        totalOutflowNow: Math.round(prepay + penalty + gstOnPenalty),
        newRemainingMonths: newMonths,
        monthsSaved: Math.max(0, remainingMonthsOriginal - newMonths),
        netInterestSaved: Math.round(netInterestSaved),
      };
    }
  }, [loanAmount, annualRate, tenureMonths, emisPaid, prepaymentType, partialAmount, foreclosureFeePct]);

  const handleDownloadPdf = () => {
    exportCalculatorPdfReport({
      title: 'Loan Prepayment & Foreclosure Savings Statement',
      subtitle: `Mode: ${prepaymentType === 'FORECLOSE' ? 'Full Loan Foreclosure' : 'Part-Prepayment (Tenure Reduction)'}`,
      category: 'Kuwy Auto-Finance Suite',
      metrics: [
        { label: 'Current Monthly EMI', value: fmt(analysis.emi) },
        { label: 'Outstanding Principal', value: fmt(analysis.outstandingPrincipal) },
        { label: 'Net Interest Saved', value: fmt(analysis.netInterestSaved), highlight: true },
        { label: 'EMIs / Months Saved', value: `${analysis.monthsSaved} Months`, highlight: true },
      ],
      tables: [
        {
          heading: 'Foreclosure / Prepayment Financial Breakdown',
          headers: ['Component', 'Amount / Value'],
          rows: [
            ['Original Sanctioned Loan Amount', fmt(loanAmount)],
            ['Interest Rate (p.a.) & Original Tenure', `${annualRate}% for ${tenureMonths} months`],
            ['EMIs Paid So Far', `${emisPaid} months`],
            ['Current Outstanding Principal Balance', fmt(analysis.outstandingPrincipal)],
            ['Future Interest Without Prepayment', fmt(analysis.remainingInterestOriginal)],
            ['Prepayment / Foreclosure Penalty (incl. 18% GST)', fmt(analysis.penaltyWithGst)],
            ['Immediate Prepayment / Settlement Outflow', fmt(analysis.totalOutflowNow)],
            ['Revised Remaining Tenure', `${analysis.newRemainingMonths} months`],
            ['Net Interest Savings (After Penalty & GST)', fmt(analysis.netInterestSaved)],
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
              <TrendingDown size={22} />
            </div>
            <div>
              <h2 className="h5 fw-bold text-slate-900 mb-0">
                Loan Prepayment &amp; Foreclosure Savings Calculator
              </h2>
              <p className="text-muted small mb-0">
                Calculate exact principal outstanding, foreclosure charges + 18% GST, tenure reduction, and net interest saved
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
                    prepaymentType === 'PARTIAL' ? 'btn-danger' : 'btn-outline-secondary'
                  }`}
                  onClick={() => setPrepaymentType('PARTIAL')}
                >
                  Part-Prepayment (Lump Sum)
                </button>
                <button
                  type="button"
                  className={`btn btn-sm fw-bold ${
                    prepaymentType === 'FORECLOSE' ? 'btn-danger' : 'btn-outline-secondary'
                  }`}
                  onClick={() => setPrepaymentType('FORECLOSE')}
                >
                  Full Loan Foreclosure
                </button>
              </div>

              <div className="row g-3">
                <div className="col-6">
                  <label className="form-label small fw-bold">Sanctioned Loan (₹)</label>
                  <input
                    type="number"
                    className="form-control form-control-sm"
                    value={loanAmount}
                    onChange={(e) => setLoanAmount(Number(e.target.value) || 0)}
                  />
                </div>
                <div className="col-6">
                  <label className="form-label small fw-bold">Interest Rate (% p.a.)</label>
                  <input
                    type="number"
                    step="0.1"
                    className="form-control form-control-sm"
                    value={annualRate}
                    onChange={(e) => setAnnualRate(Number(e.target.value) || 0)}
                  />
                </div>
                <div className="col-6">
                  <label className="form-label small fw-bold">Total Tenure (Months)</label>
                  <input
                    type="number"
                    className="form-control form-control-sm"
                    value={tenureMonths}
                    onChange={(e) => setTenureMonths(Number(e.target.value) || 12)}
                  />
                </div>
                <div className="col-6">
                  <label className="form-label small fw-bold">EMIs Already Paid</label>
                  <input
                    type="number"
                    className="form-control form-control-sm"
                    value={emisPaid}
                    onChange={(e) => setEmisPaid(Number(e.target.value) || 1)}
                  />
                </div>
                {prepaymentType === 'PARTIAL' && (
                  <div className="col-6">
                    <label className="form-label small fw-bold">Part-Prepayment (₹)</label>
                    <input
                      type="number"
                      className="form-control form-control-sm"
                      value={partialAmount}
                      onChange={(e) => setPartialAmount(Number(e.target.value) || 0)}
                    />
                  </div>
                )}
                <div className={prepaymentType === 'PARTIAL' ? 'col-6' : 'col-12'}>
                  <label className="form-label small fw-bold">Foreclosure / Prepay Fee (%)</label>
                  <input
                    type="number"
                    step="0.25"
                    className="form-control form-control-sm"
                    value={foreclosureFeePct}
                    onChange={(e) => setForeclosureFeePct(Number(e.target.value) || 0)}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="col-12 col-lg-6">
            <div className="row g-3">
              <div className="col-6">
                <div className="p-3 rounded-4 border bg-success bg-opacity-10 border-success border-opacity-25">
                  <span className="small text-muted d-block">Net Interest Saved</span>
                  <div className="h4 fw-bold text-success mb-0">{fmt(analysis.netInterestSaved)}</div>
                  <span className="small text-muted">After penalty &amp; 18% GST</span>
                </div>
              </div>
              <div className="col-6">
                <div className="p-3 rounded-4 border bg-primary bg-opacity-10 border-primary border-opacity-25">
                  <span className="small text-muted d-block">Tenure Reduced By</span>
                  <div className="h4 fw-bold text-primary mb-0">{analysis.monthsSaved} Months</div>
                  <span className="small text-muted">New balance tenure: {analysis.newRemainingMonths} mo</span>
                </div>
              </div>
              <div className="col-12">
                <div className="p-3.5 rounded-4 border bg-white">
                  <div className="d-flex justify-content-between py-1.5 border-bottom small">
                    <span className="text-muted">Current Monthly EMI:</span>
                    <strong>{fmt(analysis.emi)}</strong>
                  </div>
                  <div className="d-flex justify-content-between py-1.5 border-bottom small">
                    <span className="text-muted">Principal Outstanding After {emisPaid} EMIs:</span>
                    <strong>{fmt(analysis.outstandingPrincipal)}</strong>
                  </div>
                  <div className="d-flex justify-content-between py-1.5 border-bottom small">
                    <span className="text-muted">Prepayment Fee + 18% GST:</span>
                    <strong className="text-danger">{fmt(analysis.penaltyWithGst)}</strong>
                  </div>
                  <div className="d-flex justify-content-between pt-2 small">
                    <span className="fw-bold">Total Immediate Settlement / Outflow:</span>
                    <strong className="fs-6 text-slate-900">{fmt(analysis.totalOutflowNow)}</strong>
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
