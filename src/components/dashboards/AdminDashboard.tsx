import { useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  BookOpenCheck,
  History,
  LayoutDashboard,
  MapPinned,
  MessageSquareWarning,
  ShieldCheck,
} from 'lucide-react';
import type { UserIdentity } from '../../shared/authTypes';
import { computeAdminMetrics } from '../../shared/monitoringEngine';
import { getRoleSpec } from '../../shared/rolePermissions';
import type {
  AnalysisRecord,
  AuditEvent,
  ConsumerComplaint,
  RuleSetVersion,
  SmartNotification,
} from '../../shared/types';
import type { AppTheme } from '../../utils/theme';
import { ComplaintsView, type ComplaintPrefill } from '../ComplaintsView';
import { FeatureShowcase } from '../FeatureShowcase';
import { HistoryView } from '../HistoryView';
import { InspectionReportView } from '../InspectionReportView';
import { MonitoringDashboardView } from '../MonitoringDashboardView';
import { RuleRepositoryView } from '../RuleRepositoryView';
import { RoleDashboardShell, type DashboardNavItem } from './RoleDashboardShell';

export type AdminViewTab = 'overview' | 'monitoring' | 'history' | 'complaints' | 'rules';

interface AdminDashboardProps {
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
  ruleSetVersions: RuleSetVersion[];
  auditEvents: AuditEvent[];
  selectedAnalysis: AnalysisRecord | null;
  onSelectAnalysis: (analysis: AnalysisRecord | null) => void;
  onAnalysisUpdated: (record: AnalysisRecord) => void;
  onDeleteAnalysis: (analysisId: string) => void;
  onMarkNotificationRead: (notificationId: string) => Promise<void>;
  onMarkAllNotificationsRead: () => Promise<void>;
  onComplaintCreated: (complaint: ConsumerComplaint) => void;
  onComplaintUpdated: (complaint: ConsumerComplaint) => void;
  onRulesUpdated: (versions: RuleSetVersion[], events: AuditEvent[]) => void;
}

