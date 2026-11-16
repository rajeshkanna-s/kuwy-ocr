import React, { useState, useRef, useEffect, Suspense, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Menu, Wrench, Home } from 'lucide-react';
import { getToolMetadata } from '@/services/toolMetadata';
import { ToolsSidebar, MENU_SECTIONS } from './ToolsSidebar';
import { SectionDashboard } from './SectionDashboard';
import { ToolsHome } from './ToolsHome';
import {
  CONVERTORS_TOOLS,
  BUSINESS_TAX_TOOLS,
  LOANS_EMI_TOOLS,
  INVESTMENTS_TOOLS,
  UTILITIES_TOOLS,
  DEV_TOOLKIT_TOOLS,
} from './dashboardData';
import './calculators/calculators.css';

// ── Lazy-loaded Calculators ──
const ProfitLossCalculator = React.lazy(() => import('./calculators/ProfitLossCalculator').then(m => ({ default: m.ProfitLossCalculator })));
const RoiCalculator = React.lazy(() => import('./calculators/RoiCalculator').then(m => ({ default: m.RoiCalculator })));
const BreakEvenCalculator = React.lazy(() => import('./calculators/BreakEvenCalculator').then(m => ({ default: m.BreakEvenCalculator })));
const IncomeTaxEstimator = React.lazy(() => import('./calculators/IncomeTaxEstimator').then(m => ({ default: m.IncomeTaxEstimator })));
const OldRegimeTaxCalculator = React.lazy(() => import('./calculators/OldRegimeTaxCalculator').then(m => ({ default: m.OldRegimeTaxCalculator })));
const NewRegimeTaxCalculator = React.lazy(() => import('./calculators/NewRegimeTaxCalculator').then(m => ({ default: m.NewRegimeTaxCalculator })));
const TaxCompareCalculator = React.lazy(() => import('./calculators/TaxCompareCalculator').then(m => ({ default: m.TaxCompareCalculator })));
const GstVatCalculator = React.lazy(() => import('./calculators/GstVatCalculator').then(m => ({ default: m.GstVatCalculator })));
const TdsCalculator = React.lazy(() => import('./calculators/TdsCalculator').then(m => ({ default: m.TdsCalculator })));
const BusinessValuationCalculator = React.lazy(() => import('./calculators/BusinessValuationCalculator').then(m => ({ default: m.BusinessValuationCalculator })));

// Loans & EMI & Auto-Finance
const UsedVsNewCarLoanCalculator = React.lazy(() => import('./calculators/UsedVsNewCarLoanCalculator').then(m => ({ default: m.UsedVsNewCarLoanCalculator })));
const LoanPrepaymentCalculator = React.lazy(() => import('./calculators/LoanPrepaymentCalculator').then(m => ({ default: m.LoanPrepaymentCalculator })));
const FlatToReducingCalculator = React.lazy(() => import('./calculators/FlatToReducingCalculator').then(m => ({ default: m.FlatToReducingCalculator })));
const VehicleIdvCalculator = React.lazy(() => import('./calculators/VehicleIdvCalculator').then(m => ({ default: m.VehicleIdvCalculator })));
const LoanCalculator = React.lazy(() => import('./calculators/LoanCalculator').then(m => ({ default: m.LoanCalculator })));
const EmiCalculator = React.lazy(() => import('./calculators/EmiCalculator').then(m => ({ default: m.EmiCalculator })));
const LoanCompareCalculator = React.lazy(() => import('./calculators/LoanCompareCalculator').then(m => ({ default: m.LoanCompareCalculator })));
const DtiCalculator = React.lazy(() => import('./calculators/DtiCalculator').then(m => ({ default: m.DtiCalculator })));
const LtvCalculator = React.lazy(() => import('./calculators/LtvCalculator').then(m => ({ default: m.LtvCalculator })));
const StandardCalculator = React.lazy(() => import('./calculators/StandardCalculator').then(m => ({ default: m.StandardCalculator })));

