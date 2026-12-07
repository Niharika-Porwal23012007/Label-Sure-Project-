import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  CheckSquare,
  FilePlus2,
  History,
  LayoutDashboard,
  PackageCheck,
  Square,
} from 'lucide-react';
import type { UserIdentity } from '../../shared/authTypes';
import { getRoleSpec } from '../../shared/rolePermissions';
import { CATEGORY_LABELS } from '../../shared/rules';
import type { AnalysisRecord } from '../../shared/types';
import type { AppTheme } from '../../utils/theme';
import { useLanguage } from '../../utils/languageContext';
import { FeatureShowcase } from '../FeatureShowcase';
import { HistoryView } from '../HistoryView';
import { InspectionReportView } from '../InspectionReportView';
import { NewInspectionView } from '../NewInspectionView';
import { StatusBadge } from '../StatusBadge';
import { RoleDashboardShell, type DashboardNavItem } from './RoleDashboardShell';

export type MsmeViewTab = 'overview' | 'inspect' | 'history';

const PRE_PRINT_CHECKLIST = [
  {
    id: 'mrp-phrase',
    label: 'MRP states "(Inclusive of all taxes)" clearly in English or Hindi',
  },
  {
    id: 'si-units',
    label: 'Net quantity uses standard SI metric units (g, kg, ml, l) without "gms"',
  },
  {
    id: 'fssai-logo',
    label: '14-digit FSSAI license appears beside the FSSAI emblem on packaged food',
  },
  {
    id: 'consumer-care',
    label: 'Customer care phone number, email, and manufacturer address are legible',
  },
  {
    id: 'qr-parity',
    label: 'Printed QR code digital payload matches physical artwork pricing & batch',
  },
];

interface MsmeDashboardProps {
  identity: UserIdentity;
  theme: AppTheme;
  onToggleTheme: () => void;
  onLogout: () => void;
  activeVersionId: string;
  analyses: AnalysisRecord[];
  isLoadingHistory: boolean;
  selectedAnalysis: AnalysisRecord | null;
  onSelectAnalysis: (analysis: AnalysisRecord | null) => void;
  onAnalysisCompleted: (record: AnalysisRecord) => void;
  onAnalysisUpdated: (record: AnalysisRecord) => void;
  onDeleteAnalysis: (analysisId: string) => void;
}

