import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowLeft,
  Award,
  Building2,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Crosshair,
  Download,
  FileCheck2,
  FileJson,
  FileWarning,
  Gavel,
  HeartPulse,
  MessageSquareWarning,
  PackageX,
  QrCode,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Square,
  Type as TypeIcon,
  UserCheck,
  Wrench,
} from 'lucide-react';
import { getStoredSession, REAL_IDENTITIES } from '../shared/authTypes';
import { aggregateOverallStatus, sanitizeDetectedEvidence } from '../shared/complianceEngine';
import {
  getEnrichedAnalysisInsights,
  inferStatutoryFramework,
} from '../shared/productIntelligence';
import { canRolePerform, getRoleSpec } from '../shared/rolePermissions';
import { CATEGORY_LABELS } from '../shared/rules';
import type {
  AnalysisRecord,
  ComplianceStatus,
  EnforcementActionType,
  RuleEvaluationResult,
  UserRole,
} from '../shared/types';
import { fetchApiJson } from '../utils/api';
import { useLanguage } from '../utils/languageContext';
import {
  downloadCompliancePdf,
  downloadEnforcementNoticePdf,
  downloadJsonReport,
  downloadVendorCertificatePdf,
} from '../utils/pdfReport';
import { EvidenceImageViewer } from './EvidenceImageViewer';
import { ReportPieChart } from './ReportPieChart';
import { StatusBadge } from './StatusBadge';

interface InspectionReportViewProps {
  analysis: AnalysisRecord;
  role: UserRole;
  onBack: () => void;
  onAnalysisUpdated: (updated: AnalysisRecord) => void;
  onFileComplaint?: (analysis: AnalysisRecord) => void;
}

type FilterTab = 'ALL' | ComplianceStatus;

function pickInitialResultId(results: RuleEvaluationResult[]): string | null {
  const failWithBox = results.find((r) => {
    const eff = r.humanReview ? r.humanReview.decision : r.status;
    return eff === 'FAIL' && r.boundingBox !== null;
  });
  if (failWithBox) return failWithBox.resultId;

  const firstFail = results.find((r) => {
    const eff = r.humanReview ? r.humanReview.decision : r.status;
    return eff === 'FAIL';
  });
  if (firstFail) return firstFail.resultId;

  const warnWithBox = results.find((r) => {
    const eff = r.humanReview ? r.humanReview.decision : r.status;
    return (eff === 'WARNING' || eff === 'UNVERIFIED') && r.boundingBox !== null;
  });
  if (warnWithBox) return warnWithBox.resultId;

  return results[0]?.resultId ?? null;
}

const NUTRI_GRADE_STYLES: Record<'A' | 'B' | 'C' | 'D' | 'E', string> = {
  A: 'bg-emerald-600 text-white border-emerald-700',
  B: 'bg-lime-600 text-white border-lime-700',
  C: 'bg-amber-500 text-slate-950 border-amber-600',
  D: 'bg-orange-600 text-white border-orange-700',
  E: 'bg-red-600 text-white border-red-700',
};

