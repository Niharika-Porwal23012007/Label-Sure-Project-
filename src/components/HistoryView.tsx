import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ExternalLink,
  FileImage,
  FilePlus2,
  HeartPulse,
  MessageSquareWarning,
  Search,
  Trash2,
} from 'lucide-react';
import { getEnrichedAnalysisInsights } from '../shared/productIntelligence';
import { canRolePerform, getRoleSpec } from '../shared/rolePermissions';
import { CATEGORY_LABELS } from '../shared/rules';
import type {
  AnalysisRecord,
  ConsumerComplaint,
  OverallReportStatus,
  UserRole,
} from '../shared/types';
import { StatusBadge } from './StatusBadge';

interface HistoryViewProps {
  role: UserRole;
  analyses: AnalysisRecord[];
  complaints?: ConsumerComplaint[];
  isLoading: boolean;
  onSelectAnalysis: (analysis: AnalysisRecord) => void;
  onDeleteAnalysis: (analysisId: string) => void;
  onStartNew: () => void;
  onOpenComplaints?: () => void;
}

function countMatchingComplaints(
  item: AnalysisRecord,
  complaints: ConsumerComplaint[]
): number {
  const hint = (item.productContext.productNameHint || '').toLowerCase();
  return complaints.filter(
    (c) =>
      c.linkedAnalysisId === item.analysisId ||
      (hint.length >= 4 && c.productName.toLowerCase().includes(hint.split(' ')[0]))
  ).length;
}

