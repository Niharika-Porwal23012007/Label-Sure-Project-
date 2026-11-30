import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  FilePlus2,
  History,
  LayoutDashboard,
  MessageSquareWarning,
  ShieldAlert,
} from 'lucide-react';
import type { UserIdentity } from '../../shared/authTypes';
import { getRoleSpec } from '../../shared/rolePermissions';
import { CATEGORY_LABELS } from '../../shared/rules';
import type {
  AnalysisRecord,
  ConsumerComplaint,
  SmartNotification,
} from '../../shared/types';
import type { AppTheme } from '../../utils/theme';
import { ComplaintsView, type ComplaintPrefill } from '../ComplaintsView';
import { FeatureShowcase } from '../FeatureShowcase';
import { HistoryView } from '../HistoryView';
import { InspectionReportView } from '../InspectionReportView';
import { MonitoringDashboardView } from '../MonitoringDashboardView';
import { NewInspectionView } from '../NewInspectionView';
import { StatusBadge } from '../StatusBadge';
import { RoleDashboardShell, type DashboardNavItem } from './RoleDashboardShell';

export type InspectorViewTab = 'overview' | 'inspect' | 'history' | 'monitoring' | 'complaints';

interface InspectorDashboardProps {
  identity: UserIdentity;
  theme: AppTheme;
  onToggleTheme: () => void;
  onLogout: () => void;
  activeVersionId: string;
  mapsApiKey: string;
  analyses: AnalysisRecord[];
  isLoadingHistory: boolean;
  complaints: ConsumerComplaint[];
  notifications: SmartNotification[];
  selectedAnalysis: AnalysisRecord | null;
  onSelectAnalysis: (analysis: AnalysisRecord | null) => void;
  onAnalysisCompleted: (record: AnalysisRecord) => void;
  onAnalysisUpdated: (record: AnalysisRecord) => void;
  onDeleteAnalysis: (analysisId: string) => void;
  onMarkNotificationRead: (notificationId: string) => Promise<void>;
  onMarkAllNotificationsRead: () => Promise<void>;
  onComplaintCreated: (complaint: ConsumerComplaint) => void;
  onComplaintUpdated: (complaint: ConsumerComplaint) => void;
}

