import { useCallback, useEffect, useState } from 'react';
import { AdminDashboard } from './components/dashboards/AdminDashboard';
import { InspectorDashboard } from './components/dashboards/InspectorDashboard';
import { MsmeDashboard } from './components/dashboards/MsmeDashboard';
import { PublicDashboard } from './components/dashboards/PublicDashboard';
import { LoginPage } from './components/LoginPage';
import {
  clearSession,
  getDashboardPathForRole,
  getStoredSession,
  LOGIN_PATH,
  parseRoleFromPath,
  saveSession,
  type UserIdentity,
} from './shared/authTypes';
import {
  canRolePerform,
  filterAnalysesForRole,
} from './shared/rolePermissions';
import { INITIAL_RULE_SET_VERSIONS, INITIAL_VERSION_ID } from './shared/rules';
import type {
  AnalysisRecord,
  AuditEvent,
  ConsumerComplaint,
  RuleSetVersion,
  SmartNotification,
  UserRole,
} from './shared/types';
import { fetchApiJson, setApiClientRole } from './utils/api';
import { useTheme } from './utils/theme';

function syncUrlPath(nextPath: string) {
  if (typeof window === 'undefined') return;
  if (window.location.pathname !== nextPath) {
    window.history.pushState({}, '', nextPath);
  }
}