// Investments
const FdCalculator = React.lazy(() => import('./calculators/FdCalculator').then(m => ({ default: m.FdCalculator })));
const RdCalculator = React.lazy(() => import('./calculators/RdCalculator').then(m => ({ default: m.RdCalculator })));
const SipCalculator = React.lazy(() => import('./calculators/SipCalculator').then(m => ({ default: m.SipCalculator })));
const PreciousMetalsCalculator = React.lazy(() => import('./calculators/PreciousMetalsCalculator').then(m => ({ default: m.PreciousMetalsCalculator })));

// Utilities
const CurrencyCalculator = React.lazy(() => import('./calculators/CurrencyCalculator').then(m => ({ default: m.CurrencyCalculator })));
const PercentageCalculator = React.lazy(() => import('./calculators/PercentageCalculator').then(m => ({ default: m.PercentageCalculator })));
const ValueOfPercentageCalculator = React.lazy(() => import('./calculators/ValueOfPercentageCalculator').then(m => ({ default: m.ValueOfPercentageCalculator })));
const DobCalculator = React.lazy(() => import('./calculators/DobCalculator').then(m => ({ default: m.DobCalculator })));
const FindDayCalculator = React.lazy(() => import('./calculators/FindDayCalculator').then(m => ({ default: m.FindDayCalculator })));
const UnitConverterPage = React.lazy(() => import('./unit-converter/UnitConverterPage').then(m => ({ default: m.UnitConverterPage })));
const StartupNameCheckerPage = React.lazy(() => import('./startup-name-checker/StartupNameCheckerPage').then(m => ({ default: m.StartupNameCheckerPage })));
const SubscriptionOptimizerPage = React.lazy(() => import('./subscription-optimizer/SubscriptionOptimizerPage').then(m => ({ default: m.SubscriptionOptimizerPage })));
const DecisionMatrixPage = React.lazy(() => import('./decision-matrix/DecisionMatrixPage').then(m => ({ default: m.DecisionMatrixPage })));
const FestivalGiftPlannerPage = React.lazy(() => import('./festival-gift-planner/FestivalGiftPlannerPage').then(m => ({ default: m.FestivalGiftPlannerPage })));
const RentVsBuyCalculatorPage = React.lazy(() => import('./rent-vs-buy-calculator/RentVsBuyCalculatorPage').then(m => ({ default: m.RentVsBuyCalculatorPage })));
const MarriageBudgetPlannerPage = React.lazy(() => import('./marriage-budget-planner/MarriageBudgetPlannerPage').then(m => ({ default: m.MarriageBudgetPlannerPage })));
const TimeBoxerPage = React.lazy(() => import('./time-boxer/TimeBoxerPage').then(m => ({ default: m.TimeBoxerPage })));
const FireCalculatorPage = React.lazy(() => import('./fire-calculator/FireCalculatorPage').then(m => ({ default: m.FireCalculatorPage })));
const FitnessPlannerPage = React.lazy(() => import('./fitness-planner/FitnessPlannerPage').then(m => ({ default: m.FitnessPlannerPage })));
const BodyFatCalculatorPage = React.lazy(() => import('./body-fat-calculator/BodyFatCalculatorPage').then(m => ({ default: m.BodyFatCalculatorPage })));