export function InspectorDashboard({
  identity,
  theme,
  onToggleTheme,
  onLogout,
  activeVersionId,
  mapsApiKey,
  analyses,
  isLoadingHistory,
  complaints,
  notifications,
  selectedAnalysis,
  onSelectAnalysis,
  onAnalysisCompleted,
  onAnalysisUpdated,
  onDeleteAnalysis,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  onComplaintCreated,
  onComplaintUpdated,
}: InspectorDashboardProps) {
  const [activeView, setActiveView] = useState<InspectorViewTab>('overview');
  const [complaintPrefill, setComplaintPrefill] = useState<ComplaintPrefill | null>(null);
  const [highlightedComplaintId, setHighlightedComplaintId] = useState<string | null>(null);

  const roleSpec = getRoleSpec('inspector');
  const unreadAlertsCount = notifications.filter((n) => !n.read).length;
  const openComplaints = useMemo(
    () =>
      complaints.filter(
        (c) => c.status === 'submitted' || c.status === 'under_review' || c.status === 'escalated'
      ),
    [complaints]
  );
  const reviewQueue = useMemo(
    () =>
      analyses.filter(
        (a) =>
          (a.overallStatus === 'UNVERIFIED' || a.overallStatus === 'FAIL') &&
          a.ruleResults.some(
            (r) =>
              (r.needsHumanReview || r.status === 'UNVERIFIED' || r.status === 'FAIL') &&
              !r.humanReview
          )
      ),
    [analyses]
  );

  function navigateTo(view: InspectorViewTab) {
    setActiveView(view);
    onSelectAnalysis(null);
  }

  function handleFileComplaintFromReport(analysis: AnalysisRecord) {
    const failedRuleSummaries = analysis.ruleResults
      .filter((r) => r.status === 'FAIL' || r.status === 'UNVERIFIED')
      .map((r) => `${r.ruleId}: ${r.detected}`)
      .slice(0, 3)
      .join('; ');
    setComplaintPrefill({
      productName: analysis.productContext.productNameHint || 'Packaged Commodity',
      category: analysis.productContext.category,
      location: analysis.productContext.location,
      linkedAnalysisId: analysis.analysisId,
      description: failedRuleSummaries
        ? `Field inspection ${analysis.analysisId} flagged: ${failedRuleSummaries}`
        : `Reported from field inspection ${analysis.analysisId}.`,
    });
    onSelectAnalysis(null);
    setActiveView('complaints');
  }

  function handleNavigateNotification(alert: SmartNotification) {
    if (!alert.read) {
      void onMarkNotificationRead(alert.notificationId);
    }
    if (alert.targetTab === 'inspect' && alert.targetId) {
      const found = analyses.find((a) => a.analysisId === alert.targetId);
      if (found) {
        onSelectAnalysis(found);
        return;
      }
    }
    if (alert.targetTab === 'complaints') {
      setHighlightedComplaintId(alert.targetId ?? null);
      navigateTo('complaints');
      return;
    }
    if (alert.targetTab === 'monitoring' || alert.targetTab === 'inspect') {
      navigateTo(alert.targetTab);
      return;
    }
    navigateTo('monitoring');
  }

  const navItems: Array<DashboardNavItem<InspectorViewTab>> = [
    {
      id: 'overview',
      label: 'Inspector Desk',
      icon: <LayoutDashboard className="w-5 h-5 shrink-0 text-blue-600 dark:text-blue-400" />,
    },
    {
      id: 'inspect',
      label: roleSpec.navLabels.inspect || 'New Inspection',
      icon: <FilePlus2 className="w-5 h-5 shrink-0 text-indigo-600 dark:text-indigo-400" />,
    },
    {
      id: 'history',
      label: roleSpec.navLabels.history || 'Reports',
      icon: <History className="w-5 h-5 shrink-0 text-sky-600 dark:text-sky-400" />,
      badge: analyses.length,
    },
    {
      id: 'monitoring',
      label: roleSpec.navLabels.monitoring || 'Monitoring',
      icon: <Activity className="w-5 h-5 shrink-0 text-rose-600 dark:text-rose-400" />,
      badge: unreadAlertsCount > 0 ? unreadAlertsCount : null,
      badgeAlert: unreadAlertsCount > 0,
    },
    {
      id: 'complaints',
      label: roleSpec.navLabels.complaints || 'Complaints',
      icon: <MessageSquareWarning className="w-5 h-5 shrink-0 text-amber-600 dark:text-amber-400" />,
      badge: openComplaints.length,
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
      primaryCta={{ label: 'Start Inspection', onClick: () => navigateTo('inspect') }}
      activeVersionId={activeVersionId}
      accessSummary={roleSpec.accessSummary}
    >
      {selectedAnalysis ? (
        <InspectionReportView
          analysis={selectedAnalysis}
          role="inspector"
          onBack={() => onSelectAnalysis(null)}
          onAnalysisUpdated={onAnalysisUpdated}
          onFileComplaint={handleFileComplaintFromReport}
        />
      ) : activeView === 'overview' ? (
        <div className="max-w-7xl mx-auto space-y-8">
          {/* Inspector Enforcement Hero */}
          <section className="rounded-2xl bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 text-white p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 border border-blue-700/40 shadow-sm">
            <div className="space-y-2 max-w-2xl">
              <div className="text-xs font-semibold uppercase tracking-wider text-blue-200">
                {identity.portalName} · {identity.jurisdictionOrZone}
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-balance">
                Welcome, {identity.fullName}
              </h1>
              <p className="text-sm text-blue-100 leading-relaxed">
                Conduct live retail label inspections under LMPC Rules 2011, adjudicate flagged findings,
                track district violation hotspots, and triage consumer MRP complaints.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => navigateTo('inspect')}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-blue-950 bg-white hover:bg-blue-50 rounded-xl shadow-xs transition-colors whitespace-nowrap"
              >
                <Camera className="w-4 h-4" />
                <span>Start Field Inspection</span>
              </button>
              <button
                type="button"
                onClick={() => navigateTo('monitoring')}
                className="inline-flex items-center gap-2 px-4 py-3 text-sm font-semibold text-white bg-white/10 hover:bg-white/20 border border-white/20 rounded-xl transition-colors whitespace-nowrap"
              >
                <Activity className="w-4 h-4" />
                <span>Geo Surveillance</span>
              </button>
            </div>
          </section>

          {/* Inspector KPIs */}
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Field Screenings
              </div>
              <div className="mt-2 text-3xl font-bold font-mono tabular-nums text-blue-700 dark:text-blue-400">
                {analyses.length}
              </div>
              <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Published inspection logs
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Awaiting Officer Review
              </div>
              <div className="mt-2 text-3xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
                {reviewQueue.length}
              </div>
              <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Flagged / Unverified reports
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Open Complaints
              </div>
              <div className="mt-2 text-3xl font-bold font-mono tabular-nums text-rose-600 dark:text-rose-400">
                {openComplaints.length}
              </div>
              <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Requiring inspector triage
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Unread Zone Alerts
              </div>
              <div className="mt-2 text-3xl font-bold font-mono tabular-nums text-indigo-700 dark:text-indigo-400">
                {unreadAlertsCount}
              </div>
              <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Hotspots &amp; critical flags
              </div>
            </div>
          </section>

          {/* Adjudication & Complaint Queues */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Adjudication Queue */}
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ClipboardCheck className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Adjudication Queue
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => navigateTo('history')}
                  className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline flex items-center gap-1"
                >
                  <span>All Reports</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {reviewQueue.length === 0 ? (
                <div className="p-6 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 text-xs text-emerald-900 dark:text-emerald-200 flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>All flagged screenings have been reviewed by an officer.</span>
                </div>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-800">
                  {reviewQueue.slice(0, 4).map((item) => (
                    <div
                      key={item.analysisId}
                      className="py-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                          {item.productContext.productNameHint || 'Unnamed Package'}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {CATEGORY_LABELS[item.productContext.category]} ·{' '}
                          <span className="font-mono">{item.analysisId}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <StatusBadge status={item.overallStatus} compact />
                        <button
                          type="button"
                          onClick={() => onSelectAnalysis(item)}
                          className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
                        >
                          Review
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Open Citizen Complaints Queue */}
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Active Citizen Complaints
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => navigateTo('complaints')}
                  className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline flex items-center gap-1"
                >
                  <span>Triage Desk</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {openComplaints.length === 0 ? (
                <div className="p-6 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300">
                  No pending complaints in your jurisdiction queue.
                </div>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-800">
                  {openComplaints.slice(0, 4).map((cmp) => (
                    <div
                      key={cmp.complaintId}
                      className="py-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                          {cmp.productName}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {cmp.brandOrSeller} · {cmp.location.city}, {cmp.location.state}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setHighlightedComplaintId(cmp.complaintId);
                          navigateTo('complaints');
                        }}
                        className="px-3 py-1.5 text-xs font-semibold text-amber-950 dark:text-amber-200 bg-amber-100 dark:bg-amber-950/60 hover:bg-amber-200 dark:hover:bg-amber-900/70 rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1"
                      >
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>Inspect</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          <FeatureShowcase
            role="inspector"
            onSelectFeature={(action) => {
              if (action === 'upload_ocr' || action === 'live_webcam') navigateTo('inspect');
              else if (action === 'reports_history') navigateTo('history');
              else if (action === 'monitoring_heatmap') navigateTo('monitoring');
              else if (action === 'consumer_complaints') navigateTo('complaints');
            }}
          />
        </div>
      ) : activeView === 'inspect' ? (
        <NewInspectionView
          role="inspector"
          activeVersionId={activeVersionId}
          onAnalysisCompleted={(record) => {
            onAnalysisCompleted(record);
            setActiveView('inspect');
          }}
          onNavigateTab={(tab) => {
            if (tab === 'history' || tab === 'monitoring' || tab === 'complaints') {
              navigateTo(tab);
            }
          }}
        />
      ) : activeView === 'history' ? (
        <HistoryView
          role="inspector"
          analyses={analyses}
          isLoading={isLoadingHistory}
          onSelectAnalysis={(a) => onSelectAnalysis(a)}
          onDeleteAnalysis={onDeleteAnalysis}
          onStartNew={() => navigateTo('inspect')}
          onOpenComplaints={() => navigateTo('complaints')}
        />
      ) : activeView === 'monitoring' ? (
        <MonitoringDashboardView
          role="inspector"
          mapsApiKey={mapsApiKey}
          analyses={analyses}
          complaints={complaints}
          notifications={notifications}
          onMarkNotificationRead={onMarkNotificationRead}
          onMarkAllNotificationsRead={onMarkAllNotificationsRead}
          onNavigateNotification={handleNavigateNotification}
          onOpenInspection={(analysisId) => {
            const found = analyses.find((a) => a.analysisId === analysisId);
            if (found) onSelectAnalysis(found);
          }}
          onOpenComplaints={() => navigateTo('complaints')}
        />
      ) : (
        <ComplaintsView
          role="inspector"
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