export default function App() {
  const { theme, toggleTheme } = useTheme();

  const [requestedRole, setRequestedRole] = useState<UserRole | null>(() =>
    typeof window !== 'undefined' ? parseRoleFromPath(window.location.pathname) : null
  );

  const [currentIdentity, setCurrentIdentity] = useState<UserIdentity | null>(() => {
    if (typeof window !== 'undefined') {
      const path = window.location.pathname.toLowerCase().replace(/\/+$/, '');
      if (path === '/login') {
        clearSession();
        setApiClientRole(null);
        return null;
      }
    }
    const stored = getStoredSession();
    setApiClientRole(stored?.role ?? null);
    return stored;
  });

  const [mapsApiKey, setMapsApiKey] = useState<string>(
    (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || ''
  );
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);

  const [analyses, setAnalyses] = useState<AnalysisRecord[]>([]);
  const [selectedAnalysis, setSelectedAnalysis] = useState<AnalysisRecord | null>(null);
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);

  const [complaints, setComplaints] = useState<ConsumerComplaint[]>([]);
  const [notifications, setNotifications] = useState<SmartNotification[]>([]);

  const [ruleSetVersions, setRuleSetVersions] = useState<RuleSetVersion[]>(
    INITIAL_RULE_SET_VERSIONS
  );
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([]);

  useEffect(() => {
    const handler = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  // Keep URL aligned with authentication state and isolated role portal path
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!currentIdentity) {
      const pathRole = parseRoleFromPath(window.location.pathname);
      if (pathRole) {
        setRequestedRole(pathRole);
      }
      syncUrlPath(LOGIN_PATH);
    } else {
      syncUrlPath(getDashboardPathForRole(currentIdentity.role));
    }
  }, [currentIdentity]);

  // Handle browser Back/Forward navigation safely without exposing other roles
  useEffect(() => {
    const onPopState = () => {
      const path = window.location.pathname.toLowerCase().replace(/\/+$/, '') || '/';
      if (path === '/login' || !currentIdentity) {
        const pathRole = parseRoleFromPath(path);
        setRequestedRole(pathRole);
        if (path === '/login' && currentIdentity) {
          clearSession();
          setApiClientRole(null);
          setCurrentIdentity(null);
          setSelectedAnalysis(null);
        }
        return;
      }
      const targetRole = getDashboardPathForRole(currentIdentity.role);
      if (path !== targetRole) {
        syncUrlPath(targetRole);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [currentIdentity]);

  const role = currentIdentity?.role ?? null;

  const loadWorkspaceData = useCallback(async () => {
    if (!currentIdentity || !role) return;
    setApiClientRole(role);
    setIsLoadingHistory(true);
    try {
      const canMonitor = canRolePerform(role, 'view_monitoring');
      const reqHeaders = { 'X-User-Role': role };

      const [configRes, analysesRes, rulesRes, complaintsRes, notificationsRes] =
        await Promise.all([
          fetchApiJson<{ mapsApiKey?: string }>('/api/config', { headers: reqHeaders }),
          fetchApiJson<{ analyses: AnalysisRecord[] }>('/api/analyses', { headers: reqHeaders }),
          fetchApiJson<{ ruleSetVersions: RuleSetVersion[]; auditEvents: AuditEvent[] }>(
            '/api/rules',
            { headers: reqHeaders }
          ),
          fetchApiJson<{ complaints: ConsumerComplaint[] }>('/api/complaints', {
            headers: reqHeaders,
          }),
          canMonitor
            ? fetchApiJson<{ notifications: SmartNotification[] }>('/api/notifications', {
                headers: reqHeaders,
              })
            : Promise.resolve(null),
        ]);

      if (configRes.res.ok && configRes.data.mapsApiKey) {
        setMapsApiKey(configRes.data.mapsApiKey);
      }
      if (analysesRes.res.ok) {
        setAnalyses(filterAnalysesForRole(analysesRes.data.analyses ?? [], role));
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
      if (notificationsRes && notificationsRes.res.ok) {
        setNotifications(notificationsRes.data.notifications ?? []);
      } else if (!canMonitor) {
        setNotifications([]);
      }
    } catch {
      // Keep defaults on transient network issue
    } finally {
      setIsLoadingHistory(false);
    }
  }, [currentIdentity, role]);

  useEffect(() => {
    void loadWorkspaceData();
  }, [loadWorkspaceData]);

  const activeVersionId =
    ruleSetVersions.find((v) => v.status === 'active')?.versionId ?? INITIAL_VERSION_ID;

  function handleLogin(identity: UserIdentity) {
    setApiClientRole(identity.role);
    setCurrentIdentity(identity);
    setRequestedRole(null);
    setSelectedAnalysis(null);
    saveSession(identity);
    syncUrlPath(getDashboardPathForRole(identity.role));
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function handleLogout() {
    clearSession();
    setApiClientRole(null);
    setCurrentIdentity(null);
    setRequestedRole(null);
    setSelectedAnalysis(null);
    setAnalyses([]);
    setComplaints([]);
    setNotifications([]);
    syncUrlPath(LOGIN_PATH);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function handleAnalysisCompleted(record: AnalysisRecord) {
    setAnalyses((prev) => [record, ...prev.filter((a) => a.analysisId !== record.analysisId)]);
    setSelectedAnalysis(record);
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
    if (!role || !canRolePerform(role, 'delete_analysis')) return;
    try {
      const { res } = await fetchApiJson<{ deleted?: boolean }>(
        `/api/analyses/${analysisId}`,
        { method: 'DELETE' }
      );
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
      const { res } = await fetchApiJson<{ notification?: SmartNotification }>(
        `/api/notifications/${notificationId}/read`,
        { method: 'POST' }
      );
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
      const { res } = await fetchApiJson<{ notifications?: SmartNotification[] }>(
        '/api/notifications/read-all',
        { method: 'POST' }
      );
      if (res.ok) {
        setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      }
    } catch {
      // ignore
    }
  }

  // Always ask for login first before opening any role dashboard
  if (!currentIdentity) {
    return (
      <LoginPage
        onLogin={handleLogin}
        theme={theme}
        onToggleTheme={toggleTheme}
        requestedRole={requestedRole}
      />
    );
  }

  return (
    <>
      {gmpQuotaExceeded && (
        <div className="bg-amber-50 dark:bg-amber-950/90 border-b border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 dark:text-amber-100 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {currentIdentity.role === 'inspector' ? (
        <InspectorDashboard
          identity={currentIdentity}
          theme={theme}
          onToggleTheme={toggleTheme}
          onLogout={handleLogout}
          activeVersionId={activeVersionId}
          mapsApiKey={mapsApiKey}
          analyses={analyses}
          isLoadingHistory={isLoadingHistory}
          complaints={complaints}
          notifications={notifications}
          selectedAnalysis={selectedAnalysis}
          onSelectAnalysis={setSelectedAnalysis}
          onAnalysisCompleted={handleAnalysisCompleted}
          onAnalysisUpdated={handleAnalysisUpdated}
          onDeleteAnalysis={handleDeleteAnalysis}
          onMarkNotificationRead={handleMarkNotificationRead}
          onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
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
      ) : currentIdentity.role === 'manufacturer' ? (
        <MsmeDashboard
          identity={currentIdentity}
          theme={theme}
          onToggleTheme={toggleTheme}
          onLogout={handleLogout}
          activeVersionId={activeVersionId}
          analyses={analyses}
          isLoadingHistory={isLoadingHistory}
          selectedAnalysis={selectedAnalysis}
          onSelectAnalysis={setSelectedAnalysis}
          onAnalysisCompleted={handleAnalysisCompleted}
          onAnalysisUpdated={handleAnalysisUpdated}
          onDeleteAnalysis={handleDeleteAnalysis}
        />
      ) : currentIdentity.role === 'maintainer' ? (
        <AdminDashboard
          identity={currentIdentity}
          theme={theme}
          onToggleTheme={toggleTheme}
          onLogout={handleLogout}
          activeVersionId={activeVersionId}
          mapsApiKey={mapsApiKey}
          analyses={analyses}
          isLoadingHistory={isLoadingHistory}
          complaints={complaints}
          notifications={notifications}
          ruleSetVersions={ruleSetVersions}
          auditEvents={auditEvents}
          selectedAnalysis={selectedAnalysis}
          onSelectAnalysis={setSelectedAnalysis}
          onAnalysisUpdated={handleAnalysisUpdated}
          onDeleteAnalysis={handleDeleteAnalysis}
          onMarkNotificationRead={handleMarkNotificationRead}
          onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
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
          onRulesUpdated={(versions, events) => {
            setRuleSetVersions(versions);
            setAuditEvents(events);
          }}
        />
      ) : (
        <PublicDashboard
          identity={currentIdentity}
          theme={theme}
          onToggleTheme={toggleTheme}
          onLogout={handleLogout}
          activeVersionId={activeVersionId}
          analyses={analyses}
          isLoadingHistory={isLoadingHistory}
          complaints={complaints}
          selectedAnalysis={selectedAnalysis}
          onSelectAnalysis={setSelectedAnalysis}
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
      )}
    </>
  );
}