// ── Lazy-loaded Developer Toolkit ──
const JsonFormatter = React.lazy(() => import('./dev-toolkit/JsonFormatter').then(m => ({ default: m.JsonFormatter })));
const JsonMinifier = React.lazy(() => import('./dev-toolkit/JsonMinifier').then(m => ({ default: m.JsonMinifier })));
const JsonValidator = React.lazy(() => import('./dev-toolkit/JsonValidator').then(m => ({ default: m.JsonValidator })));
const JsonComparator = React.lazy(() => import('./dev-toolkit/JsonComparator').then(m => ({ default: m.JsonComparator })));
const JsonToCsv = React.lazy(() => import('./dev-toolkit/JsonToCsv').then(m => ({ default: m.JsonToCsv })));
const JsonToXml = React.lazy(() => import('./dev-toolkit/JsonToXml').then(m => ({ default: m.JsonToXml })));
const JsonPathFinder = React.lazy(() => import('./dev-toolkit/JsonPathFinder').then(m => ({ default: m.JsonPathFinder })));
const JsonFlattener = React.lazy(() => import('./dev-toolkit/JsonFlattener').then(m => ({ default: m.JsonFlattener })));
const TextDiffChecker = React.lazy(() => import('./dev-toolkit/TextDiffChecker').then(m => ({ default: m.TextDiffChecker })));
const CodeDiffChecker = React.lazy(() => import('./dev-toolkit/CodeDiffChecker').then(m => ({ default: m.CodeDiffChecker })));
const FileContentComparator = React.lazy(() => import('./dev-toolkit/FileContentComparator').then(m => ({ default: m.FileContentComparator })));
const DuplicateLineFinder = React.lazy(() => import('./dev-toolkit/DuplicateLineFinder').then(m => ({ default: m.DuplicateLineFinder })));
const WordFrequencyCounter = React.lazy(() => import('./dev-toolkit/WordFrequencyCounter').then(m => ({ default: m.WordFrequencyCounter })));
const Base64Tool = React.lazy(() => import('./dev-toolkit/Base64Tool').then(m => ({ default: m.Base64Tool })));
const JwtDecoder = React.lazy(() => import('./dev-toolkit/JwtDecoder').then(m => ({ default: m.JwtDecoder })));
const UrlEncoderDecoder = React.lazy(() => import('./dev-toolkit/UrlEncoderDecoder').then(m => ({ default: m.UrlEncoderDecoder })));
const ImageToBase64Tool = React.lazy(() => import('./dev-toolkit/ImageToBase64Tool').then(m => ({ default: m.ImageToBase64Tool })));
const SqlFormatter = React.lazy(() => import('./dev-toolkit/SqlFormatter').then(m => ({ default: m.SqlFormatter })));
const CsvToJson = React.lazy(() => import('./dev-toolkit/CsvToJson').then(m => ({ default: m.CsvToJson })));
const StringCaseConverter = React.lazy(() => import('./dev-toolkit/StringCaseConverter').then(m => ({ default: m.StringCaseConverter })));
const UnixTimestampConverter = React.lazy(() => import('./dev-toolkit/UnixTimestampConverter').then(m => ({ default: m.UnixTimestampConverter })));
const HashGenerator = React.lazy(() => import('./dev-toolkit/HashGenerator').then(m => ({ default: m.HashGenerator })));
const PasswordStrengthChecker = React.lazy(() => import('./dev-toolkit/PasswordStrengthChecker').then(m => ({ default: m.PasswordStrengthChecker })));
const UuidGenerator = React.lazy(() => import('./dev-toolkit/UuidGenerator').then(m => ({ default: m.UuidGenerator })));
const RandomTokenGenerator = React.lazy(() => import('./dev-toolkit/RandomTokenGenerator').then(m => ({ default: m.RandomTokenGenerator })));
const SslCertChecker = React.lazy(() => import('./dev-toolkit/SslCertChecker').then(m => ({ default: m.SslCertChecker })));
const ColorConverter = React.lazy(() => import('./dev-toolkit/ColorConverter').then(m => ({ default: m.ColorConverter })));
const RegexTester = React.lazy(() => import('./dev-toolkit/RegexTester').then(m => ({ default: m.RegexTester })));
const CronExpressionBuilder = React.lazy(() => import('./dev-toolkit/CronExpressionBuilder').then(m => ({ default: m.CronExpressionBuilder })));
const CodeSyntaxChecker = React.lazy(() => import('./dev-toolkit/CodeSyntaxChecker').then(m => ({ default: m.CodeSyntaxChecker })));

