import { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Camera,
  Eye,
  FileText,
  History,
  LayoutDashboard,
  Loader2,
  MessageSquareWarning,
  ScanLine,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import type { UserIdentity } from '../../shared/authTypes';
import { getEnrichedAnalysisInsights } from '../../shared/productIntelligence';
import { getRoleSpec } from '../../shared/rolePermissions';
import { CATEGORY_LABELS } from '../../shared/rules';
import type {
  AnalysisRecord,
  ConsumerComplaint,
  PackageOrigin,
  ProductCategory,
} from '../../shared/types';
import { fetchApiJson } from '../../utils/api';
import type { AppTheme } from '../../utils/theme';
import { useLanguage } from '../../utils/languageContext';
import {
  buildComplaintPrefillFromAnalysis,
  ComplaintsView,
  type ComplaintPrefill,
} from '../ComplaintsView';
import { FeatureShowcase } from '../FeatureShowcase';
import { HistoryView } from '../HistoryView';
import { InspectionReportView } from '../InspectionReportView';
import { StatusBadge } from '../StatusBadge';
import { RoleDashboardShell, type DashboardNavItem } from './RoleDashboardShell';

export type PublicViewTab = 'overview' | 'history' | 'complaints';

const COMPLAINT_STATUS_LABELS: Record<ConsumerComplaint['status'], string> = {
  submitted: 'Submitted to Desk',
  under_review: 'Under Officer Review',
  escalated: 'Escalated',
  resolved: 'Resolved',
  dismissed: 'Closed',
};

interface PublicDashboardProps {
  identity: UserIdentity;
  theme: AppTheme;
  onToggleTheme: () => void;
  onLogout: () => void;
  activeVersionId: string;
  analyses: AnalysisRecord[];
  isLoadingHistory: boolean;
  complaints: ConsumerComplaint[];
  selectedAnalysis: AnalysisRecord | null;
  onSelectAnalysis: (analysis: AnalysisRecord | null) => void;
  onComplaintCreated: (complaint: ConsumerComplaint) => void;
  onComplaintUpdated: (complaint: ConsumerComplaint) => void;
}

export function PublicDashboard({
  identity,
  theme,
  onToggleTheme,
  onLogout,
  activeVersionId,
  analyses,
  isLoadingHistory,
  complaints,
  selectedAnalysis,
  onSelectAnalysis,
  onComplaintCreated,
  onComplaintUpdated,
}: PublicDashboardProps) {
  const [activeView, setActiveView] = useState<PublicViewTab>('overview');
  const [complaintPrefill, setComplaintPrefill] = useState<ComplaintPrefill | null>(null);
  const [highlightedComplaintId, setHighlightedComplaintId] = useState<string | null>(null);
  const [showQuickScan, setShowQuickScan] = useState(false);
  const [scanFiles, setScanFiles] = useState<File[]>([]);
  const [scanProductName, setScanProductName] = useState('');
  const [scanCategory, setScanCategory] = useState<ProductCategory>('packaged_food');
  const [scanOrigin, setScanOrigin] = useState<PackageOrigin>('domestic');
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<AnalysisRecord | null>(null);
  const quickScanFileRef = useRef<HTMLInputElement | null>(null);
  const { t } = useLanguage();

  const roleSpec = getRoleSpec('public');
  const isHydrating = isLoadingHistory && analyses.length === 0;
  const flaggedReports = useMemo(
    () => analyses.filter((a) => a.overallStatus === 'FAIL' || a.overallStatus === 'WARNING'),
    [analyses]
  );
  const openComplaintsCount = complaints.filter(
    (c) => c.status === 'submitted' || c.status === 'under_review' || c.status === 'escalated'
  ).length;

  function navigateTo(view: PublicViewTab) {
    setActiveView(view);
    onSelectAnalysis(null);
  }

  function handleFileComplaintFromReport(analysis: AnalysisRecord) {
    setComplaintPrefill(buildComplaintPrefillFromAnalysis(analysis));
    onSelectAnalysis(null);
    setShowQuickScan(false);
    setActiveView('complaints');
  }

  async function handleRunQuickScan(e: React.FormEvent) {
    e.preventDefault();
    if (scanFiles.length === 0) {
      setScanError('Please select 1 or 2 package photos to run Quick Label Scan.');
      return;
    }
    setIsScanning(true);
    setScanError(null);
    try {
      const formData = new FormData();
      scanFiles.slice(0, 2).forEach((file) => formData.append('images', file));
      formData.append('productNameHint', scanProductName.trim());
      formData.append('category', scanCategory);
      formData.append('origin', scanOrigin);

      const { res, data } = await fetchApiJson<{ scan?: AnalysisRecord; error?: string }>(
        '/api/public/quick-scan',
        { method: 'POST', body: formData },
        { maxRetries: 2 }
      );
      if (!res.ok || !data.scan) {
        throw new Error(data.error || 'Quick label scan failed.');
      }
      setScanResult(data.scan);
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'Unable to complete quick label scan.');
    } finally {
      setIsScanning(false);
    }
  }

  const navItems: Array<DashboardNavItem<PublicViewTab>> = [
    {
      id: 'overview',
      label: t('navOverview'),
      icon: <LayoutDashboard className="w-5 h-5 shrink-0 text-violet-600 dark:text-violet-400" />,
    },
    {
      id: 'history',
      label: t('navHistory'),
      icon: <History className="w-5 h-5 shrink-0 text-blue-600 dark:text-blue-400" />,
      badge: isHydrating ? '…' : analyses.length,
    },
    {
      id: 'complaints',
      label: t('navComplaints'),
      icon: <MessageSquareWarning className="w-5 h-5 shrink-0 text-amber-600 dark:text-amber-400" />,
      badge: isHydrating ? '…' : openComplaintsCount,
    },
  ];

  return (
    <RoleDashboardShell
      identity={identity}
      theme={theme}
      onToggleTheme={onToggleTheme}
      onLogout={onLogout}
      activeView={activeView}
      isDetailViewOpen={Boolean(selectedAnalysis)}
      onSelectView={navigateTo}
      navItems={navItems}
      primaryCta={{ label: t('fileComplaintBtn'), onClick: () => navigateTo('complaints') }}
      activeVersionId={activeVersionId}
      accessSummary={roleSpec.accessSummary}
    >
      {selectedAnalysis ? (
        <InspectionReportView
          analysis={selectedAnalysis}
          role="public"
          onBack={() => onSelectAnalysis(null)}
          onAnalysisUpdated={() => {}}
          onFileComplaint={handleFileComplaintFromReport}
        />
      ) : activeView === 'overview' ? (
        <div className="max-w-7xl mx-auto space-y-8">
          {/* Public Consumer Hero */}
          <section className="rounded-2xl bg-gradient-to-r from-violet-900 via-purple-900 to-indigo-950 text-white p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 border border-violet-700/40 shadow-sm">
            <div className="space-y-2 max-w-2xl">
              <div className="text-xs font-semibold uppercase tracking-wider text-violet-200">
                {identity.portalName} · {identity.jurisdictionOrZone}
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-balance">
                Public Product Compliance &amp; Consumer Complaint Portal
              </h1>
              <p className="text-sm text-violet-100 leading-relaxed">
                Check published compliance reports before or after you buy packaged goods, download verified PDFs,
                and report MRP overcharging or missing label declarations directly to Legal Metrology officers.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                data-testid="public-quick-scan-btn"
                onClick={() => {
                  setShowQuickScan(true);
                  setScanError(null);
                }}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-bold text-violet-950 bg-white hover:bg-violet-50 rounded-xl shadow-xs transition-colors whitespace-nowrap"
              >
                <ScanLine className="w-4 h-4" />
                <span>Quick Label Scan</span>
              </button>
              <button
                type="button"
                onClick={() => navigateTo('history')}
                className="inline-flex items-center gap-2 px-4 py-3 text-sm font-semibold text-white bg-white/15 hover:bg-white/25 border border-white/25 rounded-xl transition-colors whitespace-nowrap"
              >
                <FileText className="w-4 h-4" />
                <span dir="auto">{t('browseReportsBtn')}</span>
              </button>
              <button
                type="button"
                onClick={() => navigateTo('complaints')}
                className="inline-flex items-center gap-2 px-4 py-3 text-sm font-semibold text-white bg-white/10 hover:bg-white/20 border border-white/20 rounded-xl transition-colors whitespace-nowrap"
              >
                <MessageSquareWarning className="w-4 h-4" />
                <span dir="auto">{t('fileComplaintBtn')}</span>
              </button>
            </div>
          </section>

          {/* Citizen KPI Cards */}
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Published Product Reports
              </div>
              <div className="mt-2 text-3xl font-bold font-mono tabular-nums text-violet-700 dark:text-violet-400">
                {isHydrating ? '…' : analyses.length}
              </div>
              <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Read-only verification archive
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Flagged Non-Compliant Packs
              </div>
              <div className="mt-2 text-3xl font-bold font-mono tabular-nums text-rose-600 dark:text-rose-400">
                {isHydrating ? '…' : flaggedReports.length}
              </div>
              <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Click any report to file a complaint
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                My Consumer Tickets
              </div>
              <div className="mt-2 text-3xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
                {isHydrating ? '…' : openComplaintsCount}
              </div>
              <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                {complaints.length} tracked by this session
              </div>
            </div>
          </section>

          {/* Consumer Two-Column Workspace */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Published Reports Directory Preview */}
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Eye className="w-5 h-5 text-violet-600 dark:text-violet-400" />
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Published Product Compliance Reports
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => navigateTo('history')}
                  className="text-xs font-semibold text-violet-700 dark:text-violet-400 hover:underline flex items-center gap-1"
                >
                  <span>Browse All</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {analyses.length === 0 ? (
                <div className="p-6 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300">
                  No published compliance reports available yet.
                </div>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-800">
                  {analyses.slice(0, 5).map((item) => {
                    const ins = getEnrichedAnalysisInsights(item);
                    const matchedCount = complaints.filter(
                      (c) =>
                        c.linkedAnalysisId === item.analysisId ||
                        c.productName
                          .toLowerCase()
                          .includes(
                            (item.productContext.productNameHint || '').toLowerCase().split(' ')[0]
                          )
                    ).length;
                    return (
                      <div
                        key={item.analysisId}
                        className={`py-3 px-2 rounded-lg flex items-center justify-between gap-3 ${
                          item.overallStatus === 'FAIL' ? 'bg-rose-50/70 dark:bg-rose-950/25' : ''
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-extrabold text-sm text-slate-900 dark:text-white truncate">
                            {item.productContext.productNameHint || 'Packaged Commodity'}
                          </div>
                          <div className="text-xs text-slate-600 dark:text-slate-400 flex flex-wrap items-center gap-1.5">
                            <span>{CATEGORY_LABELS[item.productContext.category]}</span>
                            <span>·</span>
                            <span className="font-mono font-bold text-teal-700 dark:text-teal-300">
                              {ins.nutritionProfile.available
                                ? `Health ${ins.nutritionProfile.healthScore}/100 (${ins.nutritionProfile.nutriGrade})`
                                : 'Non-Food'}
                            </span>
                            <span>·</span>
                            <span className="font-mono font-bold text-indigo-700 dark:text-indigo-300">
                              Std:{' '}
                              {ins.companyStandardMatch.overallMatchStatus === 'PARTIAL_MISMATCH'
                                ? 'MISMATCH'
                                : ins.companyStandardMatch.overallMatchStatus}
                            </span>
                            <span>·</span>
                            <span className="font-mono">{matchedCount} complaint{matchedCount === 1 ? '' : 's'}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <StatusBadge status={item.overallStatus} compact />
                          <button
                            type="button"
                            onClick={() => onSelectAnalysis(item)}
                            className="px-3 py-1.5 text-xs font-semibold text-violet-900 dark:text-violet-200 bg-violet-100 dark:bg-violet-950/60 hover:bg-violet-200 dark:hover:bg-violet-900/70 rounded-lg transition-colors whitespace-nowrap"
                          >
                            View Report
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Tracked Consumer Complaints */}
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Complaint Status Tracker (Read-Only)
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => navigateTo('complaints')}
                  className="text-xs font-semibold text-violet-700 dark:text-violet-400 hover:underline flex items-center gap-1"
                >
                  <span>Open Portal</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {complaints.length === 0 ? (
                <div className="p-6 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3 text-xs text-slate-600 dark:text-slate-300">
                  <p>No consumer complaints submitted yet.</p>
                  <button
                    type="button"
                    onClick={() => navigateTo('complaints')}
                    className="px-4 py-2 text-xs font-semibold text-white bg-violet-700 hover:bg-violet-800 rounded-lg"
                  >
                    File First Complaint
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-800">
                  {complaints.slice(0, 5).map((cmp) => (
                    <div
                      key={cmp.complaintId}
                      className="py-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                          {cmp.productName}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {cmp.brandOrSeller} · {cmp.location.city} ·{' '}
                          <span className="font-semibold text-slate-700 dark:text-slate-200">
                            {COMPLAINT_STATUS_LABELS[cmp.status]}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setHighlightedComplaintId(cmp.complaintId);
                          navigateTo('complaints');
                        }}
                        className="px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
                      >
                        Track
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          <FeatureShowcase
            role="public"
            onSelectFeature={(action) => {
              if (action === 'reports_history') navigateTo('history');
              else if (action === 'consumer_complaints') navigateTo('complaints');
            }}
          />
        </div>
      ) : activeView === 'history' ? (
        <HistoryView
          role="public"
          analyses={analyses}
          complaints={complaints}
          isLoading={isLoadingHistory}
          onSelectAnalysis={(a) => onSelectAnalysis(a)}
          onDeleteAnalysis={() => {}}
          onStartNew={() => navigateTo('complaints')}
          onOpenComplaints={() => navigateTo('complaints')}
        />
      ) : (
        <ComplaintsView
          role="public"
          complaints={complaints}
          prefill={complaintPrefill}
          highlightedComplaintId={highlightedComplaintId}
          onClearPrefill={() => setComplaintPrefill(null)}
          onComplaintCreated={onComplaintCreated}
          onComplaintUpdated={onComplaintUpdated}
        />
      )}

      {/* Consumer Quick Label Scan Modal */}
      {showQuickScan && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="quick-scan-title"
          className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl max-w-xl w-full p-6 space-y-5 shadow-xl my-8">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3
                  id="quick-scan-title"
                  className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2"
                >
                  <ScanLine className="w-5 h-5 text-violet-600 dark:text-violet-400" />
                  <span>Quick Consumer Label Scan</span>
                </h3>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  Upload 1–2 photos of any packaged product before buying to verify MRP, FSSAI license, and Health Score.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close Quick Label Scan"
                onClick={() => setShowQuickScan(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleRunQuickScan} className="space-y-4">
              <div>
                <label
                  htmlFor="qscan-name"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                >
                  Product Name (Optional)
                </label>
                <input
                  id="qscan-name"
                  type="text"
                  value={scanProductName}
                  onChange={(e) => setScanProductName(e.target.value)}
                  placeholder="e.g., Classic Salted Potato Chips"
                  className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="qscan-category"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Category
                  </label>
                  <select
                    id="qscan-category"
                    value={scanCategory}
                    onChange={(e) => setScanCategory(e.target.value as ProductCategory)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-xl"
                  >
                    {(Object.entries(CATEGORY_LABELS) as Array<[ProductCategory, string]>).map(
                      ([key, label]) => (
                        <option key={key} value={key}>
                          {label}
                        </option>
                      )
                    )}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="qscan-origin"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Origin
                  </label>
                  <select
                    id="qscan-origin"
                    value={scanOrigin}
                    onChange={(e) => setScanOrigin(e.target.value as PackageOrigin)}
                    className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-xl"
                  >
                    <option value="domestic">Domestic (India)</option>
                    <option value="imported">Imported</option>
                  </select>
                </div>
              </div>

              <div>
                <input
                  ref={quickScanFileRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    const list = Array.from(e.target.files ?? []).slice(0, 2);
                    setScanFiles(list);
                    setScanError(null);
                  }}
                />
                <button
                  type="button"
                  onClick={() => quickScanFileRef.current?.click()}
                  className="w-full p-4 rounded-xl border-2 border-dashed border-violet-300 dark:border-violet-800 bg-violet-50/50 dark:bg-violet-950/20 hover:bg-violet-50 dark:hover:bg-violet-950/40 text-sm font-semibold text-violet-900 dark:text-violet-200 flex items-center justify-center gap-2 transition-colors"
                >
                  <Upload className="w-4 h-4" />
                  <span>
                    {scanFiles.length > 0
                      ? `${scanFiles.length} photo${scanFiles.length === 1 ? '' : 's'} selected (${scanFiles.map((f) => f.name).join(', ')})`
                      : 'Upload Front / Back Pack Photos (Max 2)'}
                  </span>
                </button>
              </div>

              {scanError && (
                <p role="alert" className="text-xs font-semibold text-red-700 dark:text-red-400">
                  {scanError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowQuickScan(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={isScanning}
                  className="inline-flex items-center gap-2 px-5 py-2 text-sm font-bold text-white bg-gradient-to-r from-violet-700 to-indigo-700 hover:from-violet-600 hover:to-indigo-600 rounded-xl disabled:opacity-60"
                >
                  {isScanning ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Scanning Label...</span>
                    </>
                  ) : (
                    <>
                      <Camera className="w-4 h-4" />
                      <span>Run Instant Check</span>
                    </>
                  )}
                </button>
              </div>
            </form>

            {scanResult && (
              <div
                data-testid="quick-scan-result"
                className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-extrabold text-sm text-slate-900 dark:text-white">
                    {scanResult.productContext.productNameHint || 'Quick Scan Verdict'}
                  </div>
                  <StatusBadge status={scanResult.overallStatus} />
                </div>

                <div className="grid grid-cols-3 gap-2.5 text-xs">
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                    <div className="text-slate-500">Rules Passed</div>
                    <div className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                      {scanResult.summaryCounts.pass} / {scanResult.summaryCounts.total}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                    <div className="text-slate-500">Health Score</div>
                    <div className="font-mono font-bold text-teal-700 dark:text-teal-400">
                      {scanResult.nutritionProfile?.available
                        ? `${scanResult.nutritionProfile.healthScore}/100 (${scanResult.nutritionProfile.nutriGrade})`
                        : 'N/A — Non-Food'}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                    <div className="text-slate-500">FSSAI Check</div>
                    <div className="font-mono font-bold text-indigo-700 dark:text-indigo-400">
                      {scanResult.fssaiVerification?.applicable === false
                        ? 'N/A — Non-Food'
                        : scanResult.fssaiVerification?.isOriginalPattern
                          ? '14-Digit Valid'
                          : 'Flagged'}
                    </div>
                  </div>
                </div>

                {scanResult.overallStatus !== 'PASS' && (
                  <button
                    type="button"
                    onClick={() => handleFileComplaintFromReport(scanResult)}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold text-white bg-red-700 hover:bg-red-600 rounded-xl transition-colors"
                  >
                    <MessageSquareWarning className="w-4 h-4" />
                    <span>Report Violation to Govt Portal</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </RoleDashboardShell>
  );
}
