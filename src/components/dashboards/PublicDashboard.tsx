import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Eye,
  FileText,
  History,
  LayoutDashboard,
  MessageSquareWarning,
  ShieldCheck,
} from 'lucide-react';
import type { UserIdentity } from '../../shared/authTypes';
import { getEnrichedAnalysisInsights } from '../../shared/productIntelligence';
import { getRoleSpec } from '../../shared/rolePermissions';
import { CATEGORY_LABELS } from '../../shared/rules';
import type { AnalysisRecord, ConsumerComplaint } from '../../shared/types';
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
  const { t } = useLanguage();

  const roleSpec = getRoleSpec('public');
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
    setActiveView('complaints');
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
      badge: analyses.length,
    },
    {
      id: 'complaints',
      label: t('navComplaints'),
      icon: <MessageSquareWarning className="w-5 h-5 shrink-0 text-amber-600 dark:text-amber-400" />,
      badge: openComplaintsCount,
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
                onClick={() => navigateTo('history')}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-violet-950 bg-white hover:bg-violet-50 rounded-xl shadow-xs transition-colors whitespace-nowrap"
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
                {analyses.length}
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
                {flaggedReports.length}
              </div>
              <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Click any report to file a complaint
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Active Consumer Tickets
              </div>
              <div className="mt-2 text-3xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
                {openComplaintsCount}
              </div>
              <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                {complaints.length} total citizen reports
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
    </RoleDashboardShell>
  );
}