export function MsmeDashboard({
  identity,
  theme,
  onToggleTheme,
  onLogout,
  activeVersionId,
  analyses,
  isLoadingHistory,
  selectedAnalysis,
  onSelectAnalysis,
  onAnalysisCompleted,
  onAnalysisUpdated,
  onDeleteAnalysis,
}: MsmeDashboardProps) {
  const [activeView, setActiveView] = useState<MsmeViewTab>('overview');
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({
    'mrp-phrase': true,
    'si-units': true,
  });
  const { t } = useLanguage();

  const roleSpec = getRoleSpec('manufacturer');

  const stats = useMemo(() => {
    const passed = analyses.filter((a) => a.overallStatus === 'PASS').length;
    const needsFix = analyses.filter((a) => a.overallStatus !== 'PASS').length;
    const rate = analyses.length > 0 ? Math.round((passed / analyses.length) * 100) : 0;
    return { total: analyses.length, passed, needsFix, rate };
  }, [analyses]);

  const isHydrating = isLoadingHistory && analyses.length === 0;

  function navigateTo(view: MsmeViewTab) {
    setActiveView(view);
    onSelectAnalysis(null);
  }

  function toggleChecklist(id: string) {
    setCheckedItems((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  const navItems: Array<DashboardNavItem<MsmeViewTab>> = [
    {
      id: 'overview',
      label: t('navOverview'),
      icon: <LayoutDashboard className="w-5 h-5 shrink-0 text-emerald-600 dark:text-emerald-400" />,
    },
    {
      id: 'inspect',
      label: t('navInspect'),
      icon: <FilePlus2 className="w-5 h-5 shrink-0 text-teal-600 dark:text-teal-400" />,
    },
    {
      id: 'history',
      label: t('navHistory'),
      icon: <History className="w-5 h-5 shrink-0 text-cyan-600 dark:text-cyan-400" />,
      badge: isHydrating ? '…' : analyses.length,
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
      primaryCta={{ label: t('runScreeningBtn'), onClick: () => navigateTo('inspect') }}
      activeVersionId={activeVersionId}
      accessSummary={roleSpec.accessSummary}
    >
      {selectedAnalysis ? (
        <InspectionReportView
          analysis={selectedAnalysis}
          role="manufacturer"
          onBack={() => onSelectAnalysis(null)}
          onAnalysisUpdated={onAnalysisUpdated}
        />
      ) : activeView === 'overview' ? (
        <div className="max-w-7xl mx-auto space-y-8">
          {/* MSME Hero Banner */}
          <section className="rounded-2xl bg-gradient-to-r from-emerald-900 via-teal-900 to-slate-900 text-white p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 border border-emerald-700/40 shadow-sm">
            <div className="space-y-2 max-w-2xl">
              <div className="text-xs font-semibold uppercase tracking-wider text-emerald-200">
                {identity.portalName} · {identity.departmentOrCompany}
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-balance">
                Pre-Market Packaging Quality Studio
              </h1>
              <p className="text-sm text-emerald-100 leading-relaxed">
                Verify cylinder artwork proofs, SI net weight syntax, Unit Sale Price, and QR payload alignment
                privately before sending packaging batches to print.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => navigateTo('inspect')}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-emerald-950 bg-white hover:bg-emerald-50 rounded-xl shadow-xs transition-colors whitespace-nowrap"
              >
                <FilePlus2 className="w-4 h-4" />
                <span>Run Artwork Self-Audit</span>
              </button>
              <button
                type="button"
                onClick={() => navigateTo('history')}
                className="inline-flex items-center gap-2 px-4 py-3 text-sm font-semibold text-white bg-white/10 hover:bg-white/20 border border-white/20 rounded-xl transition-colors whitespace-nowrap"
              >
                <History className="w-4 h-4" />
                <span>My Certificates</span>
              </button>
            </div>
          </section>

          {/* MSME KPIs */}
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                My Pre-Market Audits
              </div>
              <div className="mt-2 text-3xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                {isHydrating ? '…' : stats.total}
              </div>
              <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Scoped to your MSME unit
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Print-Ready Passed
              </div>
              <div className="mt-2 text-3xl font-bold font-mono tabular-nums text-teal-700 dark:text-teal-400">
                {isHydrating ? '…' : stats.passed}
              </div>
              <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Ready for print fabrication
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Needs Artwork Revision
              </div>
              <div className="mt-2 text-3xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
                {isHydrating ? '…' : stats.needsFix}
              </div>
              <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Fix before retail dispatch
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Self-Audit Pass Rate
              </div>
              <div className="mt-2 text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                {isHydrating ? '…' : `${stats.rate}%`}
              </div>
              <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Under {activeVersionId}
              </div>
            </div>
          </section>

          {/* MSME Two-Column Workspace */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Recent MSME Audits */}
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <PackageCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    My Recent Packaging Proofs
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => navigateTo('history')}
                  className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline flex items-center gap-1"
                >
                  <span>All My Audits</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {analyses.length === 0 ? (
                <div className="p-6 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3 text-xs text-slate-600 dark:text-slate-300">
                  <p>No pre-market audits submitted yet for {identity.departmentOrCompany}.</p>
                  <button
                    type="button"
                    onClick={() => navigateTo('inspect')}
                    className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
                  >
                    Upload First Label Proof
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-800">
                  {analyses.slice(0, 5).map((item) => (
                    <div
                      key={item.analysisId}
                      className="py-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                          {item.productContext.productNameHint || 'Artwork Proof'}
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
                          className="px-3 py-1.5 text-xs font-semibold text-emerald-900 dark:text-emerald-200 bg-emerald-100 dark:bg-emerald-950/60 hover:bg-emerald-200 dark:hover:bg-emerald-900/70 rounded-lg transition-colors whitespace-nowrap"
                        >
                          Open Report
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Pre-Print Artwork Checklist */}
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-teal-600 dark:text-teal-400" />
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Pre-Print Cylinder Proof Checklist
                  </h2>
                </div>
                <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                  {Object.values(checkedItems).filter(Boolean).length}/{PRE_PRINT_CHECKLIST.length}
                </span>
              </div>

              <div className="space-y-2">
                {PRE_PRINT_CHECKLIST.map((item) => {
                  const checked = Boolean(checkedItems[item.id]);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => toggleChecklist(item.id)}
                      className={`w-full p-3 rounded-xl border text-left text-xs flex items-start gap-2.5 transition-colors ${
                        checked
                          ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/60 text-emerald-950 dark:text-emerald-100'
                          : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {checked ? (
                        <CheckSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                      ) : (
                        <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                      )}
                      <span className="leading-snug">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>

          <FeatureShowcase
            role="manufacturer"
            onSelectFeature={(action) => {
              if (action === 'upload_ocr' || action === 'live_webcam') navigateTo('inspect');
              else if (action === 'reports_history') navigateTo('history');
            }}
          />
        </div>
      ) : activeView === 'inspect' ? (
        <NewInspectionView
          role="manufacturer"
          activeVersionId={activeVersionId}
          onAnalysisCompleted={(record) => {
            onAnalysisCompleted(record);
            setActiveView('inspect');
          }}
          onNavigateTab={(tab) => {
            if (tab === 'history') {
              navigateTo(tab);
            }
          }}
        />
      ) : (
        <HistoryView
          role="manufacturer"
          analyses={analyses}
          isLoading={isLoadingHistory}
          onSelectAnalysis={(a) => onSelectAnalysis(a)}
          onDeleteAnalysis={onDeleteAnalysis}
          onStartNew={() => navigateTo('inspect')}
        />
      )}
    </RoleDashboardShell>
  );
}
