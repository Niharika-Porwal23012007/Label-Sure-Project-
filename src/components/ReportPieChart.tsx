import { useMemo } from 'react';
import { PieChart as PieChartIcon, RotateCcw } from 'lucide-react';
import { computePieChartSegments, type PieSegment } from '../shared/productIntelligence';
import type { ComplianceStatus, RuleEvaluationResult } from '../shared/types';
import { useLanguage } from '../utils/languageContext';

export type ReportFilterStatus = 'ALL' | ComplianceStatus;

interface ReportPieChartProps {
  ruleResults: RuleEvaluationResult[];
  activeFilter: ReportFilterStatus;
  onSelectFilter: (status: ReportFilterStatus) => void;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArcSlice(
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  startAngle: number,
  endAngle: number
): string {
  const sweep = endAngle - startAngle;
  if (sweep >= 359.99) {
    // Full circle donut path using two 180-degree arcs
    const p1 = polarToCartesian(cx, cy, outerR, 0);
    const p2 = polarToCartesian(cx, cy, outerR, 180);
    const i1 = polarToCartesian(cx, cy, innerR, 0);
    const i2 = polarToCartesian(cx, cy, innerR, 180);
    return [
      `M ${p1.x} ${p1.y}`,
      `A ${outerR} ${outerR} 0 1 1 ${p2.x} ${p2.y}`,
      `A ${outerR} ${outerR} 0 1 1 ${p1.x} ${p1.y}`,
      `L ${i1.x} ${i1.y}`,
      `A ${innerR} ${innerR} 0 1 0 ${i2.x} ${i2.y}`,
      `A ${innerR} ${innerR} 0 1 0 ${i1.x} ${i1.y}`,
      'Z',
    ].join(' ');
  }

  const startOuter = polarToCartesian(cx, cy, outerR, startAngle);
  const endOuter = polarToCartesian(cx, cy, outerR, endAngle);
  const startInner = polarToCartesian(cx, cy, innerR, endAngle);
  const endInner = polarToCartesian(cx, cy, innerR, startAngle);
  const largeArc = sweep > 180 ? 1 : 0;

  return [
    `M ${startOuter.x} ${startOuter.y}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 1 ${endOuter.x} ${endOuter.y}`,
    `L ${startInner.x} ${startInner.y}`,
    `A ${innerR} ${innerR} 0 ${largeArc} 0 ${endInner.x} ${endInner.y}`,
    'Z',
  ].join(' ');
}

const STATUS_CARD_TONES: Record<ComplianceStatus, string> = {
  PASS: 'border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/70 dark:bg-emerald-950/35 text-emerald-900 dark:text-emerald-200',
  FAIL: 'border-rose-200 dark:border-rose-900/70 bg-rose-50/80 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200',
  WARNING: 'border-amber-200 dark:border-amber-900/70 bg-amber-50/80 dark:bg-amber-950/35 text-amber-900 dark:text-amber-200',
  UNVERIFIED: 'border-indigo-200 dark:border-indigo-900/70 bg-indigo-50/70 dark:bg-indigo-950/35 text-indigo-900 dark:text-indigo-200',
};

export function ReportPieChart({
  ruleResults,
  activeFilter,
  onSelectFilter,
}: ReportPieChartProps) {
  const { t } = useLanguage();
  const segments = useMemo(() => computePieChartSegments(ruleResults), [ruleResults]);
  const nonZeroSegments = segments.filter((s) => s.count > 0);
  const total = ruleResults.length;

  function handleSliceClick(seg: PieSegment) {
    if (seg.count === 0) return;
    onSelectFilter(activeFilter === seg.status ? 'ALL' : seg.status);
  }

  const activeSegment = segments.find((s) => s.status === activeFilter) ?? null;

  return (
    <section
      aria-labelledby="report-pie-heading"
      data-testid="report-pie-chart"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-blue-700 text-white inline-flex items-center justify-center shadow-xs shrink-0">
            <PieChartIcon className="w-5 h-5" aria-hidden="true" />
          </span>
          <div>
            <h2 id="report-pie-heading" dir="auto" className="text-lg font-bold text-slate-900 dark:text-white">
              {t('pieChartHeading')}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Click any slice or category below to open its exact rules in the findings table
            </p>
          </div>
        </div>

        {activeFilter !== 'ALL' && (
          <button
            type="button"
            onClick={() => onSelectFilter('ALL')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-800 dark:text-indigo-200 bg-indigo-50 dark:bg-indigo-950/70 border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100 rounded-lg transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Show All ({total})</span>
          </button>
        )}
      </div>

      {total === 0 ? (
        <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
          No rule results available to chart.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          {/* Interactive SVG Donut/Pie */}
          <div className="md:col-span-5 flex items-center justify-center">
            <div className="relative w-56 h-56">
              <svg
                viewBox="0 0 220 220"
                className="w-full h-full overflow-visible"
                role="img"
                aria-label="Rule compliance distribution pie chart"
              >
                {nonZeroSegments.map((seg) => {
                  const isSelected = activeFilter === seg.status;
                  const isDimmed = activeFilter !== 'ALL' && !isSelected;
                  const outerR = isSelected ? 96 : 90;
                  const innerR = 48;
                  const d = describeArcSlice(110, 110, outerR, innerR, seg.startAngle, seg.endAngle);
                  return (
                    <path
                      key={seg.status}
                      d={d}
                      fill={seg.colorHex}
                      stroke="#ffffff"
                      strokeWidth={2.5}
                      opacity={isDimmed ? 0.38 : 1}
                      role="button"
                      tabIndex={0}
                      aria-label={`Filter findings by ${seg.label}: ${seg.count} rules (${seg.percentage}%)`}
                      onClick={() => handleSliceClick(seg)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleSliceClick(seg);
                        }
                      }}
                      className="cursor-pointer transition-all duration-150 focus:outline-none hover:brightness-110"
                    />
                  );
                })}
              </svg>

              {/* Center Metric */}
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center px-4">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {activeSegment ? activeSegment.label : 'Total Rules'}
                </span>
                <span className="text-3xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
                  {activeSegment ? activeSegment.count : total}
                </span>
                <span className="text-xs font-mono text-slate-600 dark:text-slate-300">
                  {activeSegment ? `${activeSegment.percentage}%` : 'Click slice'}
                </span>
              </div>
            </div>
          </div>

          {/* Clickable Interactive Legend Cards */}
          <div className="md:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {segments.map((seg) => {
              const isSelected = activeFilter === seg.status;
              return (
                <button
                  key={seg.status}
                  type="button"
                  disabled={seg.count === 0}
                  onClick={() => handleSliceClick(seg)}
                  aria-pressed={isSelected}
                  data-testid={`pie-legend-${seg.status}`}
                  className={`p-4 rounded-xl border text-left transition-all flex items-center justify-between gap-3 disabled:opacity-45 disabled:cursor-not-allowed ${
                    isSelected
                      ? 'ring-2 ring-blue-600 dark:ring-blue-400 shadow-sm ' + STATUS_CARD_TONES[seg.status]
                      : STATUS_CARD_TONES[seg.status] + ' hover:shadow-xs'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-4 h-4 rounded-full shrink-0 border border-white/60 shadow-2xs"
                      style={{ backgroundColor: seg.colorHex }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-bold truncate">{seg.label}</div>
                      <div className="text-xs opacity-80">
                        {seg.count === 0 ? 'No findings' : 'Click to inspect details'}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xl font-extrabold font-mono tabular-nums">
                      {seg.count}
                    </div>
                    <div className="text-xs font-mono tabular-nums opacity-85">
                      {seg.percentage}%
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
