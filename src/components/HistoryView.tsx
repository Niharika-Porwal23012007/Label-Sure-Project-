import { useMemo, useState } from 'react';
import { ExternalLink, FileImage, FilePlus2, Search, Trash2 } from 'lucide-react';
import { CATEGORY_LABELS } from '../shared/rules';
import type { AnalysisRecord, OverallReportStatus } from '../shared/types';
import { StatusBadge } from './StatusBadge';

interface HistoryViewProps {
  analyses: AnalysisRecord[];
  isLoading: boolean;
  onSelectAnalysis: (analysis: AnalysisRecord) => void;
  onDeleteAnalysis: (analysisId: string) => void;
  onStartNew: () => void;
}

export function HistoryView({
  analyses,
  isLoading,
  onSelectAnalysis,
  onDeleteAnalysis,
  onStartNew,
}: HistoryViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | OverallReportStatus>('ALL');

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
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
          Inspection History
        </h1>
        <button
          type="button"
          onClick={onStartNew}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <FilePlus2 className="w-4 h-4" />
          <span>New Inspection</span>
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search product, ID, or category..."
            aria-label="Search inspections"
            className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {(['ALL', 'FAIL', 'UNVERIFIED', 'WARNING', 'PASS'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`px-3.5 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === tab
                  ? 'bg-white text-slate-900 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab === 'ALL' ? 'All' : tab}
            </button>
          ))}
        </div>
      </div>

      {/* Table / Empty / Loading States */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {isLoading ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-12 bg-slate-100 rounded-lg animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-14 text-center space-y-4">
            <p className="text-base font-semibold text-slate-800">
              {analyses.length === 0
                ? 'No inspections recorded yet.'
                : 'No matching inspections found.'}
            </p>
            {analyses.length === 0 && (
              <button
                type="button"
                onClick={onStartNew}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg"
              >
                <FilePlus2 className="w-4 h-4" />
                <span>Start First Inspection</span>
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Mobile Card Stack */}
            <div className="md:hidden divide-y divide-slate-200">
              {filtered.map((item) => {
                const thumbUrl = item.images[0]?.dataUrl;
                return (
                  <div key={item.analysisId} className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-12 h-10 rounded-md border border-slate-200 bg-slate-100 overflow-hidden shrink-0 flex items-center justify-center">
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
                          <div className="text-base font-semibold text-slate-900 truncate">
                            {item.productContext.productNameHint || 'Unnamed Package'}
                          </div>
                          <div className="text-sm text-slate-500">
                            {CATEGORY_LABELS[item.productContext.category]} · {item.images.length} side
                            {item.images.length === 1 ? '' : 's'}
                          </div>
                        </div>
                      </div>
                      <StatusBadge status={item.overallStatus} compact />
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-mono text-slate-500">
                      <span>{item.analysisId}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {item.summaryCounts.pass}P / {item.summaryCounts.fail}F /{' '}
                        {item.summaryCounts.warning}W / {item.summaryCounts.unverified}U
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-sm font-mono tabular-nums text-slate-500">
                        {new Date(item.createdAt).toLocaleDateString()}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectAnalysis(item)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-md"
                        >
                          <ExternalLink className="w-4 h-4" />
                          <span>Open</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteAnalysis(item.analysisId)}
                          aria-label={`Delete inspection ${item.analysisId}`}
                          className="p-2 text-slate-400 hover:text-red-600 rounded-md"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <th className="py-3.5 px-5 font-semibold">ID</th>
                    <th className="py-3.5 px-5 font-semibold">Package</th>
                    <th className="py-3.5 px-5 font-semibold">Status</th>
                    <th className="py-3.5 px-5 font-semibold text-right">Summary (P/F/W/U)</th>
                    <th className="py-3.5 px-5 font-semibold">Date</th>
                    <th className="py-3.5 px-5 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filtered.map((item) => {
                    const thumbUrl = item.images[0]?.dataUrl;
                    return (
                      <tr key={item.analysisId} className="hover:bg-slate-50/70">
                        <td className="py-4 px-5 font-mono text-slate-700 whitespace-nowrap">
                          {item.analysisId}
                        </td>
                        <td className="py-4 px-5">
                          <div className="flex items-center gap-3.5">
                            <div className="w-12 h-9 rounded-md border border-slate-200 bg-slate-100 overflow-hidden shrink-0 flex items-center justify-center">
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
                              <div className="font-semibold text-base text-slate-900">
                                {item.productContext.productNameHint || 'Unnamed Package'}
                              </div>
                              <div className="text-sm text-slate-500">
                                {CATEGORY_LABELS[item.productContext.category]} · {item.images.length}{' '}
                                side{item.images.length === 1 ? '' : 's'}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-4 px-5">
                          <StatusBadge status={item.overallStatus} compact />
                        </td>
                        <td className="py-4 px-5 font-mono tabular-nums text-right text-slate-700 whitespace-nowrap">
                          {item.summaryCounts.pass} / {item.summaryCounts.fail} /{' '}
                          {item.summaryCounts.warning} / {item.summaryCounts.unverified}
                        </td>
                        <td className="py-4 px-5 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                          {new Date(item.createdAt).toLocaleString()}
                        </td>
                        <td className="py-4 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onSelectAnalysis(item)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-md"
                            >
                              <ExternalLink className="w-4 h-4" />
                              <span>Open</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteAnalysis(item.analysisId)}
                              aria-label={`Delete inspection ${item.analysisId}`}
                              className="p-2 text-slate-400 hover:text-red-600 rounded-md"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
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
