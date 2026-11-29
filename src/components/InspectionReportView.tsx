import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  Download,
  FileJson,
  MessageSquareWarning,
  QrCode,
  UserCheck,
} from 'lucide-react';
import { CATEGORY_LABELS } from '../shared/rules';
import type {
  AnalysisRecord,
  ComplianceStatus,
  RuleEvaluationResult,
  UserRole,
} from '../shared/types';
import { fetchApiJson } from '../utils/api';
import { downloadCompliancePdf, downloadJsonReport } from '../utils/pdfReport';
import { EvidenceImageViewer } from './EvidenceImageViewer';
import { StatusBadge } from './StatusBadge';

interface InspectionReportViewProps {
  analysis: AnalysisRecord;
  role: UserRole;
  onBack: () => void;
  onAnalysisUpdated: (updated: AnalysisRecord) => void;
  onFileComplaint?: (analysis: AnalysisRecord) => void;
}

type FilterTab = 'ALL' | ComplianceStatus;

export function InspectionReportView({
  analysis,
  role,
  onBack,
  onAnalysisUpdated,
  onFileComplaint,
}: InspectionReportViewProps) {
  const [filter, setFilter] = useState<FilterTab>('ALL');
  const [selectedResultId, setSelectedResultId] = useState<string | null>(
    analysis.ruleResults[0]?.resultId ?? null
  );
  const [reviewTarget, setReviewTarget] = useState<RuleEvaluationResult | null>(null);
  const [reviewDecision, setReviewDecision] = useState<ComplianceStatus>('PASS');
  const [reviewNote, setReviewNote] = useState('');
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [isSavingReview, setIsSavingReview] = useState(false);

  const filteredResults = useMemo(() => {
    if (filter === 'ALL') return analysis.ruleResults;
    return analysis.ruleResults.filter((r) => {
      const effective = r.humanReview ? r.humanReview.decision : r.status;
      return effective === filter;
    });
  }, [analysis.ruleResults, filter]);

  const activeResult =
    analysis.ruleResults.find((r) => r.resultId === selectedResultId) ??
    filteredResults[0] ??
    null;

  function openReviewModal(result: RuleEvaluationResult) {
    setReviewTarget(result);
    setReviewDecision(result.humanReview?.decision ?? 'PASS');
    setReviewNote(result.humanReview?.note ?? '');
    setReviewError(null);
  }

  async function submitHumanReview(e: React.FormEvent) {
    e.preventDefault();
    if (!reviewTarget) return;
    if (!reviewNote.trim()) {
      setReviewError('Please enter a verification note.');
      return;
    }

    setIsSavingReview(true);
    setReviewError(null);
    try {
      const { res, data } = await fetchApiJson<{ analysis?: AnalysisRecord; error?: string }>(
        `/api/analyses/${analysis.analysisId}/review`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            resultId: reviewTarget.resultId,
            decision: reviewDecision,
            note: reviewNote.trim(),
            actor: role === 'manufacturer' ? 'MSME Self-Check Reviewer' : 'Legal Metrology Inspector',
          }),
        }
      );
      if (!res.ok || !data.analysis) {
        throw new Error(data.error || 'Failed to save human review.');
      }
      onAnalysisUpdated(data.analysis);
      setReviewTarget(null);
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'Unable to save review.');
    } finally {
      setIsSavingReview(false);
    }
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Top Action Bar + Full-Width Title */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {onFileComplaint && analysis.overallStatus !== 'PASS' && (
              <button
                type="button"
                onClick={() => onFileComplaint(analysis)}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-red-800 bg-red-50 border border-red-200 hover:bg-red-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <MessageSquareWarning className="w-4 h-4" />
                <span>File Complaint</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => downloadJsonReport(analysis)}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <FileJson className="w-4 h-4" />
              <span>Export JSON</span>
            </button>
            <button
              type="button"
              onClick={() => downloadCompliancePdf(analysis)}
              className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" />
              <span>Export PDF Report</span>
            </button>
          </div>
        </div>

        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            {analysis.productContext.productNameHint || 'Package Compliance Report'}
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-slate-500">
            <span className="font-mono text-slate-700">{analysis.analysisId}</span>
            <span aria-hidden="true">·</span>
            <span>{CATEGORY_LABELS[analysis.productContext.category]}</span>
            <span aria-hidden="true">·</span>
            <span>{analysis.productContext.origin === 'imported' ? 'Imported' : 'Domestic'}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{analysis.ruleSetVersionId}</span>
            {analysis.productContext.location && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  {analysis.productContext.location.city}, {analysis.productContext.location.state}
                </span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {new Date(analysis.createdAt).toLocaleString()}
            </span>
          </div>
        </div>
      </div>

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <span className="text-sm font-medium text-slate-600">Status</span>
          <div className="mt-2.5">
            <StatusBadge status={analysis.overallStatus} />
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <span className="text-sm font-medium text-slate-600">Passed</span>
          <div className="mt-1.5 text-3xl font-bold font-mono tabular-nums text-emerald-700">
            {analysis.summaryCounts.pass}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <span className="text-sm font-medium text-slate-600">Failed</span>
          <div className="mt-1.5 text-3xl font-bold font-mono tabular-nums text-red-700">
            {analysis.summaryCounts.fail}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <span className="text-sm font-medium text-slate-600">Warnings</span>
          <div className="mt-1.5 text-3xl font-bold font-mono tabular-nums text-amber-700">
            {analysis.summaryCounts.warning}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 col-span-2 sm:col-span-1">
          <span className="text-sm font-medium text-slate-600">Needs Review</span>
          <div className="mt-1.5 text-3xl font-bold font-mono tabular-nums text-indigo-700">
            {analysis.summaryCounts.unverified}
          </div>
        </div>
      </div>

      {/* Main Split Workbench: Left Rules + QR + Fields | Right Sticky Evidence Image */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-6">
          {/* Rule-Wise Compliance Findings */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-slate-900">
                Rule Findings ({filteredResults.length})
              </h2>
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
                {(['ALL', 'FAIL', 'UNVERIFIED', 'WARNING', 'PASS'] as FilterTab[]).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setFilter(tab)}
                    className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      filter === tab
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab === 'ALL' ? 'All' : tab}
                  </button>
                ))}
              </div>
            </div>

            {filteredResults.length === 0 ? (
              <div className="p-10 text-center text-base text-slate-500">
                No findings match the selected filter.
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {filteredResults.map((res) => {
                  const isSelected = activeResult?.resultId === res.resultId;
                  const effectiveStatus = res.humanReview ? res.humanReview.decision : res.status;

                  return (
                    <div
                      key={res.resultId}
                      className={`transition-colors ${isSelected ? 'bg-slate-50/90' : 'bg-white hover:bg-slate-50/50'}`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedResultId(isSelected ? null : res.resultId)
                        }
                        aria-expanded={isSelected}
                        className="w-full px-5 py-4 text-left flex items-start justify-between gap-4"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <span className="font-mono text-sm font-semibold text-slate-700">
                              {res.ruleId}
                            </span>
                            <span className="text-base font-semibold text-slate-900">
                              {res.title}
                            </span>
                          </div>
                          <p className="mt-1.5 text-sm text-slate-600 truncate">
                            Detected: <span className="font-medium text-slate-900">{res.detected}</span>
                          </p>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <span className="text-sm font-mono tabular-nums text-slate-600">
                            {res.confidence !== null ? `${Math.round(res.confidence * 100)}%` : '—'}
                          </span>
                          <StatusBadge status={effectiveStatus} compact />
                          {isSelected ? (
                            <ChevronDown className="w-5 h-5 text-slate-400" />
                          ) : (
                            <ChevronRight className="w-5 h-5 text-slate-400" />
                          )}
                        </div>
                      </button>

                      {/* Expanded Explainability Trace */}
                      {isSelected && (
                        <div className="px-5 pb-5 pt-2 space-y-3 text-sm border-t border-slate-100">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-white border border-slate-200 rounded-lg p-4">
                            <div>
                              <span className="block text-xs font-semibold text-slate-500">
                                Legal Citation
                              </span>
                              <span className="mt-1 block text-slate-900 font-medium">
                                {res.legalReference}
                              </span>
                            </div>
                            <div>
                              <span className="block text-xs font-semibold text-slate-500">
                                Evidence Source
                              </span>
                              <span className="mt-1 block text-slate-900 font-mono text-sm">
                                {res.evidenceSide
                                  ? `${res.evidenceSide.toUpperCase()} (${res.evidenceImageId})`
                                  : 'Not present on submitted images'}
                              </span>
                            </div>
                            <div className="sm:col-span-2">
                              <span className="block text-xs font-semibold text-slate-500">
                                Expected Requirement
                              </span>
                              <span className="mt-1 block text-slate-800">{res.expected}</span>
                            </div>
                            <div className="sm:col-span-2">
                              <span className="block text-xs font-semibold text-slate-500">
                                Evaluation Rationale
                              </span>
                              <span className="mt-1 block text-slate-900">{res.rationale}</span>
                            </div>
                            {res.correctiveSuggestion && effectiveStatus !== 'PASS' && (
                              <div className="sm:col-span-2 pt-3 border-t border-slate-100">
                                <span className="block text-xs font-semibold text-red-700">
                                  Corrective Action
                                </span>
                                <span className="mt-1 block text-red-900">
                                  {res.correctiveSuggestion}
                                </span>
                              </div>
                            )}
                            {res.humanReview && (
                              <div className="sm:col-span-2 pt-3 border-t border-slate-100 text-emerald-900">
                                <span className="font-semibold">
                                  Human Review ({res.humanReview.reviewedBy}):
                                </span>{' '}
                                {res.humanReview.decision} on{' '}
                                {new Date(res.humanReview.reviewedAt).toLocaleString()} — “
                                {res.humanReview.note}”
                              </div>
                            )}
                          </div>

                          {(res.status === 'UNVERIFIED' || res.status === 'WARNING' || res.humanReview) && (
                            <div className="flex items-center justify-end">
                              <button
                                type="button"
                                onClick={() => openReviewModal(res)}
                                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-indigo-800 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg transition-colors"
                              >
                                <UserCheck className="w-4 h-4" />
                                <span>
                                  {res.humanReview ? 'Update Review' : 'Review & Confirm'}
                                </span>
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* QR / Digital Label Cross-Verification Panel */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <QrCode className="w-5 h-5 text-slate-700" />
                <h2 className="text-lg font-semibold text-slate-900">
                  QR Cross-Verification
                </h2>
              </div>
              <span className="text-sm font-mono text-slate-500">
                {analysis.qrVerification.available
                  ? `Source: ${analysis.qrVerification.source}`
                  : 'None'}
              </span>
            </div>

            {!analysis.qrVerification.available ? (
              <div className="p-5 text-sm text-slate-600">
                No QR code detected.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <th className="py-3.5 px-5 font-semibold">Attribute</th>
                      <th className="py-3.5 px-5 font-semibold">Printed Label</th>
                      <th className="py-3.5 px-5 font-semibold">QR Value</th>
                      <th className="py-3.5 px-5 font-semibold">Result</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {analysis.qrVerification.comparisons.map((cmp) => (
                      <tr key={cmp.field} className="hover:bg-slate-50/60">
                        <td className="py-3.5 px-5 font-medium text-slate-900">{cmp.field}</td>
                        <td className="py-3.5 px-5 font-mono text-slate-700">
                          {cmp.printedValue ?? '—'}
                        </td>
                        <td className="py-3.5 px-5 font-mono text-slate-700">
                          {cmp.digitalValue ?? '—'}
                        </td>
                        <td className="py-3.5 px-5">
                          <span
                            className={`font-mono font-semibold ${
                              cmp.matchStatus === 'MATCH'
                                ? 'text-emerald-700'
                                : cmp.matchStatus === 'DISCREPANCY'
                                  ? 'text-red-700'
                                  : 'text-slate-500'
                            }`}
                          >
                            {cmp.matchStatus}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Extracted Structured Label Fields Matrix */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="text-lg font-semibold text-slate-900">
                Extracted Fields
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <th className="py-3.5 px-5 font-semibold">Field</th>
                    <th className="py-3.5 px-5 font-semibold">Detected Value</th>
                    <th className="py-3.5 px-5 font-semibold">Lang</th>
                    <th className="py-3.5 px-5 font-semibold text-right">Confidence</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {analysis.extractedFields.map((field) => (
                    <tr key={field.fieldKey} className="hover:bg-slate-50/60">
                      <td className="py-3.5 px-5 font-medium text-slate-900 whitespace-nowrap">
                        {field.label}
                      </td>
                      <td className="py-3.5 px-5 text-slate-800">
                        {field.rawValue ? (
                          <span>{field.rawValue}</span>
                        ) : (
                          <span className="italic text-slate-400">Not detected</span>
                        )}
                      </td>
                      <td className="py-3.5 px-5 font-mono text-slate-500 uppercase">
                        {field.language === 'unknown' ? '—' : field.language}
                      </td>
                      <td className="py-3.5 px-5 font-mono tabular-nums text-right text-slate-800">
                        {field.extractionStatus === 'missing'
                          ? '—'
                          : `${Math.round(field.confidence * 100)}%`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        {/* Right Sticky Visual Evidence Panel */}
        <div className="lg:col-span-5 lg:sticky lg:top-20">
          <EvidenceImageViewer
            images={analysis.images}
            extractedFields={analysis.extractedFields}
            activeResult={activeResult}
          />
        </div>
      </div>

      {/* Human-in-the-Loop Review Modal */}
      {reviewTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="review-modal-title"
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-5 shadow-lg">
            <div>
              <h3 id="review-modal-title" className="text-lg font-bold text-slate-900">
                Review: {reviewTarget.ruleId}
              </h3>
              <p className="mt-1 text-sm text-slate-600">{reviewTarget.title}</p>
            </div>

            <form onSubmit={submitHumanReview} className="space-y-4">
              <div>
                <label htmlFor="review-decision" className="block text-sm font-medium text-slate-800 mb-2">
                  Decision
                </label>
                <select
                  id="review-decision"
                  value={reviewDecision}
                  onChange={(e) => setReviewDecision(e.target.value as ComplianceStatus)}
                  className="w-full px-3.5 py-2.5 text-base bg-white border border-slate-300 rounded-lg"
                >
                  <option value="PASS">PASS (Verified)</option>
                  <option value="FAIL">FAIL (Violation Confirmed)</option>
                  <option value="WARNING">WARNING (Minor Issue)</option>
                  <option value="UNVERIFIED">UNVERIFIED (Needs Follow-up)</option>
                </select>
              </div>

              <div>
                <label htmlFor="review-note" className="block text-sm font-medium text-slate-800 mb-2">
                  Verification Note
                </label>
                <textarea
                  id="review-note"
                  rows={3}
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  placeholder="Enter observation..."
                  className="w-full px-3.5 py-2.5 text-base bg-white border border-slate-300 rounded-lg"
                />
              </div>

              {reviewError && (
                <p role="alert" className="text-sm text-red-700">
                  {reviewError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setReviewTarget(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingReview}
                  className="px-5 py-2 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg disabled:opacity-60"
                >
                  {isSavingReview ? 'Saving...' : 'Save Decision'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
