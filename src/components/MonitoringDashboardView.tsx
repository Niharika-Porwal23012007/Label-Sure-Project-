import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Bell,
  CheckCheck,
  CheckCircle2,
  MapPinned,
  MessageSquareWarning,
  ShieldAlert,
} from 'lucide-react';
import {
  aggregateGeoHotspots,
  computeAdminMetrics,
  type HotspotFilterOptions,
} from '../shared/monitoringEngine';
import { getRoleSpec } from '../shared/rolePermissions';
import { CATEGORY_LABELS } from '../shared/rules';
import type {
  AnalysisRecord,
  ConsumerComplaint,
  ProductCategory,
  SmartNotification,
  UserRole,
} from '../shared/types';
import { GeoViolationHeatmap } from './GeoViolationHeatmap';

interface MonitoringDashboardViewProps {
  role: UserRole;
  mapsApiKey: string;
  analyses: AnalysisRecord[];
  complaints: ConsumerComplaint[];
  notifications: SmartNotification[];
  onMarkNotificationRead: (notificationId: string) => Promise<void>;
  onMarkAllNotificationsRead: () => Promise<void>;
  onNavigateNotification: (notification: SmartNotification) => void;
  onOpenInspection: (analysisId: string) => void;
  onOpenComplaints: () => void;
}

type NotificationFilter = 'all' | 'unread' | 'critical' | 'hotspot_spike' | 'consumer_complaint';