export function AdminDashboard({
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
  ruleSetVersions,
  auditEvents,
  selectedAnalysis,
  onSelectAnalysis,
  onAnalysisUpdated,
  onDeleteAnalysis,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  onComplaintCreated,
  onComplaintUpdated,
  onRulesUpdated,
}: AdminDashboardProps) {
  const [activeView, setActiveView] = useState<AdminViewTab>('overview');
  const [complaintPrefill, setComplaintPrefill] = useState<ComplaintPrefill | null>(null);
  const [highlightedComplaintId, setHighlightedComplaintId] = useState<string | null>(null);

  const roleSpec = getRoleSpec('maintainer');
  const unreadAlertsCount = notifications.filter((n) => !n.read).length;
  const openComplaintsCount = complaints.filter(
    (c) => c.status === 'submitted' || c.status === 'under_review' || c.status === 'escalated'
  ).length;

  const metrics = useMemo(
    () => computeAdminMetrics(analyses, complaints, notifications),
    [analyses, complaints, notifications]
  );

  function navigateTo(view: AdminViewTab) {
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
        ? `Registry record ${analysis.analysisId} flagged: ${failedRuleSummaries}`
        : `Escalated from audit registry ${analysis.analysisId}.`,
    });
    onSelectAnalysis(null);
    setActiveView('complaints');
  }

  function handleNavigateNotification(alert: SmartNotification) {
    if (!alert.read) {
      void onMarkNotificationRead(alert.notificationId);
    }
    if (alert.targetTab === 'complaints') {
      setHighlightedComplaintId(alert.targetId ?? null);
      navigateTo('complaints');
      return;
    }
    if (alert.targetTab === 'rules' || alert.targetTab === 'monitoring') {
      navigateTo(alert.targetTab);
      return;
    }
    navigateTo('monitoring');
  }

  const navItems: Array<DashboardNavItem<AdminViewTab>> = [
    {
      id: 'overview',
      label: 'National Overview',
      icon: <LayoutDashboard className="w-5 h-5 shrink-0 text-amber-600 dark:text-amber-400" />,
    },
    {
      id: 'monitoring',
      label: roleSpec.navLabels.monitoring || 'Monitoring',
      icon: <Activity className="w-5 h-5 shrink-0 text-rose-600 dark:text-rose-400" />,
      badge: unreadAlertsCount > 0 ? unreadAlertsCount : null,
      badgeAlert: unreadAlertsCount > 0,
    },
    {
      id: 'history',
      label: roleSpec.navLabels.history || 'Audit Registry',
      icon: <History className="w-5 h-5 shrink-0 text-blue-600 dark:text-blue-400" />,
      badge: analyses.length,
    },
    {
      id: 'complaints',
      label: roleSpec.navLabels.complaints || 'Complaints',
      icon: <MessageSquareWarning className="w-5 h-5 shrink-0 text-orange-600 dark:text-orange-400" />,
      badge: openComplaintsCount,
    },
    {
      id: 'rules',
      label: roleSpec.navLabels.rules || 'Rules',
      icon: <BookOpenCheck className="w-5 h-5 shrink-0 text-emerald-600 dark:text-emerald-400" />,
      badge: ruleSetVersions.length,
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
      primaryCta={{ label: 'Manage Rules', onClick: () => navigateTo('rules') }}
      activeVersionId={activeVersionId}
      accessSummary={roleSpec.accessSummary}
    >
      {selectedAnalysis ? (
        <InspectionReportView
          analysis={selectedAnalysis}
          role="maintainer"
          onBack={() => onSelectAnalysis(null)}
          onAnalysisUpdated={onAnalysisUpdated}
          onFileComplaint={handleFileComplaintFromReport}
        />
      ) : activeView === 'overview' ? (
        <div className="max-w-7xl mx-auto space-y-8">
          {/* Admin Executive Hero */}
          <section className="rounded-2xl bg-gradient-to-r from-amber-900 via-orange-950 to-slate-900 text-white p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 border border-amber-700/40 shadow-sm">
            <div className="space-y-2 max-w-2xl">
              <div className="text-xs font-semibold uppercase tracking-wider text-amber-200">
                {identity.portalName} · {identity.jurisdictionOrZone}
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-balance">
                Central Standards &amp; National Surveillance Command
              </h1>
              <p className="text-sm text-amber-100 leading-relaxed">
                Promulgate LMPC 2011 rule versions, audit nationwide compliance rates and state violation clusters,
                oversee complaint escalations, and govern statutory record retention.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => navigateTo('rules')}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-amber-950 bg-white hover:bg-amber-50 rounded-xl shadow-xs transition-colors whitespace-nowrap"
              >
                <BookOpenCheck className="w-4 h-4" />
                <span>Manage Rule Repository</span>
              </button>
              <button
                type="button"
                onClick={() => navigateTo('monitoring')}
                className="inline-flex items-center gap-2 px-4 py-3 text-sm font-semibold text-white bg-white/10 hover:bg-white/20 border border-white/20 rounded-xl transition-colors whitespace-nowrap"
              >
                <MapPinned className="w-4 h-4" />
                <span>Pan-India Heatmap</span>
              </button>
            </div>
          </section>

          {/* Executive KPIs */}
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                National Screenings
              </div>
              <div className="mt-2 text-3xl font-bold font-mono tabular-nums text-blue-700 dark:text-blue-400">
                {metrics.totalAnalyses}
              </div>
              <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Across all state circles
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                National Pass Rate
              </div>
              <div className="mt-2 text-3xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                {metrics.totalAnalyses > 0
                  ? Math.round((metrics.compliantCount / metrics.totalAnalyses) * 100)
                  : 0}
                %
              </div>
              <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                {metrics.violationCount} violation flags
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Gazetted Rule Versions
              </div>
              <div className="mt-2 text-3xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
                {ruleSetVersions.length}
              </div>
              <div className="mt-1 text-xs font-mono text-slate-600 dark:text-slate-400 truncate">
                Active: {activeVersionId}
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Open Citizen Tickets
              </div>
              <div className="mt-2 text-3xl font-bold font-mono tabular-nums text-rose-600 dark:text-rose-400">
                {openComplaintsCount}
              </div>
              <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                {metrics.totalComplaints} total complaints logged
              </div>
            </div>
          </section>

          {/* Governance Two-Column Workspace */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* State Compliance Summary */}
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <MapPinned className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Top Failing Statutory Rules
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => navigateTo('monitoring')}
                  className="text-xs font-semibold text-amber-700 dark:text-amber-400 hover:underline flex items-center gap-1"
                >
                  <span>Full Analytics</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {metrics.ruleBreakdown.length === 0 ? (
                <div className="p-6 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300">
                  No statutory rule violation spikes recorded yet.
                </div>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-800">
                  {metrics.ruleBreakdown.slice(0, 5).map((rule) => (
                    <div
                      key={rule.ruleId}
                      className="py-3 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 dark:text-white truncate">
                          {rule.title}
                        </div>
                        <div className="font-mono text-slate-500 dark:text-slate-400">
                          {rule.ruleId}
                        </div>
                      </div>
                      <div className="font-mono tabular-nums text-right shrink-0">
                        <span className="font-bold text-red-700 dark:text-red-400">
                          {rule.failCount} FAIL
                        </span>
                        <span className="text-slate-400 mx-1.5">·</span>
                        <span className="text-amber-700 dark:text-amber-400">
                          {rule.warningCount + rule.unverifiedCount} WARN
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Recent Governance Audit Log */}
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Recent Rule &amp; Audit Events
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => navigateTo('rules')}
                  className="text-xs font-semibold text-amber-700 dark:text-amber-400 hover:underline flex items-center gap-1"
                >
                  <span>Rule Versions</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {auditEvents.length === 0 ? (
                <div className="p-6 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300">
                  Audit log entries appear when drafts are published or protected actions occur.
                </div>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-800">
                  {auditEvents.slice(0, 5).map((evt) => (
                    <div key={evt.eventId} className="py-2.5 text-xs space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-bold text-slate-900 dark:text-white">
                          {evt.action}
                        </span>
                        <span className="font-mono text-slate-500 dark:text-slate-400">
                          {new Date(evt.timestamp).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="text-slate-600 dark:text-slate-300 line-clamp-1">
                        {evt.details}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          <FeatureShowcase
            role="maintainer"
            onSelectFeature={(action) => {
              if (action === 'monitoring_heatmap') navigateTo('monitoring');
              else if (action === 'rule_repository') navigateTo('rules');
              else if (action === 'reports_history') navigateTo('history');
              else if (action === 'consumer_complaints') navigateTo('complaints');
            }}
          />
        </div>
      ) : activeView === 'monitoring' ? (
        <MonitoringDashboardView
          role="maintainer"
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
      ) : activeView === 'history' ? (
        <HistoryView
          role="maintainer"
          analyses={analyses}
          isLoading={isLoadingHistory}
          onSelectAnalysis={(a) => onSelectAnalysis(a)}
          onDeleteAnalysis={onDeleteAnalysis}
          onStartNew={() => navigateTo('monitoring')}
          onOpenComplaints={() => navigateTo('complaints')}
        />
      ) : activeView === 'complaints' ? (
        <ComplaintsView
          role="maintainer"
          complaints={complaints}
          prefill={complaintPrefill}
          highlightedComplaintId={highlightedComplaintId}
          onClearPrefill={() => setComplaintPrefill(null)}
          onComplaintCreated={onComplaintCreated}
          onComplaintUpdated={onComplaintUpdated}
        />
      ) : (
        <RuleRepositoryView
          role="maintainer"
          ruleSetVersions={ruleSetVersions}
          auditEvents={auditEvents}
          onRulesUpdated={onRulesUpdated}
        />
      )}
    </RoleDashboardShell>
  );
}