export function HistoryView({
  role,
  analyses,
  complaints = [],
  isLoading,
  onSelectAnalysis,
  onDeleteAnalysis,
  onStartNew,
  onOpenComplaints,
}: HistoryViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | OverallReportStatus>('ALL');
  const roleSpec = getRoleSpec(role);
  const canRunInspection = canRolePerform(role, 'run_inspection');
  const canDeleteAnalysis = canRolePerform(role, 'delete_analysis');
  const canFileComplaint = canRolePerform(role, 'file_complaint');

  const filtered = useMemo(() => {
    return analyses.filter((a) => {
      if (statusFilter !== 'ALL' && a.overallStatus !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const name = (a.productContext.productNameHint || '').toLowerCase();
        const id = a.analysisId.toLowerCase();
        const cat = CATEGORY_LABELS[a.productContext.category].toLowerCase();
        if (!name.includes(q) && !id.includes(q) && !cat.includes(q)) return false;
      }
      return true;
    });
  }, [analyses, search, statusFilter]);

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-indigo-900 via-blue-900 to-slate-900 text-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-indigo-700/40 shadow-sm">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            {roleSpec.historyPageCopy.title}
          </h1>
          <p className="mt-1 text-sm text-blue-100">
            {roleSpec.historyPageCopy.subtitle}
          </p>
        </div>
        {canRunInspection ? (
          <button
            type="button"
            onClick={onStartNew}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-indigo-950 bg-white hover:bg-blue-50 rounded-xl transition-colors whitespace-nowrap shrink-0 shadow-xs"
          >
            <FilePlus2 className="w-4 h-4" />
            <span>{roleSpec.historyPageCopy.newButtonLabel}</span>
          </button>
        ) : role === 'public' && canFileComplaint && onOpenComplaints ? (
          <button
            type="button"
            onClick={onOpenComplaints}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-violet-950 bg-white hover:bg-violet-50 rounded-xl transition-colors whitespace-nowrap shrink-0 shadow-xs"
          >
            <MessageSquareWarning className="w-4 h-4" />
            <span>Govt Portal Complaint</span>
          </button>
        ) : null}
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 shadow-xs">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-indigo-500 dark:text-indigo-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search product, ID, or category..."
            aria-label="Search inspections"
            className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600/25 focus:border-blue-600"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-indigo-50/80 dark:bg-slate-800 border border-indigo-100 dark:border-slate-700 rounded-xl">
          {(['ALL', 'FAIL', 'UNVERIFIED', 'WARNING', 'PASS'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`px-3.5 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === tab
                  ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-xs font-semibold'
                  : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab === 'ALL' ? 'All' : tab}
            </button>
          ))}
        </div>
      </div>

      {/* Table / Empty / Loading States */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
        {isLoading ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-12 bg-slate-100 dark:bg-slate-800 rounded-lg" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-14 text-center space-y-4">
            <p className="text-base font-semibold text-slate-800 dark:text-slate-200">
              {analyses.length === 0
                ? role === 'manufacturer'
                  ? 'No MSME pre-market audits recorded yet.'
                  : 'No compliance reports recorded yet.'
                : 'No matching compliance reports found.'}
            </p>
            {analyses.length === 0 && canRunInspection && (
              <button
                type="button"
                onClick={onStartNew}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-blue-700 to-indigo-700 hover:from-blue-600 hover:to-indigo-600 rounded-xl"
              >
                <FilePlus2 className="w-4 h-4" />
                <span>{roleSpec.historyPageCopy.newButtonLabel}</span>
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Mobile Card Stack */}
            <div className="md:hidden divide-y divide-slate-200 dark:divide-slate-800">
              {filtered.map((item) => {
                const thumbUrl = item.images[0]?.dataUrl;
                const insights = getEnrichedAnalysisInsights(item);
                const complaintCount = countMatchingComplaints(item, complaints);
                const isFail = item.overallStatus === 'FAIL';
                return (
                  <div
                    key={item.analysisId}
                    className={`p-5 space-y-3 ${
                      isFail ? 'bg-rose-50/55 dark:bg-rose-950/20 border-l-4 border-red-600' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-12 h-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 overflow-hidden shrink-0 flex items-center justify-center">
                          {thumbUrl ? (
                            <img
                              src={thumbUrl}
                              alt={item.productContext.productNameHint || item.analysisId}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <FileImage className="w-4 h-4 text-slate-400" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-base font-extrabold text-slate-900 dark:text-white truncate">
                            {item.productContext.productNameHint || 'Unnamed Package'}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            {CATEGORY_LABELS[item.productContext.category]} · {item.images.length} side
                            {item.images.length === 1 ? '' : 's'}
                          </div>
                        </div>
                      </div>
                      <StatusBadge status={item.overallStatus} compact />
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-bold px-2 py-0.5 rounded bg-teal-100 dark:bg-teal-950 text-teal-900 dark:text-teal-200 inline-flex items-center gap-1">
                        <HeartPulse className="w-3.5 h-3.5" />
                        {insights.nutritionProfile.available
                          ? `${insights.nutritionProfile.healthScore}/100 · Grade ${insights.nutritionProfile.nutriGrade}`
                          : 'Non-Food'}
                      </span>
                      <span
                        className={`font-mono font-bold px-2 py-0.5 rounded ${
                          insights.companyStandardMatch.overallMatchStatus === 'PARTIAL_MISMATCH'
                            ? 'bg-rose-100 dark:bg-rose-950 text-rose-900 dark:text-rose-200'
                            : 'bg-indigo-100 dark:bg-indigo-950 text-indigo-900 dark:text-indigo-200'
                        }`}
                      >
                        Std:{' '}
                        {insights.companyStandardMatch.overallMatchStatus === 'PARTIAL_MISMATCH'
                          ? 'MISMATCH'
                          : insights.companyStandardMatch.overallMatchStatus}
                      </span>
                      <span className="font-mono font-bold px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950 text-amber-900 dark:text-amber-200">
                        {complaintCount} Complaint{complaintCount === 1 ? '' : 's'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {item.analysisId} · {new Date(item.createdAt).toLocaleDateString()}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectAnalysis(item)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold text-indigo-800 dark:text-indigo-200 bg-indigo-50 dark:bg-indigo-950/70 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 rounded-lg"
                        >
                          <ExternalLink className="w-4 h-4" />
                          <span>Open</span>
                        </button>
                        {canDeleteAnalysis && (
                          <button
                            type="button"
                            onClick={() => onDeleteAnalysis(item.analysisId)}
                            aria-label={`Delete inspection ${item.analysisId}`}
                            className="p-2 text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded-md"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full min-w-[780px] text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-indigo-50/60 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300">
                    <th className="py-3.5 px-4 font-semibold">Package</th>
                    <th className="py-3.5 px-3 font-semibold whitespace-nowrap">Status</th>
                    <th className="py-3.5 px-3 font-semibold whitespace-nowrap">Health Score</th>
                    <th className="py-3.5 px-3 font-semibold whitespace-nowrap">Company Standard</th>
                    <th className="py-3.5 px-3 font-semibold text-center whitespace-nowrap">Complaints</th>
                    <th className="py-3.5 px-4 font-semibold text-right whitespace-nowrap min-w-[140px]">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {filtered.map((item) => {
                    const thumbUrl = item.images[0]?.dataUrl;
                    const insights = getEnrichedAnalysisInsights(item);
                    const complaintCount = countMatchingComplaints(item, complaints);
                    const isFail = item.overallStatus === 'FAIL';
                    return (
                      <tr
                        key={item.analysisId}
                        className={`transition-colors ${
                          isFail
                            ? 'bg-rose-50/50 dark:bg-rose-950/20 hover:bg-rose-100/40'
                            : 'hover:bg-indigo-50/40 dark:hover:bg-slate-800/50'
                        }`}
                      >
                        <td className="py-4 px-4">
                          <div className="flex items-center gap-3.5">
                            <div className="w-12 h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 overflow-hidden shrink-0 flex items-center justify-center">
                              {thumbUrl ? (
                                <img
                                  src={thumbUrl}
                                  alt={item.productContext.productNameHint || item.analysisId}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <FileImage className="w-4 h-4 text-slate-400" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="font-extrabold text-base text-slate-900 dark:text-white flex items-center gap-1.5">
                                {isFail && (
                                  <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
                                )}
                                <span>{item.productContext.productNameHint || 'Unnamed Package'}</span>
                              </div>
                              <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                                {item.analysisId} · {CATEGORY_LABELS[item.productContext.category]}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-4 px-3 whitespace-nowrap">
                          <StatusBadge status={item.overallStatus} compact />
                        </td>
                        <td className="py-4 px-3 whitespace-nowrap font-mono font-bold">
                          {insights.nutritionProfile.available ? (
                            <span className="text-teal-700 dark:text-teal-300">
                              {insights.nutritionProfile.healthScore}/100 · Grade{' '}
                              {insights.nutritionProfile.nutriGrade}
                            </span>
                          ) : (
                            <span className="text-slate-500 dark:text-slate-400">Non-Food</span>
                          )}
                        </td>
                        <td className="py-4 px-3 whitespace-nowrap font-mono text-xs font-extrabold">
                          {insights.companyStandardMatch.overallMatchStatus === 'MATCH' ? (
                            <span className="text-emerald-700 dark:text-emerald-400">
                              MATCH ({insights.companyStandardMatch.confidencePct}%)
                            </span>
                          ) : insights.companyStandardMatch.overallMatchStatus === 'PARTIAL_MISMATCH' ? (
                            <span className="text-red-700 dark:text-red-400">MISMATCH</span>
                          ) : (
                            <span className="text-slate-500">UNVERIFIED</span>
                          )}
                        </td>
                        <td className="py-4 px-3 text-center font-mono font-bold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                          {complaintCount}
                        </td>
                        <td className="py-4 px-4 text-right whitespace-nowrap min-w-[140px]">
                          <div className="inline-flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => onSelectAnalysis(item)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold text-indigo-800 dark:text-indigo-200 bg-indigo-50 dark:bg-indigo-950/70 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 rounded-lg whitespace-nowrap shrink-0"
                            >
                              <ExternalLink className="w-4 h-4 shrink-0" />
                              <span>Open</span>
                            </button>
                            {canDeleteAnalysis && (
                              <button
                                type="button"
                                onClick={() => onDeleteAnalysis(item.analysisId)}
                                aria-label={`Delete inspection ${item.analysisId}`}
                                className="p-2 text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded-md shrink-0"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
