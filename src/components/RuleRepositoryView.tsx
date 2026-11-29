import { useState } from 'react';
import { BookOpenCheck, CheckCircle2, Lock, Plus, UploadCloud } from 'lucide-react';
import type {
  AuditEvent,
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

  function handleThresholdChange(ruleId: string, nextVal: number) {
    setDraftRules((prev) =>
      prev.map((r) =>
        r.ruleId === ruleId ? { ...r, confidenceThreshold: nextVal } : r
      )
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
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
          Rule Repository
        </h1>

        {role === 'maintainer' ? (
          <button
            type="button"
            onClick={() => {
              setIsEditingDraft((v) => !v);
              setErrorMessage(null);
              setStatusMessage(null);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{isEditingDraft ? 'Close Draft Editor' : 'Edit Draft Version'}</span>
          </button>
        ) : (
          <div className="inline-flex items-center gap-2 px-4 py-2 text-sm text-slate-600 bg-white border border-slate-200 rounded-lg whitespace-nowrap shrink-0">
            <Lock className="w-4 h-4 text-slate-400" />
            <span>Rule Maintainer role required to edit</span>
          </div>
        )}
      </div>

      {statusMessage && (
        <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-900 flex items-center gap-2.5">
          <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div role="alert" className="p-4 rounded-lg bg-red-50 border border-red-200 text-sm text-red-900">
          {errorMessage}
        </div>
      )}

      {/* Draft Rule Editor (Maintainer Only) */}
      {isEditingDraft && role === 'maintainer' && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-slate-900">
              Draft Rule-Set Editor
            </h2>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={isSaving}
                onClick={saveDraft}
                className="px-4 py-2 text-sm font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg"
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
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
                >
                  <UploadCloud className="w-4 h-4" />
                  <span>Publish {draftVersionId.trim()}</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="draft-version-id" className="block text-sm font-medium text-slate-800 mb-2">
                Version ID
              </label>
              <input
                id="draft-version-id"
                type="text"
                value={draftVersionId}
                onChange={(e) => setDraftVersionId(e.target.value)}
                className="w-full px-3.5 py-2.5 text-base font-mono bg-white border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="draft-name" className="block text-sm font-medium text-slate-800 mb-2">
                Release Title
              </label>
              <input
                id="draft-name"
                type="text"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-base bg-white border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-3 px-4 font-semibold">Rule ID</th>
                  <th className="py-3 px-4 font-semibold">Title</th>
                  <th className="py-3 px-4 font-semibold">Confidence Threshold</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {draftRules.map((r) => (
                  <tr key={r.ruleId}>
                    <td className="py-3 px-4 font-mono font-semibold text-slate-900">{r.ruleId}</td>
                    <td className="py-3 px-4 text-slate-800">{r.title}</td>
                    <td className="py-3 px-4">
                      <input
                        type="number"
                        min={0.5}
                        max={0.99}
                        step={0.01}
                        aria-label={`Confidence threshold for ${r.ruleId}`}
                        value={r.confidenceThreshold}
                        onChange={(e) =>
                          handleThresholdChange(r.ruleId, Number.parseFloat(e.target.value) || 0.75)
                        }
                        className="w-28 px-3 py-1.5 text-sm font-mono tabular-nums border border-slate-300 rounded-md"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Version Selector Tabs + Active Rule Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <BookOpenCheck className="w-5 h-5 text-slate-700" />
            <h2 className="text-lg font-semibold text-slate-900">Rule Versions</h2>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {ruleSetVersions.map((ver) => {
              const selected = ver.versionId === inspectedVersion?.versionId;
              return (
                <button
                  key={ver.versionId}
                  type="button"
                  onClick={() => setSelectedVersionId(ver.versionId)}
                  className={`px-3.5 py-2 text-sm font-mono rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                    selected
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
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
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600">
              <div>
                <span className="font-semibold text-slate-900">{inspectedVersion.name}</span>
                <span className="mx-2" aria-hidden="true">·</span>
                <span>{inspectedVersion.sourceCitation}</span>
              </div>
              {inspectedVersion.status === 'draft' && role === 'maintainer' && (
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => publishDraft(inspectedVersion.versionId)}
                  className="px-3.5 py-1.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md"
                >
                  Publish Draft
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <th className="py-3.5 px-5 font-semibold">Rule ID</th>
                    <th className="py-3.5 px-5 font-semibold">Checkpoint &amp; Citation</th>
                    <th className="py-3.5 px-5 font-semibold">Target Field</th>
                    <th className="py-3.5 px-5 font-semibold">Scope</th>
                    <th className="py-3.5 px-5 font-semibold text-right">Min Conf.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {inspectedVersion.rules.map((r) => (
                    <tr key={r.ruleId} className="hover:bg-slate-50/60">
                      <td className="py-3.5 px-5 font-mono font-semibold text-slate-900 whitespace-nowrap">
                        {r.ruleId}
                      </td>
                      <td className="py-3.5 px-5">
                        <div className="font-semibold text-slate-900">{r.title}</div>
                        <div className="text-slate-500 text-xs mt-0.5">{r.legalReference}</div>
                      </td>
                      <td className="py-3.5 px-5 font-mono text-slate-700 whitespace-nowrap">
                        {r.requiredField}
                      </td>
                      <td className="py-3.5 px-5 text-slate-600">
                        {r.categoryApplicability === 'all'
                          ? 'All Categories'
                          : r.categoryApplicability.join(', ')}{' '}
                        · {r.originApplicability}
                      </td>
                      <td className="py-3.5 px-5 font-mono tabular-nums text-right text-slate-800 font-medium">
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
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-lg font-semibold text-slate-900">
            Audit Log
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="py-3.5 px-5 font-semibold">Timestamp</th>
                <th className="py-3.5 px-5 font-semibold">Actor</th>
                <th className="py-3.5 px-5 font-semibold">Action</th>
                <th className="py-3.5 px-5 font-semibold">Target</th>
                <th className="py-3.5 px-5 font-semibold">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {auditEvents.slice(0, 20).map((evt) => (
                <tr key={evt.eventId} className="hover:bg-slate-50/60">
                  <td className="py-3.5 px-5 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                    {new Date(evt.timestamp).toLocaleString()}
                  </td>
                  <td className="py-3.5 px-5 text-slate-800 whitespace-nowrap">
                    {evt.actor}
                  </td>
                  <td className="py-3.5 px-5 font-mono text-slate-700 whitespace-nowrap">
                    {evt.action}
                  </td>
                  <td className="py-3.5 px-5 font-mono text-slate-700 whitespace-nowrap">
                    {evt.target}
                  </td>
                  <td className="py-3.5 px-5 text-slate-700">{evt.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