export function InspectionReportView({
  analysis,
  role,
  onBack,
  onAnalysisUpdated,
  onFileComplaint,
}: InspectionReportViewProps) {
  const { t } = useLanguage();
  const findingsSectionRef = useRef<HTMLElement | null>(null);
  const [filter, setFilter] = useState<FilterTab>('ALL');
  const [selectedResultId, setSelectedResultId] = useState<string | null>(() =>
    pickInitialResultId(analysis.ruleResults)
  );
  const [reviewTarget, setReviewTarget] = useState<RuleEvaluationResult | null>(null);
  const [reviewDecision, setReviewDecision] = useState<ComplianceStatus>('PASS');
  const [reviewNote, setReviewNote] = useState('');
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [isSavingReview, setIsSavingReview] = useState(false);

  // MSME Corrective Artwork Checklist state
  const [checkedFixes, setCheckedFixes] = useState<Record<string, boolean>>({});

  // Inspector Legal Metrology Enforcement Modal state
  const [enforcementModalType, setEnforcementModalType] = useState<EnforcementActionType | null>(
    null
  );
  const [retailerName, setRetailerName] = useState('');
  const [retailerGstin, setRetailerGstin] = useState('');
  const [premisesAddress, setPremisesAddress] = useState('');
  const [officerId, setOfficerId] = useState(
    () => getStoredSession()?.employeeOrRegId ?? REAL_IDENTITIES.inspector.employeeOrRegId
  );
  const [officerName, setOfficerName] = useState(
    () => getStoredSession()?.fullName ?? REAL_IDENTITIES.inspector.fullName
  );
  const [jurisdiction, setJurisdiction] = useState(
    () =>
      analysis.productContext.location?.state ||
      getStoredSession()?.jurisdictionOrZone ||
      REAL_IDENTITIES.inspector.jurisdictionOrZone
  );
  const [seizedQuantity, setSeizedQuantity] = useState('');
  const [compoundingFeeInr, setCompoundingFeeInr] = useState('');
  const [enforcementNotes, setEnforcementNotes] = useState('');
  const [enforcementError, setEnforcementError] = useState<string | null>(null);
  const [isSubmittingEnforcement, setIsSubmittingEnforcement] = useState(false);

  useEffect(() => {
    setFilter('ALL');
    setSelectedResultId(pickInitialResultId(analysis.ruleResults));
  }, [analysis.analysisId, analysis.ruleResults]);

  const insights = useMemo(() => getEnrichedAnalysisInsights(analysis), [analysis]);

  const effectiveCounts = useMemo(
    () =>
      analysis.ruleResults.length > 0
        ? aggregateOverallStatus(analysis.ruleResults).summaryCounts
        : analysis.summaryCounts,
    [analysis.ruleResults, analysis.summaryCounts]
  );

  const nonPassRules = useMemo(
    () =>
      analysis.ruleResults.filter((r) => {
        const eff = r.humanReview ? r.humanReview.decision : r.status;
        return eff !== 'PASS';
      }),
    [analysis.ruleResults]
  );

  const roleSpec = getRoleSpec(role);
  const canAdjudicate = canRolePerform(role, 'adjudicate_review');
  const canFileComplaint = canRolePerform(role, 'file_complaint');

  const filteredResults = useMemo(() => {
    if (filter === 'ALL') return analysis.ruleResults;
    return analysis.ruleResults.filter((r) => {
      const effective = r.humanReview ? r.humanReview.decision : r.status;
      return effective === filter;
    });
  }, [analysis.ruleResults, filter]);

  const fsslRules = useMemo(
    () =>
      analysis.ruleResults.filter(
        (r) =>
          inferStatutoryFramework(r.ruleId, r.legalReference, r.statutoryFramework) ===
          'FSSAI_FSSL_2020'
      ),
    [analysis.ruleResults]
  );

  const lmpcRulesCount = analysis.ruleResults.length - fsslRules.length;

  const activeResult =
    analysis.ruleResults.find((r) => r.resultId === selectedResultId) ??
    filteredResults[0] ??
    null;

  function handlePieFilterSelect(nextFilter: FilterTab) {
    setFilter(nextFilter);
    if (nextFilter !== 'ALL') {
      const matching = analysis.ruleResults.filter((r) => {
        const eff = r.humanReview ? r.humanReview.decision : r.status;
        return eff === nextFilter;
      });
      const withBox = matching.find((r) => r.boundingBox !== null) ?? matching[0];
      if (withBox) {
        setSelectedResultId(withBox.resultId);
      }
    }
    findingsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function focusRuleOnEvidence(resultId: string) {
    setFilter('ALL');
    setSelectedResultId(resultId);
    findingsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function openReviewModal(result: RuleEvaluationResult) {
    setReviewTarget(result);
    setReviewDecision(result.humanReview?.decision ?? 'PASS');
    setReviewNote(result.humanReview?.note ?? '');
    setReviewError(null);
  }

  async function submitHumanReview(e: React.FormEvent) {
    e.preventDefault();
    if (!reviewTarget) return;
    if (!reviewNote.trim()) {
      setReviewError('Please enter a verification note.');
      return;
    }

    setIsSavingReview(true);
    setReviewError(null);
    try {
      const { res, data } = await fetchApiJson<{ analysis?: AnalysisRecord; error?: string }>(
        `/api/analyses/${analysis.analysisId}/review`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            resultId: reviewTarget.resultId,
            decision: reviewDecision,
            note: reviewNote.trim(),
            actor: 'Legal Metrology Inspector',
          }),
        }
      );
      if (!res.ok || !data.analysis) {
        throw new Error(data.error || 'Failed to save human review.');
      }
      onAnalysisUpdated(data.analysis);
      setReviewTarget(null);
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'Unable to save review.');
    } finally {
      setIsSavingReview(false);
    }
  }

  function openEnforcementModal(actionType: EnforcementActionType) {
    setEnforcementModalType(actionType);
    setEnforcementError(null);
    const loc = analysis.productContext.location;
    if (!premisesAddress && loc) {
      setPremisesAddress(
        `${loc.locality ? `${loc.locality}, ` : ''}${loc.city}, ${loc.state}`
      );
    }
    const flaggedSummary = nonPassRules
      .slice(0, 3)
      .map((r) => `${r.ruleId} (${r.legalReference}): ${r.detected}`)
      .join('; ');
    setEnforcementNotes(
      flaggedSummary
        ? `Contraventions observed on ${analysis.productContext.productNameHint || analysis.analysisId}: ${flaggedSummary}`
        : `Statutory inspection verification on ${analysis.productContext.productNameHint || analysis.analysisId}.`
    );
  }

  async function submitEnforcementAction(e: React.FormEvent) {
    e.preventDefault();
    if (!enforcementModalType) return;
    if (!retailerName.trim() || !premisesAddress.trim() || !officerId.trim() || !enforcementNotes.trim()) {
      setEnforcementError(
        'Retailer name, premises address, Inspector ID, and statutory remarks are required.'
      );
      return;
    }

    setIsSubmittingEnforcement(true);
    setEnforcementError(null);
    try {
      const { res, data } = await fetchApiJson<{
        analysis?: AnalysisRecord;
        error?: string;
      }>(`/api/analyses/${analysis.analysisId}/enforcement`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actionType: enforcementModalType,
          retailerName: retailerName.trim(),
          retailerGstin: retailerGstin.trim(),
          premisesAddress: premisesAddress.trim(),
          officerId: officerId.trim(),
          officerName: officerName.trim(),
          jurisdiction: jurisdiction.trim(),
          seizedQuantity: enforcementModalType === 'seizure_memo' ? seizedQuantity.trim() : undefined,
          compoundingFeeInr:
            enforcementModalType === 'compounding_order' && compoundingFeeInr.trim()
              ? Number(compoundingFeeInr)
              : null,
          notes: enforcementNotes.trim(),
        }),
      });
      if (!res.ok || !data.analysis) {
        throw new Error(data.error || 'Failed to record enforcement action.');
      }
      onAnalysisUpdated(data.analysis);
      setEnforcementModalType(null);
      setRetailerName('');
      setRetailerGstin('');
      setSeizedQuantity('');
      setCompoundingFeeInr('');
    } catch (err) {
      setEnforcementError(err instanceof Error ? err.message : 'Unable to record enforcement action.');
    } finally {
      setIsSubmittingEnforcement(false);
    }
  }

  const { nutritionProfile, fssaiVerification, textLegibility, companyStandardMatch, publicNotices } =
    insights;
  const fssaiApplicable = fssaiVerification.applicable !== false;

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Top Action Bar + Bold Product Banner */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span dir="auto">{t('backToReportsBtn')}</span>
          </button>

          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            {role === 'inspector' && (
              <>
                <button
                  type="button"
                  data-testid="enforce-show-cause-btn"
                  onClick={() => openEnforcementModal('show_cause_notice')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-bold text-white bg-gradient-to-r from-red-700 to-rose-700 hover:from-red-600 hover:to-rose-600 rounded-xl transition-colors shadow-xs whitespace-nowrap shrink-0"
                >
                  <FileWarning className="w-4 h-4" />
                  <span>Issue Show-Cause Notice (Sec. 18 / 36)</span>
                </button>
                <button
                  type="button"
                  data-testid="enforce-seizure-memo-btn"
                  onClick={() => openEnforcementModal('seizure_memo')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-bold text-amber-950 dark:text-amber-100 bg-amber-100 dark:bg-amber-950/60 hover:bg-amber-200 dark:hover:bg-amber-900/70 border border-amber-300 dark:border-amber-800 rounded-xl transition-colors whitespace-nowrap shrink-0"
                >
                  <PackageX className="w-4 h-4" />
                  <span>Generate Seizure Memo</span>
                </button>
                <button
                  type="button"
                  data-testid="enforce-compounding-btn"
                  onClick={() => openEnforcementModal('compounding_order')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-bold text-indigo-900 dark:text-indigo-200 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/70 border border-indigo-200 dark:border-indigo-800 rounded-xl transition-colors whitespace-nowrap shrink-0"
                >
                  <Gavel className="w-4 h-4" />
                  <span>Record Compounding Order</span>
                </button>
              </>
            )}

            {role === 'manufacturer' && analysis.overallStatus === 'PASS' && (
              <button
                type="button"
                data-testid="msme-vendor-certificate-btn"
                onClick={() => downloadVendorCertificatePdf(analysis)}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-bold text-white bg-gradient-to-r from-emerald-700 to-teal-700 hover:from-emerald-600 hover:to-teal-600 rounded-xl transition-colors shadow-xs whitespace-nowrap shrink-0"
              >
                <FileCheck2 className="w-4 h-4" />
                <span>Download Vendor Compliance Certificate (PDF)</span>
              </button>
            )}

            {role !== 'inspector' &&
              onFileComplaint &&
              canFileComplaint &&
              (role === 'public' || analysis.overallStatus !== 'PASS') && (
                <button
                  type="button"
                  data-testid="report-file-complaint-btn"
                  onClick={() => onFileComplaint(analysis)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-bold text-white bg-gradient-to-r from-red-600 to-rose-700 hover:from-red-500 hover:to-rose-600 rounded-xl transition-colors shadow-xs whitespace-nowrap shrink-0"
                >
                  <MessageSquareWarning className="w-4 h-4" />
                  <span>File Complaint on Govt Portal</span>
                </button>
              )}
            <button
              type="button"
              onClick={() => downloadJsonReport(analysis)}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              <FileJson className="w-4 h-4" />
              <span>Export JSON</span>
            </button>
            <button
              type="button"
              onClick={() => downloadCompliancePdf(analysis)}
              className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-gradient-to-r from-blue-700 to-indigo-700 hover:from-blue-600 hover:to-indigo-600 rounded-xl transition-colors shadow-xs whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" />
              <span>Export PDF Report</span>
            </button>
          </div>
        </div>

        <div className="rounded-2xl bg-gradient-to-r from-indigo-900 via-blue-900 to-slate-900 text-white p-6 border border-indigo-700/40 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              {analysis.productContext.productNameHint || 'Package Compliance Report'}
            </h1>
            <span className="text-xs font-bold text-blue-100 bg-white/10 border border-white/15 px-3 py-1 rounded-lg">
              {roleSpec.roleHeading} View
            </span>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-blue-100">
            <span className="font-mono font-bold text-white">{analysis.analysisId}</span>
            <span aria-hidden="true">·</span>
            <span className="font-semibold">{CATEGORY_LABELS[analysis.productContext.category]}</span>
            <span aria-hidden="true">·</span>
            <span>{analysis.productContext.origin === 'imported' ? 'Imported' : 'Domestic'}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{analysis.ruleSetVersionId}</span>
            {analysis.productContext.location && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  {analysis.productContext.location.locality
                    ? `${analysis.productContext.location.locality}, `
                    : ''}
                  {analysis.productContext.location.city}, {analysis.productContext.location.state}
                </span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {new Date(analysis.createdAt).toLocaleString()}
            </span>
          </div>
          {role === 'public' && (
            <p className="mt-2.5 text-xs text-violet-100">
              Verified Public Product Report: Inspect statutory violations, nutrition health score, FSSAI 14-digit license authenticity, and company standard match before purchasing.
            </p>
          )}
        </div>
      </div>

      {/* Customer & Public Notice Alert Banner (Highlights every FAIL & urgent customer notice) */}
      {publicNotices.length > 0 && (
        <section
          aria-label="Customer and public notices"
          data-testid="public-notices-banner"
          className="rounded-2xl border-2 border-rose-300 dark:border-rose-800/80 bg-gradient-to-br from-rose-50 via-red-50/60 to-amber-50/70 dark:from-rose-950/50 dark:via-slate-900 dark:to-amber-950/30 p-5 space-y-3 shadow-xs"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <AlertOctagon className="w-5 h-5 text-red-700 dark:text-red-400 shrink-0" />
              <h2 dir="auto" className="text-base font-extrabold text-red-950 dark:text-red-100">
                {t('publicNoticesHeading')} ({publicNotices.length})
              </h2>
            </div>
            <span className="text-xs font-bold uppercase tracking-wider text-red-800 dark:text-red-300">
              Attention Required
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {publicNotices.map((notice) => {
              const isCritical = notice.severity === 'critical';
              const isWarning = notice.severity === 'warning';
              return (
                <div
                  key={notice.noticeId}
                  className={`p-3.5 rounded-xl border ${
                    isCritical
                      ? 'bg-white/90 dark:bg-slate-950/80 border-red-300 dark:border-red-800 text-red-950 dark:text-red-100'
                      : isWarning
                        ? 'bg-white/90 dark:bg-slate-950/80 border-amber-300 dark:border-amber-800 text-amber-950 dark:text-amber-100'
                        : 'bg-white/90 dark:bg-slate-950/80 border-blue-200 dark:border-blue-800 text-slate-900 dark:text-slate-100'
                  }`}
                >
                  <div className="flex items-center gap-2 font-extrabold text-sm">
                    {isCritical ? (
                      <ShieldAlert className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                    )}
                    <span>{notice.title}</span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed opacity-90">{notice.detail}</p>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-6 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between shadow-xs">
          <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Status</span>
          <div className="mt-2.5">
            <StatusBadge status={analysis.overallStatus} />
          </div>
        </div>
        <div className="bg-gradient-to-br from-emerald-50 to-teal-50/60 dark:from-emerald-950/45 dark:to-slate-900 border border-emerald-200 dark:border-emerald-900/70 rounded-2xl p-5 shadow-xs">
          <span className="text-sm font-medium text-emerald-900 dark:text-emerald-200">Passed</span>
          <div className="mt-1.5 text-3xl font-extrabold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {effectiveCounts.pass}
          </div>
        </div>
        <div className="bg-gradient-to-br from-rose-50 to-red-50/60 dark:from-rose-950/45 dark:to-slate-900 border border-rose-200 dark:border-rose-900/70 rounded-2xl p-5 shadow-xs">
          <span className="text-sm font-medium text-rose-900 dark:text-rose-200">Failed</span>
          <div className="mt-1.5 text-3xl font-extrabold font-mono tabular-nums text-red-700 dark:text-red-400">
            {effectiveCounts.fail}
          </div>
        </div>
        <div className="bg-gradient-to-br from-amber-50 to-orange-50/60 dark:from-amber-950/45 dark:to-slate-900 border border-amber-200 dark:border-amber-900/70 rounded-2xl p-5 shadow-xs">
          <span className="text-sm font-medium text-amber-900 dark:text-amber-200">Warnings</span>
          <div className="mt-1.5 text-3xl font-extrabold font-mono tabular-nums text-amber-700 dark:text-amber-400">
            {effectiveCounts.warning}
          </div>
        </div>
        <div className="bg-gradient-to-br from-indigo-50 to-blue-50/60 dark:from-indigo-950/45 dark:to-slate-900 border border-indigo-200 dark:border-indigo-900/70 rounded-2xl p-5 shadow-xs">
          <span className="text-sm font-medium text-indigo-900 dark:text-indigo-200">Needs Review</span>
          <div className="mt-1.5 text-3xl font-extrabold font-mono tabular-nums text-indigo-700 dark:text-indigo-400">
            {effectiveCounts.unverified}
          </div>
        </div>
        <div className="bg-gradient-to-br from-teal-50 to-cyan-50/60 dark:from-teal-950/45 dark:to-slate-900 border border-teal-200 dark:border-teal-900/70 rounded-2xl p-5 shadow-xs">
          <span className="text-sm font-medium text-teal-900 dark:text-teal-200">Health Score</span>
          <div className="mt-1.5 text-3xl font-extrabold font-mono tabular-nums text-teal-700 dark:text-teal-400">
            {nutritionProfile.available ? `${nutritionProfile.healthScore}/100` : 'N/A'}
          </div>
        </div>
      </div>

      {/* Interactive Pie Chart ABOVE the Findings Table */}
      <ReportPieChart
        ruleResults={analysis.ruleResults}
        activeFilter={filter}
        onSelectFilter={handlePieFilterSelect}
      />

      {/* Main Split Workbench: Left Intelligence + Rules + Tables | Right Sticky Visual Evidence */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 min-w-0 space-y-6">
          {/* Nutrition & Health Score Card */}
          <section
            data-testid="nutrition-score-card"
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs"
          >
            <div className="px-5 py-4 bg-gradient-to-r from-teal-50 to-emerald-50/60 dark:from-teal-950/45 dark:to-slate-900 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <HeartPulse className="w-5 h-5 text-teal-700 dark:text-teal-400" />
                <div>
                  <h2 dir="auto" className="text-lg font-extrabold text-slate-900 dark:text-white">
                    {t('healthScoreLabel')}
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Per 100g / 100ml nutritional profile &amp; FSSAI HFSS thresholds
                  </p>
                </div>
              </div>
              {nutritionProfile.available && (
                <div className="flex items-center gap-2.5">
                  <span
                    className={`px-3 py-1 rounded-lg border font-mono text-sm font-extrabold ${
                      NUTRI_GRADE_STYLES[nutritionProfile.nutriGrade]
                    }`}
                  >
                    Nutri-Score {nutritionProfile.nutriGrade}
                  </span>
                  <span className="px-3 py-1 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-mono text-sm font-extrabold">
                    {nutritionProfile.healthScore} / 100
                  </span>
                </div>
              )}
            </div>

            {!nutritionProfile.available ? (
              <div className="p-5 text-sm text-slate-600 dark:text-slate-400">
                {nutritionProfile.alerts[0]}
              </div>
            ) : (
              <div className="p-5 space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                    <div className="text-xs text-slate-500 dark:text-slate-400">Energy</div>
                    <div className="mt-1 text-lg font-extrabold font-mono text-slate-900 dark:text-white">
                      {nutritionProfile.caloriesKcal ?? '—'} kcal
                    </div>
                  </div>
                  <div
                    className={`p-3 rounded-xl border ${
                      (nutritionProfile.sugarG ?? 0) > 22
                        ? 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800'
                        : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="text-xs text-slate-500 dark:text-slate-400">Total Sugar</div>
                    <div className="mt-1 text-lg font-extrabold font-mono text-slate-900 dark:text-white">
                      {nutritionProfile.sugarG ?? '—'} g
                    </div>
                  </div>
                  <div
                    className={`p-3 rounded-xl border ${
                      (nutritionProfile.saturatedFatG ?? 0) > 10
                        ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800'
                        : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="text-xs text-slate-500 dark:text-slate-400">Saturated Fat</div>
                    <div className="mt-1 text-lg font-extrabold font-mono text-slate-900 dark:text-white">
                      {nutritionProfile.saturatedFatG ?? '—'} g
                    </div>
                  </div>
                  <div
                    className={`p-3 rounded-xl border ${
                      (nutritionProfile.sodiumMg ?? 0) > 600
                        ? 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800'
                        : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="text-xs text-slate-500 dark:text-slate-400">Sodium</div>
                    <div className="mt-1 text-lg font-extrabold font-mono text-slate-900 dark:text-white">
                      {nutritionProfile.sodiumMg ?? '—'} mg
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                    <div className="text-xs text-slate-500 dark:text-slate-400">Protein / Fiber</div>
                    <div className="mt-1 text-lg font-extrabold font-mono text-slate-900 dark:text-white">
                      {nutritionProfile.proteinG ?? 0}g / {nutritionProfile.fiberG ?? 0}g
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                    <div className="text-xs text-slate-500 dark:text-slate-400">NOVA Processing</div>
                    <div className="mt-1 text-lg font-extrabold font-mono text-slate-900 dark:text-white">
                      Group {nutritionProfile.novaGroup ?? '—'}
                    </div>
                  </div>
                </div>

                {nutritionProfile.alerts.length > 0 && (
                  <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 space-y-1">
                    {nutritionProfile.alerts.map((alert) => (
                      <div
                        key={alert}
                        className="text-xs font-semibold text-amber-950 dark:text-amber-200 flex items-center gap-2"
                      >
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        <span>{alert}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Inspector FSSL / FSSAI Rules & Violation Spotlight */}
          {fsslRules.length > 0 && (
            <section
              data-testid="fssl-rules-panel"
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs"
            >
              <div className="px-5 py-4 bg-gradient-to-r from-rose-50 via-orange-50/70 to-amber-50/60 dark:from-rose-950/45 dark:via-slate-900 dark:to-amber-950/30 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <Scale className="w-5 h-5 text-rose-700 dark:text-rose-400" />
                  <div>
                    <h2 dir="auto" className="text-lg font-extrabold text-slate-900 dark:text-white">
                      {role === 'inspector'
                        ? t('fsslRulesHeading')
                        : 'FSSAI / FSSL Food Safety Declarations'}
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      {fsslRules.length} FSSL / FSSAI rules · {lmpcRulesCount} LMPC 2011 metrology rules
                    </p>
                  </div>
                </div>
              </div>

              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {fsslRules.map((rule) => {
                  const eff = rule.humanReview ? rule.humanReview.decision : rule.status;
                  const isFail = eff === 'FAIL';
                  return (
                    <div
                      key={rule.resultId}
                      className={`p-4 flex flex-wrap items-center justify-between gap-3 ${
                        isFail ? 'bg-rose-50/80 dark:bg-rose-950/30' : ''
                      }`}
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-200">
                            FSSL / FSSAI
                          </span>
                          <span className="font-mono text-xs font-bold text-slate-700 dark:text-slate-300">
                            {rule.ruleId}
                          </span>
                          <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                            {rule.title}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-400">
                          {rule.legalReference} · Detected:{' '}
                          <strong className="text-slate-900 dark:text-slate-100">{rule.detected}</strong>
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <StatusBadge status={eff} compact />
                        {rule.boundingBox && (
                          <button
                            type="button"
                            onClick={() => focusRuleOnEvidence(rule.resultId)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-white bg-indigo-700 hover:bg-indigo-600 rounded-lg transition-colors whitespace-nowrap"
                          >
                            <Crosshair className="w-3.5 h-3.5" />
                            <span>Locate</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* 3 Verification Cards: FSSAI Originality, Text Size (LMPC Rule 8), Company Standard Match */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* FSSAI Originality Card (Strictly gated to Food & Beverages) */}
            <section
              data-testid="fssai-originality-card"
              className={`rounded-2xl border p-5 space-y-2.5 shadow-xs ${
                !fssaiApplicable
                  ? 'bg-slate-50/80 dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                  : fssaiVerification.isOriginalPattern &&
                      fssaiVerification.placementStatus === 'DEDICATED_FIELD'
                    ? 'bg-emerald-50/50 dark:bg-emerald-950/25 border-emerald-200 dark:border-emerald-900/60'
                    : 'bg-rose-50/60 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/70'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Award className="w-5 h-5 text-indigo-700 dark:text-indigo-400 shrink-0" />
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    FSSAI License Originality
                  </h3>
                </div>
                {!fssaiApplicable ? (
                  <span className="font-mono text-xs font-extrabold px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    N/A — Non-Food Commodity
                  </span>
                ) : (
                  <span
                    className={`font-mono text-xs font-extrabold ${
                      fssaiVerification.isOriginalPattern
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-red-700 dark:text-red-400'
                    }`}
                  >
                    {fssaiVerification.digitCount}/14 DIGITS
                  </span>
                )}
              </div>
              <div className="text-xs font-mono font-bold text-slate-900 dark:text-slate-100">
                {!fssaiApplicable
                  ? 'N/A — Non-Food Commodity'
                  : `${fssaiVerification.licenseNumber || 'Not Detected'} · ${fssaiVerification.licenseTier}`}
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                {fssaiVerification.authorityNote}
              </p>
            </section>

            {/* Text Size & Bold Prominence Card */}
            <section
              data-testid="text-size-card"
              className={`rounded-2xl border p-5 space-y-2.5 shadow-xs ${
                textLegibility.passesLmpcRule8
                  ? 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                  : 'bg-amber-50/60 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/70'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <TypeIcon className="w-5 h-5 text-blue-700 dark:text-blue-400 shrink-0" />
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    Text Size &amp; Bold Check
                  </h3>
                </div>
                <span
                  className={`font-mono text-xs font-extrabold ${
                    textLegibility.passesLmpcRule8
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-amber-700 dark:text-amber-400'
                  }`}
                >
                  {textLegibility.estimatedFontHeightMm}mm / {textLegibility.requiredMinFontMm}mm
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
                <span>
                  Bold Product Title:{' '}
                  <strong className="text-emerald-700 dark:text-emerald-400">
                    {textLegibility.boldProductTitleDetected ? 'VERIFIED' : 'MISSING'}
                  </strong>
                </span>
                {textLegibility.pdpSlabLabel && (
                  <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-900/60">
                    {textLegibility.pdpSlabLabel}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                {textLegibility.note}
              </p>
            </section>
          </div>

          {/* Real Product vs Company Published Standards Comparison */}
          <section
            data-testid="company-standards-card"
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs"
          >
            <div className="px-5 py-4 bg-gradient-to-r from-indigo-50/80 to-violet-50/60 dark:from-indigo-950/40 dark:to-slate-900 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Building2 className="w-5 h-5 text-indigo-700 dark:text-indigo-400" />
                <div>
                  <h2 dir="auto" className="text-lg font-extrabold text-slate-900 dark:text-white">
                    {t('companyStandardHeading')}
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    {companyStandardMatch.summary}
                  </p>
                </div>
              </div>
              <span
                className={`px-3 py-1 rounded-lg font-mono text-xs font-extrabold ${
                  companyStandardMatch.overallMatchStatus === 'MATCH'
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                    : companyStandardMatch.overallMatchStatus === 'PARTIAL_MISMATCH'
                      ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
                      : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {companyStandardMatch.overallMatchStatus === 'MATCH'
                  ? `MATCH (${companyStandardMatch.confidencePct}%)`
                  : companyStandardMatch.overallMatchStatus === 'PARTIAL_MISMATCH'
                    ? `MISMATCH DETECTED`
                    : 'UNVERIFIED'}
              </span>
            </div>

            {companyStandardMatch.comparisons.length === 0 ? (
              <div className="p-5 text-sm text-slate-600 dark:text-slate-400">
                No matching brand specification found in the published catalog for this SKU.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                      <th className="py-3 px-4 font-semibold">Standard Attribute</th>
                      <th className="py-3 px-4 font-semibold">Scanned Pack</th>
                      <th className="py-3 px-4 font-semibold">Published Spec</th>
                      <th className="py-3 px-4 font-semibold">Check</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {companyStandardMatch.comparisons.map((row) => (
                      <tr
                        key={row.attribute}
                        className={
                          row.status === 'MISMATCH'
                            ? 'bg-rose-50/70 dark:bg-rose-950/30'
                            : 'hover:bg-slate-50/60 dark:hover:bg-slate-800/50'
                        }
                      >
                        <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">
                          {row.attribute}
                        </td>
                        <td className="py-3 px-4 text-slate-800 dark:text-slate-200">
                          {row.scannedValue}
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-700 dark:text-slate-300">
                          {row.companyStandardValue}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs font-extrabold">
                          {row.status === 'MATCH' ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              MATCH
                            </span>
                          ) : row.status === 'MISMATCH' ? (
                            <span className="inline-flex items-center gap-1 text-red-700 dark:text-red-400">
                              <ShieldAlert className="w-3.5 h-3.5" />
                              MISMATCH
                            </span>
                          ) : (
                            <span className="text-amber-700 dark:text-amber-400">MISSING</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Rule-Wise Compliance Findings Table */}
          <section
            ref={findingsSectionRef}
            data-testid="rule-findings-table"
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs"
          >
            <div className="px-5 py-4 bg-gradient-to-r from-indigo-50/70 to-blue-50/40 dark:from-indigo-950/40 dark:to-slate-900 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <h2 dir="auto" className="text-lg font-extrabold text-slate-900 dark:text-slate-100">
                {t('ruleFindingsHeading')} ({filteredResults.length})
              </h2>
              <div className="flex flex-wrap items-center gap-1 p-1 bg-indigo-100/70 dark:bg-slate-800 rounded-xl max-w-full">
                {(['ALL', 'FAIL', 'UNVERIFIED', 'WARNING', 'PASS'] as FilterTab[]).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setFilter(tab)}
                    className={`px-3 py-1.5 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                      filter === tab
                        ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {tab === 'ALL' ? 'All' : tab}
                  </button>
                ))}
              </div>
            </div>

            {filteredResults.length === 0 ? (
              <div className="p-10 text-center text-base text-slate-500 dark:text-slate-400">
                No findings match the selected filter.
              </div>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredResults.map((res) => {
                  const isSelected = activeResult?.resultId === res.resultId;
                  const effectiveStatus = res.humanReview ? res.humanReview.decision : res.status;
                  const framework = inferStatutoryFramework(
                    res.ruleId,
                    res.legalReference,
                    res.statutoryFramework
                  );

                  return (
                    <div
                      key={res.resultId}
                      className={`transition-colors ${
                        effectiveStatus === 'FAIL'
                          ? isSelected
                            ? 'bg-rose-100/75 dark:bg-rose-950/45 border-l-4 border-red-600'
                            : 'bg-rose-50/55 dark:bg-rose-950/20 border-l-4 border-red-500 hover:bg-rose-100/40'
                          : isSelected
                            ? 'bg-indigo-50/60 dark:bg-indigo-950/30'
                            : 'bg-white dark:bg-slate-900 hover:bg-slate-50/70 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedResultId(isSelected ? null : res.resultId)
                        }
                        aria-expanded={isSelected}
                        className="w-full px-4 sm:px-5 py-4 text-left flex flex-wrap sm:flex-nowrap items-start justify-between gap-3 sm:gap-4"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`text-[11px] font-mono font-bold px-1.5 py-0.5 rounded ${
                                framework === 'FSSAI_FSSL_2020'
                                  ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200'
                                  : 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200'
                              }`}
                            >
                              {framework === 'FSSAI_FSSL_2020' ? 'FSSL/FSSAI' : 'LMPC'}
                            </span>
                            <span className="font-mono text-sm font-bold text-indigo-700 dark:text-indigo-400">
                              {res.ruleId}
                            </span>
                            <span className="text-base font-extrabold text-slate-900 dark:text-slate-100">
                              {res.title}
                            </span>
                          </div>
                          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 truncate">
                            Detected:{' '}
                            <span className="font-bold text-slate-900 dark:text-slate-200">
                              {sanitizeDetectedEvidence(res.detected)}
                            </span>
                          </p>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <span className="text-sm font-mono tabular-nums text-slate-600 dark:text-slate-400">
                            {res.confidence !== null ? `${Math.round(res.confidence * 100)}%` : '—'}
                          </span>
                          <StatusBadge status={effectiveStatus} compact />
                          {isSelected ? (
                            <ChevronDown className="w-5 h-5 text-slate-400" />
                          ) : (
                            <ChevronRight className="w-5 h-5 text-slate-400" />
                          )}
                        </div>
                      </button>

                      {/* Expanded Explainability Trace */}
                      {isSelected && (
                        <div className="px-5 pb-5 pt-2 space-y-3 text-sm border-t border-slate-200/70 dark:border-slate-800">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                            <div>
                              <span className="block text-xs font-semibold text-slate-500 dark:text-slate-400">
                                Legal Citation
                              </span>
                              <span className="mt-1 block text-slate-900 dark:text-slate-100 font-semibold">
                                {res.legalReference}
                              </span>
                            </div>
                            <div>
                              <span className="block text-xs font-semibold text-slate-500 dark:text-slate-400">
                                Evidence Source
                              </span>
                              <span className="mt-1 block text-slate-900 dark:text-slate-100 font-mono text-sm">
                                {res.evidenceSide
                                  ? `${res.evidenceSide.toUpperCase()} (${res.evidenceImageId})`
                                  : 'Not present on submitted images'}
                              </span>
                            </div>
                            <div className="sm:col-span-2">
                              <span className="block text-xs font-semibold text-slate-500 dark:text-slate-400">
                                Expected Requirement
                              </span>
                              <span className="mt-1 block text-slate-800 dark:text-slate-200">
                                {res.expected}
                              </span>
                            </div>
                            <div className="sm:col-span-2">
                              <span className="block text-xs font-semibold text-slate-500 dark:text-slate-400">
                                Evaluation Rationale
                              </span>
                              <span className="mt-1 block text-slate-900 dark:text-slate-100">
                                {res.rationale}
                              </span>
                            </div>
                            {res.correctiveSuggestion && effectiveStatus !== 'PASS' && (
                              <div className="sm:col-span-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                                <span className="block text-xs font-bold text-red-700 dark:text-red-400">
                                  Corrective Action
                                </span>
                                <span className="mt-1 block text-red-900 dark:text-red-200 font-medium">
                                  {res.correctiveSuggestion}
                                </span>
                              </div>
                            )}
                            {res.humanReview && (
                              <div className="sm:col-span-2 pt-3 border-t border-slate-100 dark:border-slate-800 text-emerald-900 dark:text-emerald-300">
                                <span className="font-semibold">
                                  Human Review ({res.humanReview.reviewedBy}):
                                </span>{' '}
                                {res.humanReview.decision} on{' '}
                                {new Date(res.humanReview.reviewedAt).toLocaleString()} — “
                                {res.humanReview.note}”
                              </div>
                            )}
                          </div>

                          {canAdjudicate &&
                            (res.status === 'UNVERIFIED' ||
                              res.status === 'WARNING' ||
                              res.status === 'FAIL' ||
                              res.humanReview) && (
                              <div className="flex items-center justify-end">
                                <button
                                  type="button"
                                  onClick={() => openReviewModal(res)}
                                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-indigo-800 dark:text-indigo-200 bg-indigo-50 dark:bg-indigo-950/70 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 border border-indigo-200 dark:border-indigo-800 rounded-xl transition-colors"
                                >
                                  <UserCheck className="w-4 h-4" />
                                  <span>
                                    {res.humanReview ? 'Update Review' : 'Review & Confirm'}
                                  </span>
                                </button>
                              </div>
                            )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* QR / Digital Label Cross-Verification Panel */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
            <div className="px-5 py-4 bg-gradient-to-r from-emerald-50/70 to-teal-50/40 dark:from-emerald-950/40 dark:to-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <QrCode className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
                <h2 className="text-lg font-extrabold text-slate-900 dark:text-slate-100">
                  QR Cross-Verification
                </h2>
              </div>
              <span className="text-sm font-mono text-slate-600 dark:text-slate-400">
                {analysis.qrVerification.available
                  ? `Source: ${analysis.qrVerification.source}`
                  : 'None'}
              </span>
            </div>

            {!analysis.qrVerification.available ? (
              <div className="p-5 text-sm text-slate-600 dark:text-slate-400">
                No QR code detected.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                      <th className="py-3.5 px-5 font-semibold">Attribute</th>
                      <th className="py-3.5 px-5 font-semibold">Printed Label</th>
                      <th className="py-3.5 px-5 font-semibold">QR Value</th>
                      <th className="py-3.5 px-5 font-semibold">Result</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {analysis.qrVerification.comparisons.map((cmp) => (
                      <tr
                        key={cmp.field}
                        className={
                          cmp.matchStatus === 'DISCREPANCY'
                            ? 'bg-rose-50/70 dark:bg-rose-950/30'
                            : 'hover:bg-slate-50/60 dark:hover:bg-slate-800/50'
                        }
                      >
                        <td className="py-3.5 px-5 font-bold text-slate-900 dark:text-slate-100">
                          {cmp.field}
                        </td>
                        <td className="py-3.5 px-5 font-mono text-slate-700 dark:text-slate-300">
                          {cmp.printedValue ?? '—'}
                        </td>
                        <td className="py-3.5 px-5 font-mono text-slate-700 dark:text-slate-300">
                          {cmp.digitalValue ?? '—'}
                        </td>
                        <td className="py-3.5 px-5">
                          <span
                            className={`font-mono font-extrabold ${
                              cmp.matchStatus === 'MATCH'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : cmp.matchStatus === 'DISCREPANCY'
                                  ? 'text-red-700 dark:text-red-400'
                                  : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {cmp.matchStatus}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Extracted Structured Label Fields Matrix */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
            <div className="px-5 py-4 bg-gradient-to-r from-indigo-50/70 to-blue-50/40 dark:from-indigo-950/40 dark:to-slate-900 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-slate-100">
                Extracted Fields
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                    <th className="py-3.5 px-5 font-semibold">Field</th>
                    <th className="py-3.5 px-5 font-semibold">Detected Value</th>
                    <th className="py-3.5 px-5 font-semibold">Lang</th>
                    <th className="py-3.5 px-5 font-semibold text-right">Confidence</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {analysis.extractedFields.map((field) => (
                    <tr key={field.fieldKey} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/50">
                      <td className="py-3.5 px-5 font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {field.label}
                      </td>
                      <td
                        className={`py-3.5 px-5 text-slate-800 dark:text-slate-200 ${
                          field.fieldKey === 'product_name' ? 'font-extrabold' : ''
                        }`}
                      >
                        {field.rawValue ? (
                          <span>{field.rawValue}</span>
                        ) : (
                          <span className="italic font-semibold text-red-600 dark:text-red-400">
                            Not detected
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-5 font-mono text-slate-500 dark:text-slate-400 uppercase">
                        {field.language === 'unknown' ? '—' : field.language}
                      </td>
                      <td className="py-3.5 px-5 font-mono tabular-nums text-right text-slate-800 dark:text-slate-200">
                        {field.extractionStatus === 'missing'
                          ? '—'
                          : `${Math.round(field.confidence * 100)}%`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* MSME Corrective Artwork & Label Fix Checklist */}
          {role === 'manufacturer' && nonPassRules.length > 0 && (
            <section
              data-testid="msme-corrective-checklist"
              className="bg-white dark:bg-slate-900 border-2 border-amber-300 dark:border-amber-800 rounded-2xl overflow-hidden shadow-xs"
            >
              <div className="px-5 py-4 bg-gradient-to-r from-amber-50 to-orange-50/70 dark:from-amber-950/45 dark:to-slate-900 border-b border-amber-200 dark:border-amber-900/60 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <Wrench className="w-5 h-5 text-amber-700 dark:text-amber-400" />
                  <div>
                    <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                      Corrective Artwork &amp; Label Fix Checklist
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Resolve these {nonPassRules.length} statutory declaration gap{nonPassRules.length === 1 ? '' : 's'} on packaging cylinder artwork before printing
                    </p>
                  </div>
                </div>
                <span className="font-mono text-xs font-bold text-amber-800 dark:text-amber-300">
                  {Object.values(checkedFixes).filter(Boolean).length}/{nonPassRules.length} Fixed
                </span>
              </div>

              <div className="divide-y divide-slate-200 dark:divide-slate-800 p-4 space-y-2">
                {nonPassRules.map((rule) => {
                  const checked = Boolean(checkedFixes[rule.ruleId]);
                  const eff = rule.humanReview ? rule.humanReview.decision : rule.status;
                  return (
                    <button
                      key={rule.ruleId}
                      type="button"
                      onClick={() =>
                        setCheckedFixes((prev) => ({ ...prev, [rule.ruleId]: !prev[rule.ruleId] }))
                      }
                      className={`w-full text-left p-3.5 rounded-xl border transition-colors flex items-start gap-3 ${
                        checked
                          ? 'bg-emerald-50/60 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/60'
                          : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 hover:bg-amber-50/40'
                      }`}
                    >
                      {checked ? (
                        <CheckSquare className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                      ) : (
                        <Square className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-indigo-700 dark:text-indigo-400">
                            {rule.ruleId}
                          </span>
                          <span className="text-sm font-bold text-slate-900 dark:text-white">
                            {rule.title}
                          </span>
                          <StatusBadge status={eff} compact />
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-400">
                          Citation: {rule.legalReference} · Issue: {sanitizeDetectedEvidence(rule.detected)}
                        </p>
                        <p className="text-xs font-semibold text-amber-900 dark:text-amber-200">
                          Required Artwork Fix: {rule.correctiveSuggestion || rule.expected}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Inspector Issued Statutory Enforcement Actions Log */}
          {role === 'inspector' && (analysis.enforcementActions?.length ?? 0) > 0 && (
            <section
              data-testid="enforcement-actions-log"
              className="bg-white dark:bg-slate-900 border-2 border-red-200 dark:border-red-900/70 rounded-2xl overflow-hidden shadow-xs"
            >
              <div className="px-5 py-4 bg-gradient-to-r from-red-50 to-rose-50/60 dark:from-red-950/45 dark:to-slate-900 border-b border-red-200 dark:border-red-900/60 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <Gavel className="w-5 h-5 text-red-700 dark:text-red-400" />
                  <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                    Issued Legal Metrology Enforcement Instruments ({analysis.enforcementActions?.length})
                  </h2>
                </div>
              </div>
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {(analysis.enforcementActions ?? []).map((act) => (
                  <div
                    key={act.actionId}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-red-100 dark:bg-red-950 text-red-800 dark:text-red-200">
                          {act.actionType.replace(/_/g, ' ').toUpperCase()}
                        </span>
                        <span className="font-mono text-xs font-bold text-slate-700 dark:text-slate-300">
                          {act.actionId}
                        </span>
                        <span className="text-sm font-bold text-slate-900 dark:text-white">
                          {act.retailerName}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        GSTIN: {act.retailerGstin} · {act.premisesAddress} · Officer: {act.officerName} ({act.officerId})
                      </p>
                      <p className="text-xs text-slate-800 dark:text-slate-200">{act.notes}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => downloadEnforcementNoticePdf(analysis, act)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-red-700 hover:bg-red-600 rounded-xl whitespace-nowrap shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download Notice PDF</span>
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Right Sticky Visual Evidence Panel */}
        <div className="lg:col-span-5 min-w-0 lg:sticky lg:top-20">
          <EvidenceImageViewer
            images={analysis.images}
            extractedFields={analysis.extractedFields}
            activeResult={activeResult}
            allResults={analysis.ruleResults}
            onSelectResult={(resultId) => setSelectedResultId(resultId)}
          />
        </div>
      </div>

      {/* Human-in-the-Loop Review Modal (Inspector only) */}
      {canAdjudicate && reviewTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="review-modal-title"
          className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-4"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl max-w-md w-full p-6 space-y-5 shadow-xl">
            <div>
              <h3 id="review-modal-title" className="text-lg font-bold text-slate-900 dark:text-slate-50">
                Review: {reviewTarget.ruleId}
              </h3>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{reviewTarget.title}</p>
            </div>

            <form onSubmit={submitHumanReview} className="space-y-4">
              <div>
                <label
                  htmlFor="review-decision"
                  className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-2"
                >
                  Decision
                </label>
                <select
                  id="review-decision"
                  value={reviewDecision}
                  onChange={(e) => setReviewDecision(e.target.value as ComplianceStatus)}
                  className="w-full px-3.5 py-2.5 text-base bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-xl"
                >
                  <option value="PASS">PASS (Verified)</option>
                  <option value="FAIL">FAIL (Violation Confirmed)</option>
                  <option value="WARNING">WARNING (Minor Issue)</option>
                  <option value="UNVERIFIED">UNVERIFIED (Needs Follow-up)</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="review-note"
                  className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-2"
                >
                  Verification Note
                </label>
                <textarea
                  id="review-note"
                  rows={3}
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  placeholder="Enter observation..."
                  className="w-full px-3.5 py-2.5 text-base bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-xl"
                />
              </div>

              {reviewError && (
                <p role="alert" className="text-sm text-red-700 dark:text-red-400">
                  {reviewError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setReviewTarget(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingReview}
                  className="px-5 py-2 text-sm font-semibold text-white bg-gradient-to-r from-blue-700 to-indigo-700 hover:from-blue-600 hover:to-indigo-600 rounded-xl disabled:opacity-60"
                >
                  {isSavingReview ? 'Saving...' : 'Save Decision'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Inspector Legal Metrology Enforcement Modal */}
      {role === 'inspector' && enforcementModalType && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="enforcement-modal-title"
          className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl my-8">
            <div>
              <h3
                id="enforcement-modal-title"
                className="text-lg font-extrabold text-slate-900 dark:text-slate-50"
              >
                {enforcementModalType === 'show_cause_notice'
                  ? 'Issue Show-Cause Notice (Sec. 18 / 36)'
                  : enforcementModalType === 'seizure_memo'
                    ? 'Generate Seizure Memo (Sec. 15)'
                    : 'Record Compounding Order (Sec. 48)'}
              </h3>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Report {analysis.analysisId} · {analysis.productContext.productNameHint || 'Commodity'}
              </p>
            </div>

            <form onSubmit={submitEnforcementAction} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="enf-retailer"
                    className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1"
                  >
                    Retailer / Premises Name *
                  </label>
                  <input
                    id="enf-retailer"
                    type="text"
                    required
                    value={retailerName}
                    onChange={(e) => setRetailerName(e.target.value)}
                    placeholder="e.g., Metro Fresh Mart"
                    className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-xl"
                  />
                </div>
                <div>
                  <label
                    htmlFor="enf-gstin"
                    className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1"
                  >
                    Premises GSTIN (Optional)
                  </label>
                  <input
                    id="enf-gstin"
                    type="text"
                    value={retailerGstin}
                    onChange={(e) => setRetailerGstin(e.target.value)}
                    placeholder="27AABCU9603R1ZM"
                    className="w-full px-3 py-2 text-sm font-mono bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="enf-address"
                  className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1"
                >
                  Inspection Premises Address &amp; GPS Location *
                </label>
                <input
                  id="enf-address"
                  type="text"
                  required
                  value={premisesAddress}
                  onChange={(e) => setPremisesAddress(e.target.value)}
                  placeholder="Shop No., Market, City, State"
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="enf-officer-id"
                    className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1"
                  >
                    Gazetted Inspector ID *
                  </label>
                  <input
                    id="enf-officer-id"
                    type="text"
                    required
                    value={officerId}
                    onChange={(e) => setOfficerId(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-xl"
                  />
                </div>
                <div>
                  <label
                    htmlFor="enf-officer-name"
                    className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1"
                  >
                    Issuing Officer Name
                  </label>
                  <input
                    id="enf-officer-name"
                    type="text"
                    value={officerName}
                    onChange={(e) => setOfficerName(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="enf-jurisdiction"
                    className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1"
                  >
                    Jurisdiction Circle
                  </label>
                  <input
                    id="enf-jurisdiction"
                    type="text"
                    value={jurisdiction}
                    onChange={(e) => setJurisdiction(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-xl"
                  />
                </div>

                {enforcementModalType === 'seizure_memo' && (
                  <div>
                    <label
                      htmlFor="enf-seized-qty"
                      className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1"
                    >
                      Seized Stock Quantity
                    </label>
                    <input
                      id="enf-seized-qty"
                      type="text"
                      value={seizedQuantity}
                      onChange={(e) => setSeizedQuantity(e.target.value)}
                      placeholder="e.g., 48 sealed packs (Lot B-21)"
                      className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-xl"
                    />
                  </div>
                )}

                {enforcementModalType === 'compounding_order' && (
                  <div>
                    <label
                      htmlFor="enf-fee"
                      className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1"
                    >
                      Compounding Sum (₹ INR)
                    </label>
                    <input
                      id="enf-fee"
                      type="number"
                      min="0"
                      step="100"
                      value={compoundingFeeInr}
                      onChange={(e) => setCompoundingFeeInr(e.target.value)}
                      placeholder="5000"
                      className="w-full px-3 py-2 text-sm font-mono bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-xl"
                    />
                  </div>
                )}
              </div>

              <div>
                <label
                  htmlFor="enf-notes"
                  className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1"
                >
                  Contravention Particulars &amp; Statutory Remarks *
                </label>
                <textarea
                  id="enf-notes"
                  rows={3}
                  required
                  value={enforcementNotes}
                  onChange={(e) => setEnforcementNotes(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-xl"
                />
              </div>

              {enforcementError && (
                <p role="alert" className="text-xs font-semibold text-red-700 dark:text-red-400">
                  {enforcementError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setEnforcementModalType(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingEnforcement}
                  className="px-5 py-2 text-sm font-bold text-white bg-gradient-to-r from-red-700 to-rose-700 hover:from-red-600 hover:to-rose-600 rounded-xl disabled:opacity-60"
                >
                  {isSubmittingEnforcement ? 'Recording...' : 'Issue Statutory Instrument'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Keep CheckCircle2 / ShieldCheck imported cleanly */}
      <span className="sr-only" aria-hidden="true">
        <ShieldCheck className="w-0 h-0" />
      </span>
    </div>
  );
}