export function MonitoringDashboardView({
  role,
  mapsApiKey,
  analyses,
  complaints,
  notifications,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  onNavigateNotification,
  onOpenInspection,
  onOpenComplaints,
}: MonitoringDashboardViewProps) {
  const roleSpec = getRoleSpec(role);
  const [sourceFilter, setSourceFilter] = useState<HotspotFilterOptions['source']>('all');
  const [severityFilter, setSeverityFilter] = useState<HotspotFilterOptions['severity']>('all');
  const [categoryFilter, setCategoryFilter] = useState<ProductCategory | 'all'>('all');
  const [selectedRegionKey, setSelectedRegionKey] = useState<string | null>(null);
  const [alertFilter, setAlertFilter] = useState<NotificationFilter>('all');

  const metrics = useMemo(
    () => computeAdminMetrics(analyses, complaints, notifications),
    [analyses, complaints, notifications]
  );

  const hotspots = useMemo(
    () =>
      aggregateGeoHotspots(analyses, complaints, {
        source: sourceFilter,
        severity: severityFilter,
        category: categoryFilter,
      }),
    [analyses, complaints, sourceFilter, severityFilter, categoryFilter]
  );

  const filteredNotifications = useMemo(() => {
    return notifications.filter((n) => {
      if (alertFilter === 'unread') return !n.read;
      if (alertFilter === 'critical') return n.severity === 'critical';
      if (alertFilter === 'hotspot_spike') return n.type === 'hotspot_spike';
      if (alertFilter === 'consumer_complaint') return n.type === 'consumer_complaint';
      return true;
    });
  }, [notifications, alertFilter]);

  const maxRuleTotal = Math.max(
    1,
    ...metrics.ruleBreakdown.map((r) => r.failCount + r.warningCount + r.unverifiedCount)
  );

  return (
    <div className="max-w-7xl mx-auto space-y-8">
      {/* Header */}
      <div className="rounded-2xl bg-gradient-to-r from-indigo-900 via-blue-900 to-slate-900 text-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-indigo-700/40 shadow-sm">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            {roleSpec.monitoringPageCopy.title}
          </h1>
          <p className="mt-1 text-sm text-blue-100">
            {roleSpec.monitoringPageCopy.subtitle}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenComplaints}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-indigo-950 bg-white hover:bg-blue-50 rounded-xl transition-colors whitespace-nowrap shrink-0 shadow-xs"
          >
            <MessageSquareWarning className="w-4 h-4" />
            <span>Open Complaints</span>
          </button>
        </div>
      </div>

      {/* 5-Column Admin KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
        <div className="bg-gradient-to-br from-blue-50 to-indigo-50/70 dark:from-blue-950/45 dark:to-slate-900 border border-blue-200 dark:border-blue-900/70 rounded-2xl p-5 shadow-xs">
          <span className="text-sm font-medium text-blue-900 dark:text-blue-200">Screenings</span>
          <div className="mt-1.5 text-3xl font-bold font-mono tabular-nums text-blue-900 dark:text-blue-100">
            {metrics.totalAnalyses}
          </div>
          <div className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
            {metrics.compliantCount} pass · {metrics.violationCount} fail
          </div>
        </div>

        <div className="bg-gradient-to-br from-rose-50 to-red-50/70 dark:from-rose-950/45 dark:to-slate-900 border border-rose-200 dark:border-rose-900/70 rounded-2xl p-5 shadow-xs">
          <span className="text-sm font-medium text-rose-900 dark:text-rose-200">Hotspots</span>
          <div className="mt-1.5 text-3xl font-bold font-mono tabular-nums text-red-700 dark:text-red-400">
            {metrics.activeHotspotsCount}
          </div>
          <div className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
            City clusters
          </div>
        </div>

        <div className="bg-gradient-to-br from-amber-50 to-orange-50/70 dark:from-amber-950/45 dark:to-slate-900 border border-amber-200 dark:border-amber-900/70 rounded-2xl p-5 shadow-xs">
          <span className="text-sm font-medium text-amber-900 dark:text-amber-200">Open Tickets</span>
          <div className="mt-1.5 text-3xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400">
            {metrics.openComplaints}
          </div>
          <div className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
            {metrics.escalatedComplaints} escalated · {metrics.totalComplaints} total
          </div>
        </div>

        <div className="bg-gradient-to-br from-indigo-50 to-violet-50/70 dark:from-indigo-950/45 dark:to-slate-900 border border-indigo-200 dark:border-indigo-900/70 rounded-2xl p-5 shadow-xs">
          <span className="text-sm font-medium text-indigo-900 dark:text-indigo-200">Pending Review</span>
          <div className="mt-1.5 text-3xl font-bold font-mono tabular-nums text-indigo-700 dark:text-indigo-400">
            {metrics.unverifiedCount}
          </div>
          <div className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
            Human sign-off
          </div>
        </div>

        <div className="bg-gradient-to-br from-cyan-50 to-sky-50/70 dark:from-cyan-950/45 dark:to-slate-900 border border-cyan-200 dark:border-cyan-900/70 rounded-2xl p-5 col-span-2 sm:col-span-1 shadow-xs">
          <span className="text-sm font-medium text-cyan-900 dark:text-cyan-200">Unread Alerts</span>
          <div className="mt-1.5 text-3xl font-bold font-mono tabular-nums text-cyan-900 dark:text-cyan-100">
            {metrics.unreadNotifications}
          </div>
          <div className="mt-1.5 text-xs text-red-700 dark:text-red-400 font-mono tabular-nums font-medium">
            {metrics.criticalNotifications} critical
          </div>
        </div>
      </div>

      {/* Geo-Tagged Violation Heatmap + Regional Hotspot Leaderboard */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 shadow-xs">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <MapPinned className="w-5 h-5 text-blue-700 dark:text-blue-400" />
                <span>Violation Heatmap</span>
              </h2>

              <div className="flex items-center gap-1 p-1 bg-indigo-50/80 dark:bg-slate-800 border border-indigo-100 dark:border-slate-700 rounded-xl">
                {(
                  [
                    ['all', 'All'],
                    ['inspections', 'Inspections'],
                    ['complaints', 'Complaints'],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setSourceFilter(val)}
                    className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                      sourceFilter === val
                        ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select
                aria-label="Filter heatmap by severity"
                value={severityFilter}
                onChange={(e) =>
                  setSeverityFilter(e.target.value as HotspotFilterOptions['severity'])
                }
                className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100"
              >
                <option value="all">All Severities</option>
                <option value="critical">Critical / FAIL</option>
                <option value="warning">Warnings &amp; Review</option>
              </select>

              <select
                aria-label="Filter heatmap by commodity category"
                value={categoryFilter}
                onChange={(e) =>
                  setCategoryFilter(e.target.value as ProductCategory | 'all')
                }
                className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100"
              >
                <option value="all">All Categories</option>
                {(Object.entries(CATEGORY_LABELS) as Array<[ProductCategory, string]>).map(
                  ([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  )
                )}
              </select>
            </div>
          </div>

          <GeoViolationHeatmap
            apiKey={mapsApiKey}
            hotspots={hotspots}
            selectedRegionKey={selectedRegionKey}
            onSelectRegion={setSelectedRegionKey}
            onOpenInspection={onOpenInspection}
            onOpenComplaints={onOpenComplaints}
          />
        </div>

        {/* Regional Hotspot Leaderboard */}
        <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
          <div className="px-5 py-4 bg-gradient-to-r from-indigo-50/70 to-blue-50/40 dark:from-indigo-950/40 dark:to-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Regional Risk
            </h2>
            {selectedRegionKey && (
              <button
                type="button"
                onClick={() => setSelectedRegionKey(null)}
                className="text-sm font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
              >
                Reset
              </button>
            )}
          </div>

          {hotspots.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No incidents match active filters.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-[500px] overflow-y-auto">
              {hotspots.map((hotspot) => {
                const isSelected = hotspot.regionKey === selectedRegionKey;
                const riskColor =
                  hotspot.intensityScore >= 55
                    ? 'bg-gradient-to-r from-rose-500 to-red-600'
                    : hotspot.intensityScore >= 30
                      ? 'bg-gradient-to-r from-amber-500 to-orange-500'
                      : 'bg-gradient-to-r from-emerald-500 to-teal-500';

                return (
                  <button
                    key={hotspot.regionKey}
                    type="button"
                    onClick={() =>
                      setSelectedRegionKey(isSelected ? null : hotspot.regionKey)
                    }
                    className={`w-full text-left px-5 py-4 transition-colors ${
                      isSelected
                        ? 'bg-indigo-50/80 dark:bg-indigo-950/40'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {hotspot.city}, {hotspot.state}
                      </span>
                      <span className="font-mono tabular-nums text-sm font-bold text-slate-900 dark:text-slate-100 shrink-0">
                        {hotspot.intensityScore}/100
                      </span>
                    </div>
                    <div className="mt-2 w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full ${riskColor}`}
                        style={{ width: `${hotspot.intensityScore}%` }}
                      />
                    </div>
                    <div className="mt-2 flex items-center gap-2 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
                      <span>{hotspot.inspectionFails} fails</span>
                      <span aria-hidden="true">·</span>
                      <span>{hotspot.complaintCount} complaints</span>
                      <span aria-hidden="true">·</span>
                      <span>{hotspot.inspectionUnverified} review</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Admin Analytics Split: Rule Breakdown + State Summary */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 shadow-xs">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Top Rule Violations
          </h2>

          {metrics.ruleBreakdown.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No violations recorded yet.
            </p>
          ) : (
            <div className="space-y-4">
              {metrics.ruleBreakdown.slice(0, 6).map((item) => {
                const total = item.failCount + item.warningCount + item.unverifiedCount;
                const pct = Math.round((total / maxRuleTotal) * 100);
                return (
                  <div key={item.ruleId} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <div className="min-w-0 truncate">
                        <span className="font-mono font-semibold text-indigo-700 dark:text-indigo-400 mr-2">
                          {item.ruleId}
                        </span>
                        <span className="text-slate-700 dark:text-slate-300">{item.title}</span>
                      </div>
                      <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300 shrink-0">
                        {item.failCount}F / {item.warningCount}W / {item.unverifiedCount}U
                      </span>
                    </div>
                    <div className="w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-blue-600 to-indigo-600"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
          <div className="px-5 py-4 bg-gradient-to-r from-indigo-50/70 to-blue-50/40 dark:from-indigo-950/40 dark:to-slate-900 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              State Summary
            </h2>
          </div>
          {metrics.stateSummary.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No regional data available yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300">
                    <th className="py-3.5 px-5 font-semibold">State / UT</th>
                    <th className="py-3.5 px-3 font-semibold text-right">Checks</th>
                    <th className="py-3.5 px-3 font-semibold text-right">Violations</th>
                    <th className="py-3.5 px-3 font-semibold text-right">Tickets</th>
                    <th className="py-3.5 px-5 font-semibold text-right">Open</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {metrics.stateSummary.map((row) => (
                    <tr key={row.state} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50">
                      <td className="py-3.5 px-5 font-medium text-slate-900 dark:text-slate-100">
                        {row.state}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {row.inspections}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums font-semibold text-red-700 dark:text-red-400">
                        {row.fails}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {row.complaints}
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono tabular-nums font-semibold text-amber-700 dark:text-amber-400">
                        {row.openComplaints}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* Smart Notifications Feed */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
        <div className="px-5 py-4 bg-gradient-to-r from-indigo-50/70 to-blue-50/40 dark:from-indigo-950/40 dark:to-slate-900 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Bell className="w-5 h-5 text-indigo-700 dark:text-indigo-400" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Smart Alerts
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1 p-1 bg-indigo-100/70 dark:bg-slate-800 rounded-xl overflow-x-auto">
              {(
                [
                  ['all', 'All'],
                  ['unread', `Unread (${metrics.unreadNotifications})`],
                  ['critical', 'Critical'],
                  ['hotspot_spike', 'Hotspots'],
                  ['consumer_complaint', 'Complaints'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setAlertFilter(key)}
                  className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    alertFilter === key
                      ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {metrics.unreadNotifications > 0 && (
              <button
                type="button"
                onClick={() => void onMarkAllNotificationsRead()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-xl transition-colors whitespace-nowrap shrink-0"
              >
                <CheckCheck className="w-4 h-4" />
                <span>Mark all read</span>
              </button>
            )}
          </div>
        </div>

        {filteredNotifications.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            No alerts match this filter.
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {filteredNotifications.map((alert) => (
              <div
                key={alert.notificationId}
                className={`px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  alert.read
                    ? 'bg-white dark:bg-slate-900'
                    : 'bg-indigo-50/50 dark:bg-indigo-950/25'
                }`}
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2.5 text-sm">
                    {alert.severity === 'critical' ? (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-red-700 dark:text-red-400">
                        <ShieldAlert className="w-4 h-4 shrink-0" />
                        <span>CRITICAL</span>
                      </span>
                    ) : alert.severity === 'warning' ? (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-amber-700 dark:text-amber-400">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        <span>ALERT</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>UPDATE</span>
                      </span>
                    )}
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                    <span className="text-base font-semibold text-slate-900 dark:text-slate-100">
                      {alert.title}
                    </span>
                    {!alert.read && (
                      <>
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                        <span className="font-mono text-xs font-semibold text-blue-700 dark:text-blue-400">
                          UNREAD
                        </span>
                      </>
                    )}
                  </div>
                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                    {alert.message}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    <span>{alert.regionLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{new Date(alert.createdAt).toLocaleString()}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  {!alert.read && (
                    <button
                      type="button"
                      onClick={() => void onMarkNotificationRead(alert.notificationId)}
                      className="px-3.5 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-xl whitespace-nowrap shrink-0"
                    >
                      Mark read
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onNavigateNotification(alert)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-gradient-to-r from-blue-700 to-indigo-700 hover:from-blue-600 hover:to-indigo-600 rounded-xl whitespace-nowrap shrink-0"
                  >
                    <span>{alert.actionLabel}</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