// Tool component map
const TOOL_COMPONENTS: Record<string, React.ComponentType<any>> = {
  // Business & Tax
  'profit-loss-calculator': ProfitLossCalculator,
  'roi-calculator': RoiCalculator,
  'break-even-calculator': BreakEvenCalculator,
  'income-tax-estimator': IncomeTaxEstimator,
  'old-regime-tax': OldRegimeTaxCalculator,
  'new-regime-tax': NewRegimeTaxCalculator,
  'tax-compare': TaxCompareCalculator,
  'gst-vat-calculator': GstVatCalculator,
  'tds-calculator': TdsCalculator,
  'business-valuation': BusinessValuationCalculator,

  // Loans & EMI & Auto-Finance
  'used-vs-new-car-loan': UsedVsNewCarLoanCalculator,
  'loan-prepayment-calculator': LoanPrepaymentCalculator,
  'flat-to-reducing-calculator': FlatToReducingCalculator,
  'vehicle-idv-depreciation': VehicleIdvCalculator,
  'loan-calculator': LoanCalculator,
  'emi-calculator': EmiCalculator,
  'loan-compare': LoanCompareCalculator,
  'dti-calculator': DtiCalculator,
  'ltv-calculator': LtvCalculator,
  'standard-calculator': StandardCalculator,

  // Investments
  'fd-calculator': FdCalculator,
  'rd-calculator': RdCalculator,
  'sip-calculator': SipCalculator,
  'precious-metals-calculator': PreciousMetalsCalculator,

  // Utilities
  'unit-converter': UnitConverterPage,
  'currency-calculator': CurrencyCalculator,
  'percentage-calculator': PercentageCalculator,
  'value-of-percentage': ValueOfPercentageCalculator,
  'dob-calculator': DobCalculator,
  'find-day-calculator': FindDayCalculator,
  'startup-name-checker': StartupNameCheckerPage,
  'subscription-optimizer': SubscriptionOptimizerPage,
  'decision-matrix': DecisionMatrixPage,
  'festival-gift-planner': FestivalGiftPlannerPage,
  'rent-vs-buy-calculator': RentVsBuyCalculatorPage,
  'marriage-budget-planner': MarriageBudgetPlannerPage,
  'time-boxer': TimeBoxerPage,
  'fire-calculator': FireCalculatorPage,
  'fitness-nutrition-planner': FitnessPlannerPage,
  'body-fat-calculator': BodyFatCalculatorPage,

  // Developer Toolkit
  'dev-json-formatter': JsonFormatter,
  'dev-json-minifier': JsonMinifier,
  'dev-json-validator': JsonValidator,
  'dev-json-comparator': JsonComparator,
  'dev-json-to-csv': JsonToCsv,
  'dev-json-to-xml': JsonToXml,
  'dev-json-path': JsonPathFinder,
  'dev-json-flattener': JsonFlattener,
  'dev-text-diff': TextDiffChecker,
  'dev-code-diff': CodeDiffChecker,
  'dev-file-compare': FileContentComparator,
  'dev-duplicate-finder': DuplicateLineFinder,
  'dev-word-frequency': WordFrequencyCounter,
  'dev-base64': Base64Tool,
  'dev-jwt-decoder': JwtDecoder,
  'dev-url-encoder': UrlEncoderDecoder,
  'dev-image-base64': ImageToBase64Tool,
  'dev-sql-formatter': SqlFormatter,
  'dev-csv-to-json': CsvToJson,
  'dev-string-case': StringCaseConverter,
  'dev-unix-timestamp': UnixTimestampConverter,
  'dev-hash-generator': HashGenerator,
  'dev-password-checker': PasswordStrengthChecker,
  'dev-uuid-generator': UuidGenerator,
  'dev-token-generator': RandomTokenGenerator,
  'dev-ssl-checker': SslCertChecker,
  'dev-color-converter': ColorConverter,
  'dev-regex-tester': RegexTester,
  'dev-cron-builder': CronBuilderFallback,
  'dev-code-checker': CodeSyntaxChecker,
};

function CronBuilderFallback() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-slate-400">Loading Cron Builder...</div>}>
      <CronExpressionBuilder />
    </Suspense>
  );
}

// Map from toolId to section metadata
const TOOL_TO_SECTION: Record<string, { sectionId: string; sectionLabel: string }> = {};
MENU_SECTIONS.forEach(section => {
  section.items.forEach(item => {
    TOOL_TO_SECTION[item.id] = { sectionId: section.id, sectionLabel: section.label };
  });
});

