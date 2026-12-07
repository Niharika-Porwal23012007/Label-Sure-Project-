import { useState } from 'react';
import { BookOpenCheck, CheckCircle2, Lock, Plus, UploadCloud } from 'lucide-react';
import { CATEGORY_LABELS } from '../shared/rules';
import type {
  AuditEvent,
  ProductCategory,
  RuleDefinition,
  RuleSetVersion,
  UserRole,
} from '../shared/types';
import { fetchApiJson } from '../utils/api';

interface RuleRepositoryViewProps {
  role: UserRole;
  ruleSetVersions: RuleSetVersion[];
  auditEvents: AuditEvent[];
  onRulesUpdated: (versions: RuleSetVersion[], auditEvents: AuditEvent[]) => void;
}

const ALL_CATEGORIES = Object.keys(CATEGORY_LABELS) as ProductCategory[];

export function RuleRepositoryView({
  role,
  ruleSetVersions,
  auditEvents,
  onRulesUpdated,
}: RuleRepositoryViewProps) {
  const activeVersion =
    ruleSetVersions.find((v) => v.status === 'active') ?? ruleSetVersions[0];
  const existingDraft = ruleSetVersions.find((v) => v.status === 'draft') ?? null;

  const [selectedVersionId, setSelectedVersionId] = useState<string>(
    activeVersion?.versionId ?? ''
  );
  const [draftRules, setDraftRules] = useState<RuleDefinition[]>(
    existingDraft?.rules ?? activeVersion?.rules ?? []
  );
  const [draftVersionId, setDraftVersionId] = useState<string>(
    existingDraft?.versionId ?? 'LMPC-2011-v1.3.0'
  );
  const [draftName, setDraftName] = useState<string>(
    existingDraft?.name ?? 'LMPC 2011 + Tightened Confidence & Display Update'
  );
  const [isEditingDraft, setIsEditingDraft] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const inspectedVersion =
    ruleSetVersions.find((v) => v.versionId === selectedVersionId) ?? activeVersion;

  function updateDraftRule(ruleId: string, patch: Partial<RuleDefinition>) {
    setDraftRules((prev) =>
      prev.map((r) => (r.ruleId === ruleId ? { ...r, ...patch } : r))
    );
  }

  function toggleRuleCategory(ruleId: string, category: ProductCategory) {
    setDraftRules((prev) =>
      prev.map((r) => {
        if (r.ruleId !== ruleId) return r;
        const current = r.categoryApplicability === 'all' ? [...ALL_CATEGORIES] : [...r.categoryApplicability];
        const exists = current.includes(category);
        const next = exists ? current.filter((c) => c !== category) : [...current, category];
        if (next.length === 0) return r; // keep at least one category
        return {
          ...r,
          categoryApplicability: next.length === ALL_CATEGORIES.length ? 'all' : next,
        };
      })
    );
  }

  async function saveDraft() {
    setErrorMessage(null);
    setStatusMessage(null);
    setIsSaving(true);
    try {
      const { res, data } = await fetchApiJson<{
        ruleSetVersions?: RuleSetVersion[];
        error?: string;
      }>('/api/rules/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role,
          versionId: draftVersionId.trim(),
          name: draftName.trim(),
          sourceCitation: activeVersion?.sourceCitation,
          rules: draftRules,
        }),
      });
      if (!res.ok || !data.ruleSetVersions) {
        throw new Error(data.error || 'Failed to save draft rule set.');
      }
      onRulesUpdated(data.ruleSetVersions, auditEvents);
      setSelectedVersionId(draftVersionId.trim());
      setStatusMessage(`Draft ${draftVersionId.trim()} saved. Click Publish to activate it for new inspections.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to save draft.');
    } finally {
      setIsSaving(false);
    }
  }

  async function publishDraft(versionIdToPublish: string) {
    setErrorMessage(null);
    setStatusMessage(null);
    setIsSaving(true);
    try {
      const { res, data } = await fetchApiJson<{
        ruleSetVersions?: RuleSetVersion[];
        auditEvents?: AuditEvent[];
        error?: string;
      }>('/api/rules/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role, versionId: versionIdToPublish }),
      });
      if (!res.ok || !data.ruleSetVersions) {
        throw new Error(data.error || 'Failed to publish rule version.');
      }
      onRulesUpdated(data.ruleSetVersions, data.auditEvents ?? auditEvents);
      setIsEditingDraft(false);
      setSelectedVersionId(versionIdToPublish);
      setStatusMessage(
        `Published ${versionIdToPublish} as active. New inspections will use this version; historical reports retain their original version.`
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to publish rule set.');
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      <div className="rounded-2xl bg-gradient-to-r from-indigo-900 via-blue-900 to-slate-900 text-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-indigo-700/40 shadow-sm">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Rule Repository
          </h1>
          <p className="mt-1 text-sm text-blue-100">
            Legal Metrology (Packaged Commodities) Rules 2011 deterministic thresholds and audit trail
          </p>
        </div>

        {role === 'maintainer' ? (
          <button
            type="button"
            onClick={() => {
              if (!isEditingDraft) {
                const source = existingDraft ?? activeVersion;
                if (source) {
                  setDraftRules(source.rules.map((r) => ({ ...r })));
                }
              }
              setIsEditingDraft((v) => !v);
              setErrorMessage(null);
              setStatusMessage(null);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-indigo-950 bg-white hover:bg-blue-50 rounded-xl whitespace-nowrap shrink-0 shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>{isEditingDraft ? 'Close Draft Editor' : 'Edit Draft Version'}</span>
          </button>
        ) : (
          <div className="inline-flex items-center gap-2 px-4 py-2 text-sm text-blue-100 bg-white/10 border border-white/15 rounded-xl whitespace-nowrap shrink-0">
            <Lock className="w-4 h-4 text-blue-200" />
            <span>Rule Maintainer role required to edit</span>
          </div>
        )}
      </div>

      {statusMessage && (
        <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-900 text-sm text-emerald-900 dark:text-emerald-200 flex items-center gap-2.5">
          <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 text-sm text-red-900 dark:text-red-200"
        >
          {errorMessage}
        </div>
      )}

      {/* Draft Rule Editor (Maintainer Only) */}
      {isEditingDraft && role === 'maintainer' && (
        <section
          data-testid="draft-rule-editor"
          className="bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-900 rounded-2xl p-6 space-y-5 shadow-xs"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Draft Rule-Set Editor
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Configure LMPC citations, statutory rule descriptions, applicable commodity categories, and AI confidence thresholds.
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={isSaving}
                onClick={saveDraft}
                className="px-4 py-2 text-sm font-semibold text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl"
              >
                Save Draft
              </button>
              {ruleSetVersions.some(
                (v) => v.versionId === draftVersionId.trim() && v.status === 'draft'
              ) && (
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => publishDraft(draftVersionId.trim())}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 rounded-xl"
                >
                  <UploadCloud className="w-4 h-4" />
                  <span>Publish {draftVersionId.trim()}</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="draft-version-id"
                className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-2"
              >
                Version ID
              </label>
              <input
                id="draft-version-id"
                type="text"
                value={draftVersionId}
                onChange={(e) => setDraftVersionId(e.target.value)}
                className="w-full px-3.5 py-2.5 text-base font-mono bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-xl"
              />
            </div>
            <div>
              <label
                htmlFor="draft-name"
                className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-2"
              >
                Release Title
              </label>
              <input
                id="draft-name"
                type="text"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-base bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-xl"
              />
            </div>
          </div>

          <div className="space-y-4">
            {draftRules.map((r) => {
              const isAllCats = r.categoryApplicability === 'all';
              const activeCats = isAllCats ? ALL_CATEGORIES : r.categoryApplicability;
              return (
                <div
                  key={r.ruleId}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-bold text-indigo-700 dark:text-indigo-400">
                        {r.ruleId}
                      </span>
                      <span className="font-bold text-slate-900 dark:text-slate-100">
                        {r.title}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                        Confidence Threshold:
                      </span>
                      <input
                        type="number"
                        min={0.5}
                        max={0.99}
                        step={0.01}
                        aria-label={`Confidence threshold for ${r.ruleId}`}
                        value={r.confidenceThreshold}
                        onChange={(e) =>
                          updateDraftRule(r.ruleId, {
                            confidenceThreshold: Number.parseFloat(e.target.value) || 0.75,
                          })
                        }
                        className="w-24 px-2.5 py-1 text-sm font-mono tabular-nums bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                        LMPC / Statutory Citation
                      </label>
                      <input
                        type="text"
                        aria-label={`Citation for ${r.ruleId}`}
                        value={r.legalReference}
                        onChange={(e) =>
                          updateDraftRule(r.ruleId, { legalReference: e.target.value })
                        }
                        className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                        Corrective Artwork / Compliance Action
                      </label>
                      <input
                        type="text"
                        aria-label={`Corrective action for ${r.ruleId}`}
                        value={r.correctiveSuggestion}
                        onChange={(e) =>
                          updateDraftRule(r.ruleId, { correctiveSuggestion: e.target.value })
                        }
                        className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Statutory Rule Description
                    </label>
                    <textarea
                      rows={2}
                      aria-label={`Rule description for ${r.ruleId}`}
                      value={r.expectationSummary}
                      onChange={(e) =>
                        updateDraftRule(r.ruleId, { expectationSummary: e.target.value })
                      }
                      className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg"
                    />
                  </div>

                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                      <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                        Applicable Commodity Categories
                      </span>
                      <button
                        type="button"
                        onClick={() => updateDraftRule(r.ruleId, { categoryApplicability: 'all' })}
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${
                          isAllCats
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                        }`}
                      >
                        All Categories
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {ALL_CATEGORIES.map((cat) => {
                        const checked = activeCats.includes(cat);
                        return (
                          <label
                            key={cat}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs cursor-pointer ${
                              checked
                                ? 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-300 dark:border-indigo-700 text-indigo-900 dark:text-indigo-200 font-semibold'
                                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleRuleCategory(r.ruleId, cat)}
                              className="rounded border-slate-300"
                            />
                            <span>{CATEGORY_LABELS[cat]}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Version Selector Tabs + Active Rule Table */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
        <div className="px-5 py-4 bg-gradient-to-r from-indigo-50/70 to-blue-50/40 dark:from-indigo-950/40 dark:to-slate-900 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <BookOpenCheck className="w-5 h-5 text-indigo-700 dark:text-indigo-400" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Rule Versions</h2>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {ruleSetVersions.map((ver) => {
              const selected = ver.versionId === inspectedVersion?.versionId;
              return (
                <button
                  key={ver.versionId}
                  type="button"
                  onClick={() => setSelectedVersionId(ver.versionId)}
                  className={`px-3.5 py-2 text-sm font-mono rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                    selected
                      ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white border-transparent shadow-xs'
                      : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
                  }`}
                >
                  {ver.versionId} ({ver.status})
                </button>
              );
            })}
          </div>
        </div>

        {inspectedVersion && (
          <>
            <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600 dark:text-slate-300">
              <div>
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {inspectedVersion.name}
                </span>
                <span className="mx-2" aria-hidden="true">·</span>
                <span>{inspectedVersion.sourceCitation}</span>
              </div>
              {inspectedVersion.status === 'draft' && role === 'maintainer' && (
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => publishDraft(inspectedVersion.versionId)}
                  className="px-3.5 py-1.5 text-sm font-semibold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 rounded-lg"
                >
                  Publish Draft
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                    <th className="py-3.5 px-5 font-semibold">Rule ID</th>
                    <th className="py-3.5 px-5 font-semibold">Checkpoint &amp; Citation</th>
                    <th className="py-3.5 px-5 font-semibold">Target Field</th>
                    <th className="py-3.5 px-5 font-semibold">Scope</th>
                    <th className="py-3.5 px-5 font-semibold text-right">Min Conf.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {inspectedVersion.rules.map((r) => (
                    <tr key={r.ruleId} className="hover:bg-indigo-50/40 dark:hover:bg-slate-800/50">
                      <td className="py-3.5 px-5 font-mono font-semibold text-indigo-700 dark:text-indigo-400 whitespace-nowrap">
                        {r.ruleId}
                      </td>
                      <td className="py-3.5 px-5">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">{r.title}</div>
                        <div className="text-slate-500 dark:text-slate-400 text-xs mt-0.5">
                          {r.legalReference}
                        </div>
                      </td>
                      <td className="py-3.5 px-5 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {r.requiredField}
                      </td>
                      <td className="py-3.5 px-5 text-slate-600 dark:text-slate-300">
                        {r.categoryApplicability === 'all'
                          ? 'All Categories'
                          : r.categoryApplicability.join(', ')}{' '}
                        · {r.originApplicability}
                      </td>
                      <td className="py-3.5 px-5 font-mono tabular-nums text-right text-slate-800 dark:text-slate-200 font-medium">
                        {Math.round(r.confidenceThreshold * 100)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* Audit Events Log */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
        <div className="px-5 py-4 bg-gradient-to-r from-indigo-50/70 to-blue-50/40 dark:from-indigo-950/40 dark:to-slate-900 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Audit Log
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                <th className="py-3.5 px-5 font-semibold">Timestamp</th>
                <th className="py-3.5 px-5 font-semibold">Actor</th>
                <th className="py-3.5 px-5 font-semibold">Action</th>
                <th className="py-3.5 px-5 font-semibold">Target</th>
                <th className="py-3.5 px-5 font-semibold">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {auditEvents.slice(0, 20).map((evt) => (
                <tr key={evt.eventId} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/50">
                  <td className="py-3.5 px-5 font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {new Date(evt.timestamp).toLocaleString()}
                  </td>
                  <td className="py-3.5 px-5 text-slate-800 dark:text-slate-200 whitespace-nowrap">
                    {evt.actor}
                  </td>
                  <td className="py-3.5 px-5 font-mono text-indigo-700 dark:text-indigo-400 whitespace-nowrap">
                    {evt.action}
                  </td>
                  <td className="py-3.5 px-5 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    {evt.target}
                  </td>
                  <td className="py-3.5 px-5 text-slate-700 dark:text-slate-300">{evt.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
