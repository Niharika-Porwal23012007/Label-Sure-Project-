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
import { CATEGORY_LABELS } from '../shared/rules';
import type {
  AnalysisRecord,
  ConsumerComplaint,
  ProductCategory,
  SmartNotification,
} from '../shared/types';
import { GeoViolationHeatmap } from './GeoViolationHeatmap';

interface MonitoringDashboardViewProps {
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
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
          Monitoring &amp; Alerts
        </h1>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenComplaints}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <MessageSquareWarning className="w-4 h-4" />
            <span>Open Complaints</span>
          </button>
        </div>
      </div>

      {/* 5-Column Admin KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <span className="text-sm font-medium text-slate-600">Screenings</span>
          <div className="mt-1.5 text-3xl font-bold font-mono tabular-nums text-slate-900">
            {metrics.totalAnalyses}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
            {metrics.compliantCount} pass · {metrics.violationCount} fail
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <span className="text-sm font-medium text-slate-600">Hotspots</span>
          <div className="mt-1.5 text-3xl font-bold font-mono tabular-nums text-red-700">
            {metrics.activeHotspotsCount}
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            City clusters
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <span className="text-sm font-medium text-slate-600">Open Tickets</span>
          <div className="mt-1.5 text-3xl font-bold font-mono tabular-nums text-amber-700">
            {metrics.openComplaints}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
            {metrics.escalatedComplaints} escalated · {metrics.totalComplaints} total
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <span className="text-sm font-medium text-slate-600">Pending Review</span>
          <div className="mt-1.5 text-3xl font-bold font-mono tabular-nums text-indigo-700">
            {metrics.unverifiedCount}
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            Human sign-off
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 col-span-2 sm:col-span-1">
          <span className="text-sm font-medium text-slate-600">Unread Alerts</span>
          <div className="mt-1.5 text-3xl font-bold font-mono tabular-nums text-slate-900">
            {metrics.unreadNotifications}
          </div>
          <div className="mt-1.5 text-xs text-red-700 font-mono tabular-nums font-medium">
            {metrics.criticalNotifications} critical
          </div>
        </div>
      </div>

      {/* Geo-Tagged Violation Heatmap + Regional Hotspot Leaderboard */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                <MapPinned className="w-5 h-5 text-blue-800" />
                <span>Violation Heatmap</span>
              </h2>

              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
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
                    className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      sourceFilter === val
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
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
                className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-800"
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
                className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-800"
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
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-slate-900">
              Regional Risk
            </h2>
            {selectedRegionKey && (
              <button
                type="button"
                onClick={() => setSelectedRegionKey(null)}
                className="text-sm font-medium text-blue-800 hover:underline whitespace-nowrap shrink-0"
              >
                Reset
              </button>
            )}
          </div>

          {hotspots.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No incidents match active filters.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 max-h-[500px] overflow-y-auto">
              {hotspots.map((hotspot) => {
                const isSelected = hotspot.regionKey === selectedRegionKey;
                const riskColor =
                  hotspot.intensityScore >= 55
                    ? 'bg-red-600'
                    : hotspot.intensityScore >= 30
                      ? 'bg-amber-600'
                      : 'bg-emerald-600';

                return (
                  <button
                    key={hotspot.regionKey}
                    type="button"
                    onClick={() =>
                      setSelectedRegionKey(isSelected ? null : hotspot.regionKey)
                    }
                    className={`w-full text-left px-5 py-4 transition-colors ${
                      isSelected ? 'bg-slate-100' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-base font-semibold text-slate-900 truncate">
                        {hotspot.city}, {hotspot.state}
                      </span>
                      <span className="font-mono tabular-nums text-sm font-bold text-slate-900 shrink-0">
                        {hotspot.intensityScore}/100
                      </span>
                    </div>
                    <div className="mt-2 w-full h-2 bg-slate-100 rounded-xs overflow-hidden">
                      <div
                        className={`h-full ${riskColor}`}
                        style={{ width: `${hotspot.intensityScore}%` }}
                      />
                    </div>
                    <div className="mt-2 flex items-center gap-2 text-xs font-mono tabular-nums text-slate-600">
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
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h2 className="text-lg font-semibold text-slate-900">
            Top Rule Violations
          </h2>

          {metrics.ruleBreakdown.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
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
                        <span className="font-mono font-semibold text-slate-900 mr-2">
                          {item.ruleId}
                        </span>
                        <span className="text-slate-700">{item.title}</span>
                      </div>
                      <span className="font-mono tabular-nums text-slate-700 shrink-0">
                        {item.failCount}F / {item.warningCount}W / {item.unverifiedCount}U
                      </span>
                    </div>
                    <div className="w-full h-2.5 bg-slate-100 rounded-xs overflow-hidden">
                      <div
                        className="h-full bg-slate-800"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-lg font-semibold text-slate-900">
              State Summary
            </h2>
          </div>
          {metrics.stateSummary.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500">
              No regional data available yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="py-3.5 px-5 font-semibold">State / UT</th>
                    <th className="py-3.5 px-3 font-semibold text-right">Checks</th>
                    <th className="py-3.5 px-3 font-semibold text-right">Violations</th>
                    <th className="py-3.5 px-3 font-semibold text-right">Tickets</th>
                    <th className="py-3.5 px-5 font-semibold text-right">Open</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {metrics.stateSummary.map((row) => (
                    <tr key={row.state} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-5 font-medium text-slate-900">
                        {row.state}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-700">
                        {row.inspections}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums font-semibold text-red-700">
                        {row.fails}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-700">
                        {row.complaints}
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono tabular-nums font-semibold text-amber-700">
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
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Bell className="w-5 h-5 text-slate-700" />
            <h2 className="text-lg font-semibold text-slate-900">
              Smart Alerts
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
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
                  className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    alertFilter === key
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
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
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <CheckCheck className="w-4 h-4" />
                <span>Mark all read</span>
              </button>
            )}
          </div>
        </div>

        {filteredNotifications.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No alerts match this filter.
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {filteredNotifications.map((alert) => (
              <div
                key={alert.notificationId}
                className={`px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  alert.read ? 'bg-white' : 'bg-slate-50/80'
                }`}
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2.5 text-sm">
                    {alert.severity === 'critical' ? (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-red-700">
                        <ShieldAlert className="w-4 h-4 shrink-0" />
                        <span>CRITICAL</span>
                      </span>
                    ) : alert.severity === 'warning' ? (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-amber-700">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        <span>ALERT</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>UPDATE</span>
                      </span>
                    )}
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className="text-base font-semibold text-slate-900">{alert.title}</span>
                    {!alert.read && (
                      <>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className="font-mono text-xs font-semibold text-blue-800">
                          UNREAD
                        </span>
                      </>
                    )}
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">
                    {alert.message}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-mono tabular-nums">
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
                      className="px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap shrink-0"
                    >
                      Mark read
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onNavigateNotification(alert)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg whitespace-nowrap shrink-0"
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
