import React, { useState, useMemo } from 'react';
import { ShieldCheck, FileDown } from 'lucide-react';
import { exportCalculatorPdfReport } from '../../utils/exportCalculatorPdfReport';
import './calculators.css';

const IRDAI_SLABS = [
  { id: '0_6M', label: 'Not exceeding 6 months', depPct: 5, yearsApprox: 0.5 },
  { id: '6M_1Y', label: '6 months to 1 year', depPct: 15, yearsApprox: 1 },
  { id: '1Y_2Y', label: '1 year to 2 years', depPct: 20, yearsApprox: 2 },
  { id: '2Y_3Y', label: '2 years to 3 years', depPct: 30, yearsApprox: 3 },
  { id: '3Y_4Y', label: '3 years to 4 years', depPct: 40, yearsApprox: 4 },
  { id: '4Y_5Y', label: '4 years to 5 years', depPct: 50, yearsApprox: 5 },
  { id: '5Y_PLUS', label: 'Exceeding 5 years (Market Agreed)', depPct: 60, yearsApprox: 6 },
];

export const VehicleIdvCalculator: React.FC = () => {
  const [exShowroomPrice, setExShowroomPrice] = useState<number>(1150000);
  const [accessoriesValue, setAccessoriesValue] = useState<number>(25000);
  const [selectedSlabId, setSelectedSlabId] = useState<string>('2Y_3Y');
  const [ncbDiscountPct, setNcbDiscountPct] = useState<number>(25);
  const [cubicCapacity, setCubicCapacity] = useState<'UNDER_1000' | '1000_1500' | 'ABOVE_1500'>('1000_1500');
  const [zeroDepAddOn, setZeroDepAddOn] = useState<boolean>(true);

  const fmt = (n: number) =>
    Math.round(n).toLocaleString('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    });

  const slab = IRDAI_SLABS.find((s) => s.id === selectedSlabId) || IRDAI_SLABS[3];

  const calc = useMemo(() => {
    const vehicleIdv = Math.round(exShowroomPrice * (1 - slab.depPct / 100));
    const accessoriesIdv = Math.round(accessoriesValue * (1 - slab.depPct / 100));
    const totalIdv = vehicleIdv + accessoriesIdv;

    // Own Damage (OD) base rate by CC
    const odRatePct = cubicCapacity === 'UNDER_1000' ? 3.12 : cubicCapacity === '1000_1500' ? 3.28 : 3.44;
    const basicOd = (totalIdv * odRatePct) / 100;
    const ncbSaving = (basicOd * ncbDiscountPct) / 100;
    const netOd = basicOd - ncbSaving;
    const zeroDepCost = zeroDepAddOn ? Math.round(totalIdv * 0.0065) : 0;

    // IRDAI Statutory Third-Party (TP) Private Car Premium
    const tpPremium = cubicCapacity === 'UNDER_1000' ? 2094 : cubicCapacity === '1000_1500' ? 3416 : 7897;
    const netPremiumBeforeGst = netOd + zeroDepCost + tpPremium;
    const gst18 = netPremiumBeforeGst * 0.18;
    const totalAnnualPremium = Math.round(netPremiumBeforeGst + gst18);

    // Typical Kuwy Used Car Loan LTV eligibility (85% of IDV)
    const maxLoanEligibility85 = Math.round(totalIdv * 0.85);

    return {
      depPct: slab.depPct,
      vehicleIdv,
      accessoriesIdv,
      totalIdv,
      basicOd: Math.round(basicOd),
      ncbSaving: Math.round(ncbSaving),
      zeroDepCost,
      tpPremium,
      gst18: Math.round(gst18),
      totalAnnualPremium,
      maxLoanEligibility85,
    };
  }, [exShowroomPrice, accessoriesValue, slab, ncbDiscountPct, cubicCapacity, zeroDepAddOn]);

  const handleDownloadPdf = () => {
    exportCalculatorPdfReport({
      title: 'Vehicle Depreciation & Insurance IDV Valuation Sheet',
      subtitle: `Age Bracket: ${slab.label} (${slab.depPct}% IRDAI Standard Depreciation)`,
      category: 'Kuwy Auto-Finance & Insurance Valuation Suite',
      metrics: [
        { label: 'Declared IDV Valuation', value: fmt(calc.totalIdv), highlight: true },
        { label: 'IRDAI Depreciation', value: `${calc.depPct}%` },
        { label: 'Est. Comprehensive Premium', value: fmt(calc.totalAnnualPremium) },
        { label: 'Max Used Loan LTV (85% IDV)', value: fmt(calc.maxLoanEligibility85), highlight: true },
      ],
      tables: [
        {
          heading: 'IDV & Motor Insurance Premium Breakdown',
          headers: ['Valuation / Premium Component', 'Amount'],
          rows: [
            ['Original Ex-Showroom Invoice Price', fmt(exShowroomPrice)],
            ['Non-Electrical / Electrical Accessories', fmt(accessoriesValue)],
            ['Applicable IRDAI Depreciation Rate', `${calc.depPct}% (${slab.label})`],
            ['Net Insured Declared Value (Total IDV)', fmt(calc.totalIdv)],
            ['Basic Own-Damage (OD) Premium', fmt(calc.basicOd)],
            [`No-Claim Bonus (NCB ${ncbDiscountPct}% Discount)`, `- ${fmt(calc.ncbSaving)}`],
            ['Zero-Depreciation Bumper-to-Bumper Add-On', fmt(calc.zeroDepCost)],
            ['Statutory Third-Party (TP) Liability Cover', fmt(calc.tpPremium)],
            ['18% GST on Motor Insurance', fmt(calc.gst18)],
            ['Total Payable Comprehensive Insurance Premium', fmt(calc.totalAnnualPremium)],
            ['Indicative Used-Car Loan Sanction Limit (85% of IDV)', fmt(calc.maxLoanEligibility85)],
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
              <ShieldCheck size={22} />
            </div>
            <div>
              <h2 className="h5 fw-bold text-slate-900 mb-0">
                Vehicle Depreciation &amp; Insurance IDV Estimator
              </h2>
              <p className="text-muted small mb-0">
                IRDAI standard motor depreciation slabs, Insured Declared Value (IDV), comprehensive premium, and Used Loan LTV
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
              <div className="mb-3">
                <label className="form-label small fw-bold d-flex justify-content-between">
                  <span>Ex-Showroom Price (₹)</span>
                  <strong className="text-danger">{fmt(exShowroomPrice)}</strong>
                </label>
                <input
                  type="range"
                  className="form-range"
                  min={300000}
                  max={5000000}
                  step={25000}
                  value={exShowroomPrice}
                  onChange={(e) => setExShowroomPrice(Number(e.target.value))}
                />
              </div>

              <div className="row g-3">
                <div className="col-12">
                  <label className="form-label small fw-bold">Vehicle Age (IRDAI Depreciation Slab)</label>
                  <select
                    className="form-select form-select-sm fw-semibold"
                    value={selectedSlabId}
                    onChange={(e) => setSelectedSlabId(e.target.value)}
                  >
                    {IRDAI_SLABS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label} — {s.depPct}% Depreciation
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-6">
                  <label className="form-label small fw-bold">Engine Cubic Capacity</label>
                  <select
                    className="form-select form-select-sm"
                    value={cubicCapacity}
                    onChange={(e) => setCubicCapacity(e.target.value as any)}
                  >
                    <option value="UNDER_1000">Up to 1000 cc</option>
                    <option value="1000_1500">1000 cc – 1500 cc</option>
                    <option value="ABOVE_1500">Above 1500 cc (SUV/Sedan)</option>
                  </select>
                </div>

                <div className="col-6">
                  <label className="form-label small fw-bold">No-Claim Bonus (NCB %)</label>
                  <select
                    className="form-select form-select-sm"
                    value={ncbDiscountPct}
                    onChange={(e) => setNcbDiscountPct(Number(e.target.value))}
                  >
                    {[0, 20, 25, 35, 45, 50].map((pct) => (
                      <option key={pct} value={pct}>
                        {pct}% NCB Discount
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-6">
                  <label className="form-label small fw-bold">Accessories Value (₹)</label>
                  <input
                    type="number"
                    className="form-control form-control-sm"
                    value={accessoriesValue}
                    onChange={(e) => setAccessoriesValue(Number(e.target.value) || 0)}
                  />
                </div>

                <div className="col-6 d-flex align-items-end">
                  <div className="form-check mb-1">
                    <input
                      type="checkbox"
                      className="form-check-input"
                      id="zeroDepCheck"
                      checked={zeroDepAddOn}
                      onChange={(e) => setZeroDepAddOn(e.target.checked)}
                    />
                    <label className="form-check-label small fw-bold" htmlFor="zeroDepCheck">
                      Include Zero-Dep Cover
                    </label>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="col-12 col-lg-6">
            <div className="row g-3">
              <div className="col-6">
                <div className="p-3 rounded-4 border bg-danger bg-opacity-10 border-danger border-opacity-25">
                  <span className="small text-muted d-block">Recommended IDV</span>
                  <div className="h4 fw-bold text-danger mb-0">{fmt(calc.totalIdv)}</div>
                  <span className="small text-muted">After {calc.depPct}% IRDAI depreciation</span>
                </div>
              </div>
              <div className="col-6">
                <div className="p-3 rounded-4 border bg-success bg-opacity-10 border-success border-opacity-25">
                  <span className="small text-muted d-block">Max Used Loan (85% IDV)</span>
                  <div className="h4 fw-bold text-success mb-0">{fmt(calc.maxLoanEligibility85)}</div>
                  <span className="small text-muted">Indicative Kuwy LTV Cap</span>
                </div>
              </div>
              <div className="col-12">
                <div className="p-3.5 rounded-4 border bg-white">
                  <div className="d-flex justify-content-between py-1.5 border-bottom small">
                    <span className="text-muted">Own-Damage (OD) Base Premium:</span>
                    <strong>{fmt(calc.basicOd)}</strong>
                  </div>
                  <div className="d-flex justify-content-between py-1.5 border-bottom small">
                    <span className="text-muted">NCB Discount ({ncbDiscountPct}%):</span>
                    <strong className="text-success">- {fmt(calc.ncbSaving)}</strong>
                  </div>
                  <div className="d-flex justify-content-between py-1.5 border-bottom small">
                    <span className="text-muted">Third-Party (TP) + Zero-Dep Add-On:</span>
                    <strong>{fmt(calc.tpPremium + calc.zeroDepCost)}</strong>
                  </div>
                  <div className="d-flex justify-content-between pt-2 small">
                    <span className="fw-bold">Est. Comprehensive Annual Premium (incl. 18% GST):</span>
                    <strong className="fs-6 text-primary">{fmt(calc.totalAnnualPremium)}</strong>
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