export const KuwyToolsPortal: React.FC = () => {
  const { section: urlSection, toolId: urlToolId } = useParams<{ section?: string; toolId?: string }>();
  const navigate = useNavigate();

  // Resolve active section & tool from URL
  const initialSection = useMemo(() => {
    if (urlToolId && TOOL_TO_SECTION[urlToolId]) {
      return TOOL_TO_SECTION[urlToolId].sectionId;
    }
    if (urlSection && MENU_SECTIONS.some(s => s.id === urlSection)) {
      return urlSection;
    }
    return 'home';
  }, [urlSection, urlToolId]);

  const [activeSection, setActiveSection] = useState<string>(initialSection);
  const [activeTool, setActiveTool] = useState<string | null>(urlToolId || null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);

  // Sync state with URL params
  useEffect(() => {
    if (urlToolId && urlToolId !== 'home') {
      setActiveTool(urlToolId);
      const parent = TOOL_TO_SECTION[urlToolId];
      if (parent) {
        setActiveSection(parent.sectionId);
      } else if (urlSection) {
        setActiveSection(urlSection);
      }
    } else if (urlSection && urlSection !== 'home') {
      setActiveSection(urlSection);
      setActiveTool(null);
    } else {
      setActiveSection('home');
      setActiveTool(null);
    }
  }, [urlSection, urlToolId]);

  // Scroll to top on change
  useEffect(() => {
    if (contentRef.current) {
      contentRef.current.scrollTop = 0;
    }
  }, [activeTool, activeSection]);

  const handleSelectTool = (toolId: string) => {
    if (!toolId || toolId === 'home') {
      handleSelectSection('home');
      return;
    }

    // Check if it's a convertor/PDF tool
    if (activeSection === 'convertors' || CONVERTORS_TOOLS.some(t => t.id === toolId)) {
      navigate(`/pdf-tools/${toolId}`);
      return;
    }

    const sec = TOOL_TO_SECTION[toolId]?.sectionId || activeSection;
    setActiveSection(sec);
    setActiveTool(toolId);
    navigate(`/tools/${sec}/${toolId}`);
  };

  const handleSelectSection = (sectionId: string) => {
    setActiveTool(null);
    if (!sectionId || sectionId === 'home') {
      setActiveSection('home');
      navigate('/tools');
    } else {
      setActiveSection(sectionId);
      navigate(`/tools/${sectionId}`);
    }
  };

  const renderContent = () => {
    // If a tool is active, render its component
    if (activeTool && TOOL_COMPONENTS[activeTool]) {
      const ToolComponent = TOOL_COMPONENTS[activeTool];
      const sectionInfo = TOOL_TO_SECTION[activeTool];
      const currentSectionId = sectionInfo?.sectionId || (activeSection !== 'home' ? activeSection : 'dev-toolkit');
      const sectionLabel = sectionInfo?.sectionLabel || (MENU_SECTIONS.find(s => s.id === currentSectionId)?.label || 'Section');
      const toolMeta = getToolMetadata(activeTool);
      const toolTitle = toolMeta?.title || activeTool.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase());

      return (
        <div key={activeTool} className="flex flex-col h-full bg-slate-50">
          {/* Top Breadcrumb Navigation Bar (Desktop/Tablet; Mobile uses the sticky Mobile Top Header) */}
          <div className="hidden md:flex bg-white border-b border-slate-200/80 px-4 sm:px-6 py-2.5 items-center justify-between gap-3 shrink-0 shadow-2xs">
            <nav className="flex items-center gap-2 text-xs text-slate-500 overflow-x-auto min-w-0" aria-label="Breadcrumb">
              <button
                type="button"
                onClick={() => handleSelectSection('home')}
                className="hover:text-primary font-medium flex items-center gap-1.5 transition-colors cursor-pointer text-slate-600 hover:underline shrink-0"
              >
                <Home size={13} />
                <span>Suite Home</span>
              </button>
              <span className="text-slate-300 shrink-0">/</span>
              <button
                type="button"
                onClick={() => handleSelectSection(currentSectionId)}
                className="hover:text-primary font-medium transition-colors cursor-pointer text-slate-600 hover:underline shrink-0"
              >
                {sectionLabel}
              </button>
              <span className="text-slate-300 shrink-0">/</span>
              <span className="font-semibold text-slate-900 truncate">{toolTitle}</span>
            </nav>

            <button
              type="button"
              onClick={() => handleSelectSection(currentSectionId)}
              className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 transition-colors shadow-2xs shrink-0"
            >
              <ArrowLeft size={13} />
              <span>Back to {sectionLabel}</span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto py-4 px-3 sm:px-6 tool-container-wrap">
            <Suspense fallback={
              <div className="flex items-center justify-center py-20 text-slate-400">
                <div className="spinner-border spinner-border-sm text-primary me-2" role="status"></div>
                <span className="text-sm">Loading tool...</span>
              </div>
            }>
              <ToolComponent onBack={() => handleSelectSection(currentSectionId)} />
            </Suspense>
          </div>
        </div>
      );
    }

    // Otherwise render the 4-column section dashboard matching the reference screenshot!
    switch (activeSection) {
      case 'home':
        return <ToolsHome onSelectTool={handleSelectTool} onSelectSection={handleSelectSection} />;
      case 'convertors':
        navigate('/pdf-tools', { replace: true });
        return null;
      case 'business-tax':
        return (
          <SectionDashboard
            sectionId="business-tax"
            title="Business & Tax Calculators"
            subtitle="Accurate Indian tax estimation & business valuation"
            tools={BUSINESS_TAX_TOOLS}
            onSelectTool={handleSelectTool}
          />
        );
      case 'loans-emi':
        return (
          <SectionDashboard
            sectionId="loans-emi"
            title="Loans & EMI Calculators"
            subtitle="Smart debt planning, EMI & loan comparisons"
            tools={LOANS_EMI_TOOLS}
            onSelectTool={handleSelectTool}
          />
        );
      case 'investments':
        return (
          <SectionDashboard
            sectionId="investments"
            title="Investments & Wealth"
            subtitle="Live IBJA gold & silver rates, SIP, FD & RD calculators"
            tools={INVESTMENTS_TOOLS}
            onSelectTool={handleSelectTool}
          />
        );
      case 'utilities':
        return (
          <SectionDashboard
            sectionId="utilities"
            title="Daily Utilities"
            subtitle="Universal unit converters, currency & productivity tools"
            tools={UTILITIES_TOOLS}
            onSelectTool={handleSelectTool}
          />
        );
      case 'dev-toolkit':
      default:
        return (
          <SectionDashboard
            sectionId="dev-toolkit"
            title="Developer Toolkit"
            subtitle="Formatters, encoders, diff checkers & developer utilities"
            tools={DEV_TOOLKIT_TOOLS}
            onSelectTool={handleSelectTool}
          />
        );
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-56px)] overflow-hidden bg-slate-50">
      {/* Mobile Top Header */}
      <div className="md:hidden flex items-center justify-between px-3 py-2.5 bg-white border-b border-slate-200 shrink-0 gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            onClick={() => setSidebarOpen(true)}
            className="btn btn-sm btn-light border d-inline-flex align-items-center gap-1.5 text-slate-700 py-1.5 px-2.5 rounded-lg font-bold"
            style={{ fontSize: '0.78rem' }}
            aria-label="Open Tools Menu"
          >
            <Menu size={15} />
            <span>Tools</span>
          </button>

          {activeTool && (
            <button
              onClick={() => handleSelectSection(TOOL_TO_SECTION[activeTool]?.sectionId || activeSection)}
              className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1 py-1.5 px-2 rounded-lg"
              style={{ fontSize: '0.75rem' }}
              title="Back to section"
            >
              <ArrowLeft size={13} />
              <span>Back</span>
            </button>
          )}
        </div>

        <span className="text-xs font-bold text-slate-800 truncate text-end">
          {activeTool ? activeTool.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase()) : (MENU_SECTIONS.find(s => s.id === activeSection)?.label || 'Suite')}
        </span>
      </div>

      <div className="flex flex-1 min-h-0 relative">
        {/* Left Sidebar matching exact styling */}
        <ToolsSidebar
          activeTool={activeTool}
          activeSection={activeSection}
          onSelectTool={handleSelectTool}
          onSelectSection={handleSelectSection}
          isSubscribed={true}
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
        />

        {/* Main Content Area */}
        <div ref={contentRef} className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden bg-slate-50">
          {renderContent()}
        </div>
      </div>
    </div>
  );
};

export default KuwyToolsPortal;

