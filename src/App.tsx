import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  BookOpenCheck,
  FilePlus2,
  History,
  Menu,
  MessageSquareWarning,
  Shield,
  X,
} from 'lucide-react';
import { ComplaintsView, type ComplaintPrefill } from './components/ComplaintsView';
import { HistoryView } from './components/HistoryView';
import { InspectionReportView } from './components/InspectionReportView';
import { MonitoringDashboardView } from './components/MonitoringDashboardView';
import { NewInspectionView } from './components/NewInspectionView';
import { RuleRepositoryView } from './components/RuleRepositoryView';
import { INITIAL_RULE_SET_VERSIONS, INITIAL_VERSION_ID } from './shared/rules';
import type {
  AnalysisRecord,
  AuditEvent,
  ConsumerComplaint,
  RuleSetVersion,
  SmartNotification,
  UserRole,
} from './shared/types';
import { fetchApiJson } from './utils/api';

type ActiveTab = 'inspect' | 'history' | 'monitoring' | 'complaints' | 'rules';

const ROLE_LABELS: Record<UserRole, string> = {
  inspector: 'Legal Metrology Inspector',
  manufacturer: 'Manufacturer / MSME',
  maintainer: 'Rule Maintainer / Admin',
};

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('inspect');
  const [role, setRole] = useState<UserRole>('inspector');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [mapsApiKey, setMapsApiKey] = useState<string>(
    (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || ''
  );
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);

  const [analyses, setAnalyses] = useState<AnalysisRecord[]>([]);
  const [selectedAnalysis, setSelectedAnalysis] = useState<AnalysisRecord | null>(null);
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);

  const [complaints, setComplaints] = useState<ConsumerComplaint[]>([]);
  const [notifications, setNotifications] = useState<SmartNotification[]>([]);
  const [complaintPrefill, setComplaintPrefill] = useState<ComplaintPrefill | null>(null);
  const [highlightedComplaintId, setHighlightedComplaintId] = useState<string | null>(null);

  const [ruleSetVersions, setRuleSetVersions] = useState<RuleSetVersion[]>(
    INITIAL_RULE_SET_VERSIONS
  );
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([]);

  useEffect(() => {
    const handler = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  const loadWorkspaceData = useCallback(async () => {
    setIsLoadingHistory(true);
    try {
      const [configRes, analysesRes, rulesRes, complaintsRes, notificationsRes] =
        await Promise.all([
          fetchApiJson<{ mapsApiKey?: string }>('/api/config'),
          fetchApiJson<{ analyses: AnalysisRecord[] }>('/api/analyses'),
          fetchApiJson<{ ruleSetVersions: RuleSetVersion[]; auditEvents: AuditEvent[] }>(
            '/api/rules'
          ),
          fetchApiJson<{ complaints: ConsumerComplaint[] }>('/api/complaints'),
          fetchApiJson<{ notifications: SmartNotification[] }>('/api/notifications'),
        ]);

      if (configRes.res.ok && configRes.data.mapsApiKey) {
        setMapsApiKey(configRes.data.mapsApiKey);
      }
      if (analysesRes.res.ok) {
        setAnalyses(analysesRes.data.analyses ?? []);
      }
      if (rulesRes.res.ok) {
        if (rulesRes.data.ruleSetVersions?.length > 0) {
          setRuleSetVersions(rulesRes.data.ruleSetVersions);
        }
        setAuditEvents(rulesRes.data.auditEvents ?? []);
      }
      if (complaintsRes.res.ok) {
        setComplaints(complaintsRes.data.complaints ?? []);
      }
      if (notificationsRes.res.ok) {
        setNotifications(notificationsRes.data.notifications ?? []);
      }
    } catch {
      // Keep defaults on transient network issue
    } finally {
      setIsLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    void loadWorkspaceData();
  }, [loadWorkspaceData]);

  const activeVersionId =
    ruleSetVersions.find((v) => v.status === 'active')?.versionId ?? INITIAL_VERSION_ID;

  const unreadAlertsCount = notifications.filter((n) => !n.read).length;
  const openComplaintsCount = complaints.filter(
    (c) => c.status === 'submitted' || c.status === 'under_review' || c.status === 'escalated'
  ).length;

  function handleAnalysisCompleted(record: AnalysisRecord) {
    setAnalyses((prev) => [record, ...prev.filter((a) => a.analysisId !== record.analysisId)]);
    setSelectedAnalysis(record);
    setActiveTab('inspect');
    void loadWorkspaceData();
  }

  function handleAnalysisUpdated(updated: AnalysisRecord) {
    setAnalyses((prev) =>
      prev.map((a) => (a.analysisId === updated.analysisId ? updated : a))
    );
    setSelectedAnalysis(updated);
    void loadWorkspaceData();
  }

  async function handleDeleteAnalysis(analysisId: string) {
    try {
      const res = await fetch(`/api/analyses/${analysisId}`, { method: 'DELETE' });
      if (res.ok) {
        setAnalyses((prev) => prev.filter((a) => a.analysisId !== analysisId));
        if (selectedAnalysis?.analysisId === analysisId) {
          setSelectedAnalysis(null);
        }
      }
    } catch {
      // ignore
    }
  }

  async function handleMarkNotificationRead(notificationId: string) {
    try {
      const res = await fetch(`/api/notifications/${notificationId}/read`, {
        method: 'POST',
      });
      if (res.ok) {
        setNotifications((prev) =>
          prev.map((n) => (n.notificationId === notificationId ? { ...n, read: true } : n))
        );
      }
    } catch {
      // ignore
    }
  }

  async function handleMarkAllNotificationsRead() {
    try {
      const res = await fetch('/api/notifications/read-all', { method: 'POST' });
      if (res.ok) {
        setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      }
    } catch {
      // ignore
    }
  }

  function handleNavigateNotification(alert: SmartNotification) {
    if (!alert.read) {
      void handleMarkNotificationRead(alert.notificationId);
    }
    if (alert.targetTab === 'inspect' && alert.targetId) {
      const found = analyses.find((a) => a.analysisId === alert.targetId);
      if (found) {
        setSelectedAnalysis(found);
        setActiveTab('inspect');
        return;
      }
    }
    if (alert.targetTab === 'complaints') {
      setHighlightedComplaintId(alert.targetId ?? null);
      setSelectedAnalysis(null);
      setActiveTab('complaints');
      return;
    }
    setSelectedAnalysis(null);
    setActiveTab(alert.targetTab);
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
        ? `Screening ${analysis.analysisId} flagged: ${failedRuleSummaries}`
        : `Reported from screening ${analysis.analysisId}.`,
    });
    setSelectedAnalysis(null);
    setActiveTab('complaints');
  }

  function navigateTo(tab: ActiveTab) {
    setActiveTab(tab);
    if (tab !== 'inspect') {
      setSelectedAnalysis(null);
    }
    setMobileMenuOpen(false);
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {gmpQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Top Bar Contract: strictly 3 zones separated by gap-8 */}
      <header className="h-16 bg-white border-b border-slate-200 px-5 lg:px-8 flex items-center justify-between gap-8 sticky top-0 z-30">
        {/* Zone 1: Single-line Brand Wordmark */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="lg:hidden p-2 text-slate-600 hover:text-slate-900 rounded-lg"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setSelectedAnalysis(null);
              navigateTo('inspect');
            }}
            className="text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 flex items-center gap-2.5"
          >
            <Shield className="w-6 h-6 text-blue-800 shrink-0" aria-hidden="true" />
            <span>LabelSure</span>
          </a>
        </div>

        {/* Zone 2: Clean Single-Line Text Navigation Links (5 links) */}
        <nav aria-label="Primary" className="hidden md:flex items-center gap-7 text-[15px] font-medium text-slate-600">
          <button
            type="button"
            onClick={() => {
              setSelectedAnalysis(null);
              navigateTo('inspect');
            }}
            className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 py-1.5 ${
              activeTab === 'inspect'
                ? 'text-slate-900 font-semibold border-b-2 border-slate-900'
                : ''
            }`}
          >
            New Inspection
          </button>
          <button
            type="button"
            onClick={() => navigateTo('history')}
            className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 py-1.5 ${
              activeTab === 'history'
                ? 'text-slate-900 font-semibold border-b-2 border-slate-900'
                : ''
            }`}
          >
            History
          </button>
          <button
            type="button"
            onClick={() => navigateTo('monitoring')}
            className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 py-1.5 ${
              activeTab === 'monitoring'
                ? 'text-slate-900 font-semibold border-b-2 border-slate-900'
                : ''
            }`}
          >
            Monitoring
          </button>
          <button
            type="button"
            onClick={() => navigateTo('complaints')}
            className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 py-1.5 ${
              activeTab === 'complaints'
                ? 'text-slate-900 font-semibold border-b-2 border-slate-900'
                : ''
            }`}
          >
            Complaints
          </button>
          <button
            type="button"
            onClick={() => navigateTo('rules')}
            className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 py-1.5 ${
              activeTab === 'rules'
                ? 'text-slate-900 font-semibold border-b-2 border-slate-900'
                : ''
            }`}
          >
            Rules
          </button>
        </nav>

        {/* Zone 3: 1 Primary Action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => {
              setSelectedAnalysis(null);
              navigateTo('inspect');
            }}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            Start Inspection
          </button>
        </div>
      </header>

      {/* Main Workspace Canvas: Sidebar (256px) + Content Viewport */}
      <div className="flex-1 flex relative">
        {/* Desktop & Mobile Sidebar */}
        <aside
          className={`${
            mobileMenuOpen ? 'fixed inset-y-16 left-0 z-20 flex' : 'hidden'
          } lg:sticky lg:top-16 lg:h-[calc(100vh-4rem)] lg:overflow-y-auto lg:flex w-64 shrink-0 bg-white border-r border-slate-200 p-5 flex-col justify-between`}
        >
          <div className="space-y-6">
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => {
                  setSelectedAnalysis(null);
                  navigateTo('inspect');
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-[15px] font-medium rounded-lg transition-colors ${
                  activeTab === 'inspect' && !selectedAnalysis
                    ? 'bg-slate-100 text-slate-900 font-semibold'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <FilePlus2 className="w-5 h-5 shrink-0" />
                <span>New Inspection</span>
              </button>
              <button
                type="button"
                onClick={() => navigateTo('history')}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 text-[15px] font-medium rounded-lg transition-colors ${
                  activeTab === 'history'
                    ? 'bg-slate-100 text-slate-900 font-semibold'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-3">
                  <History className="w-5 h-5 shrink-0" />
                  <span>History</span>
                </span>
                <span className="font-mono tabular-nums text-sm text-slate-500">
                  {analyses.length}
                </span>
              </button>
              <button
                type="button"
                onClick={() => navigateTo('monitoring')}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 text-[15px] font-medium rounded-lg transition-colors ${
                  activeTab === 'monitoring'
                    ? 'bg-slate-100 text-slate-900 font-semibold'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Activity className="w-5 h-5 shrink-0" />
                  <span>Monitoring</span>
                </span>
                {unreadAlertsCount > 0 && (
                  <span className="font-mono tabular-nums text-sm font-semibold text-red-700">
                    {unreadAlertsCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => navigateTo('complaints')}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 text-[15px] font-medium rounded-lg transition-colors ${
                  activeTab === 'complaints'
                    ? 'bg-slate-100 text-slate-900 font-semibold'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-3">
                  <MessageSquareWarning className="w-5 h-5 shrink-0" />
                  <span>Complaints</span>
                </span>
                <span className="font-mono tabular-nums text-sm text-slate-500">
                  {openComplaintsCount}
                </span>
              </button>
              <button
                type="button"
                onClick={() => navigateTo('rules')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-[15px] font-medium rounded-lg transition-colors ${
                  activeTab === 'rules'
                    ? 'bg-slate-100 text-slate-900 font-semibold'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <BookOpenCheck className="w-5 h-5 shrink-0" />
                <span>Rules</span>
              </button>
            </div>

            {/* Role Selector */}
            <div className="pt-5 border-t border-slate-200">
              <label
                htmlFor="workspace-role"
                className="block px-1 text-sm font-semibold text-slate-700 mb-2"
              >
                Role
              </label>
              <select
                id="workspace-role"
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="w-full px-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 font-medium"
              >
                {(Object.entries(ROLE_LABELS) as Array<[UserRole, string]>).map(
                  ([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  )
                )}
              </select>
            </div>
          </div>

          <div className="pt-4 mt-6 border-t border-slate-200 text-sm text-slate-500">
            <div className="font-mono text-slate-700">{activeVersionId}</div>
          </div>
        </aside>

        {/* Main Content Viewport */}
        <main className="flex-1 p-5 sm:p-8 lg:p-10 min-w-0">
          {selectedAnalysis ? (
            <InspectionReportView
              analysis={selectedAnalysis}
              role={role}
              onBack={() => setSelectedAnalysis(null)}
              onAnalysisUpdated={handleAnalysisUpdated}
              onFileComplaint={handleFileComplaintFromReport}
            />
          ) : activeTab === 'inspect' ? (
            <NewInspectionView
              role={role}
              activeVersionId={activeVersionId}
              onAnalysisCompleted={handleAnalysisCompleted}
              onNavigateTab={(tab) => navigateTo(tab)}
            />
          ) : activeTab === 'history' ? (
            <HistoryView
              analyses={analyses}
              isLoading={isLoadingHistory}
              onSelectAnalysis={(a) => {
                setSelectedAnalysis(a);
                setActiveTab('inspect');
              }}
              onDeleteAnalysis={handleDeleteAnalysis}
              onStartNew={() => {
                setSelectedAnalysis(null);
                setActiveTab('inspect');
              }}
            />
          ) : activeTab === 'monitoring' ? (
            <MonitoringDashboardView
              mapsApiKey={mapsApiKey}
              analyses={analyses}
              complaints={complaints}
              notifications={notifications}
              onMarkNotificationRead={handleMarkNotificationRead}
              onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
              onNavigateNotification={handleNavigateNotification}
              onOpenInspection={(analysisId) => {
                const found = analyses.find((a) => a.analysisId === analysisId);
                if (found) {
                  setSelectedAnalysis(found);
                  setActiveTab('inspect');
                }
              }}
              onOpenComplaints={() => {
                setSelectedAnalysis(null);
                setActiveTab('complaints');
              }}
            />
          ) : activeTab === 'complaints' ? (
            <ComplaintsView
              role={role}
              complaints={complaints}
              prefill={complaintPrefill}
              highlightedComplaintId={highlightedComplaintId}
              onClearPrefill={() => setComplaintPrefill(null)}
              onComplaintCreated={(complaint) => {
                setComplaints((prev) => [complaint, ...prev]);
                void loadWorkspaceData();
              }}
              onComplaintUpdated={(updated) => {
                setComplaints((prev) =>
                  prev.map((c) => (c.complaintId === updated.complaintId ? updated : c))
                );
                void loadWorkspaceData();
              }}
            />
          ) : (
            <RuleRepositoryView
              role={role}
              ruleSetVersions={ruleSetVersions}
              auditEvents={auditEvents}
              onRulesUpdated={(versions, events) => {
                setRuleSetVersions(versions);
                setAuditEvents(events);
              }}
            />
          )}
        </main>
      </div>
    </div>
  );
}
