import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  FileCheck2,
  Scale,
  Shield,
  ShieldAlert,
  X,
} from 'lucide-react';
import { REAL_IDENTITIES, type RoleDirectionOfUse, type UserIdentity } from '../shared/authTypes';
import { getRoleSpec } from '../shared/rolePermissions';
import type { UserRole } from '../shared/types';

interface DirectionOfUseModalProps {
  initialRole?: UserRole;
  currentIdentity?: UserIdentity | null;
  isOpen: boolean;
  onClose: () => void;
  onSelectRole?: (role: UserRole) => void;
}

export function DirectionOfUseModal({
  initialRole = 'inspector',
  currentIdentity,
  isOpen,
  onClose,
  onSelectRole,
}: DirectionOfUseModalProps) {
  const [selectedRole, setSelectedRole] = useState<UserRole>(
    currentIdentity?.role || initialRole
  );

  useEffect(() => {
    if (isOpen) {
      setSelectedRole(currentIdentity?.role || initialRole);
    }
  }, [isOpen, currentIdentity?.role, initialRole]);

  if (!isOpen) return null;

  const identity = REAL_IDENTITIES[selectedRole];
  const roleSpec = getRoleSpec(selectedRole);
  const direction: RoleDirectionOfUse = identity.directionOfUse;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-950/75 backdrop-blur-sm overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="direction-modal-title"
    >
      <div className="relative w-full max-w-4xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-8 max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="p-6 bg-gradient-to-r from-slate-900 via-indigo-950 to-blue-950 text-white flex items-start justify-between border-b border-indigo-900/60 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600/30 border border-blue-400/40 flex items-center justify-center text-blue-300">
              <Scale className="w-5 h-5" />
            </div>
            <div>
              <h2 id="direction-modal-title" className="text-xl font-bold tracking-tight text-white">
                Directions of Use &amp; Real-World Statutory Mandates
              </h2>
              <p className="text-xs text-slate-300 mt-0.5">
                Standard Operating Procedures under the Legal Metrology (Packaged Commodities) Rules, 2011
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-300 hover:text-white rounded-lg hover:bg-white/10 transition-colors"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Role Selector Tabs (shown only on Login Gateway when not logged in) */}
        {!currentIdentity && (
          <div className="flex border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-6 pt-3 gap-2 shrink-0 overflow-x-auto">
            {(Object.entries(REAL_IDENTITIES) as Array<[UserRole, UserIdentity]>).map(
              ([roleKey, roleObj]) => {
                const active = selectedRole === roleKey;
                return (
                  <button
                    key={roleKey}
                    type="button"
                    onClick={() => setSelectedRole(roleKey)}
                    className={`px-4 py-2.5 text-sm font-semibold rounded-t-lg transition-all border-b-2 flex items-center gap-2 whitespace-nowrap ${
                      active
                        ? 'bg-white dark:bg-slate-900 border-indigo-600 dark:border-indigo-400 text-indigo-900 dark:text-indigo-200 shadow-sm'
                        : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <span>{roleObj.fullName}</span>
                    <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                      ({roleObj.demoLoginId})
                    </span>
                  </button>
                );
              }
            )}
          </div>
        )}

        {/* Content Body */}
        <div className="p-6 sm:p-8 space-y-6 overflow-y-auto flex-1 text-slate-900 dark:text-slate-100">
          {/* Identity Profile Card */}
          <div className="p-4 rounded-xl bg-indigo-50/60 dark:bg-slate-800/70 border border-indigo-100 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div
                className={`w-14 h-14 rounded-2xl flex items-center justify-center font-bold text-lg text-white shadow-md shrink-0 ${
                  identity.badgeTone === 'blue'
                    ? 'bg-gradient-to-br from-blue-600 to-indigo-800'
                    : identity.badgeTone === 'emerald'
                      ? 'bg-gradient-to-br from-emerald-600 to-teal-800'
                      : identity.badgeTone === 'amber'
                        ? 'bg-gradient-to-br from-amber-600 to-orange-800'
                        : 'bg-gradient-to-br from-violet-600 to-purple-800'
                }`}
              >
                {identity.avatarInitials}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">{identity.fullName}</h3>
                  <span className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                    · {identity.badgeLabel}
                  </span>
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300 font-medium">{identity.designation}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{identity.departmentOrCompany}</p>
              </div>
            </div>

            <div className="sm:text-right border-t sm:border-t-0 pt-3 sm:pt-0 border-slate-200 dark:border-slate-700">
              <div className="text-xs font-mono font-bold text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-900 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 inline-block">
                ID: {identity.employeeOrRegId}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{identity.jurisdictionOrZone}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-blue-50/80 dark:bg-blue-950/35 border border-blue-200/70 dark:border-blue-900/60 space-y-2">
              <div className="flex items-center gap-2 text-blue-900 dark:text-blue-200 font-bold text-sm">
                <Shield className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                <span>Real-World Role Persona</span>
              </div>
              <p className="text-xs text-blue-950 dark:text-slate-200 leading-relaxed">
                {direction.realWorldPersona}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
              <div className="flex items-center gap-2 text-slate-900 dark:text-white font-bold text-sm">
                <BookOpen className="w-4 h-4 text-indigo-700 dark:text-indigo-400" />
                <span>Statutory Authority &amp; Act</span>
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-300 font-mono leading-relaxed">
                {direction.statutoryBasis}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="font-bold text-slate-900 dark:text-white uppercase tracking-wider text-xs">
              Authorized Workspace Modules ({roleSpec.allowedTabs.length})
            </h4>
            <div className="p-4 rounded-xl bg-indigo-50/50 dark:bg-slate-800/60 border border-indigo-200/70 dark:border-slate-700 space-y-2">
              <div className="flex flex-wrap gap-2">
                {roleSpec.allowedTabs.map((tab) => (
                  <span
                    key={tab}
                    className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-white dark:bg-slate-900 text-indigo-900 dark:text-indigo-200 border border-indigo-200 dark:border-slate-700"
                  >
                    {roleSpec.navLabels[tab] || tab}
                  </span>
                ))}
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {roleSpec.accessSummary}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="font-bold text-slate-900 dark:text-white uppercase tracking-wider text-xs">
              Operational Mandate &amp; Target Objective
            </h4>
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700">
              {direction.operationalMandate}
            </p>
          </div>

          <div className="space-y-3">
            <h4 className="font-bold text-slate-900 dark:text-white uppercase tracking-wider text-xs flex items-center gap-2">
              <FileCheck2 className="w-4 h-4 text-blue-700 dark:text-blue-400" />
              <span>Step-by-Step Platform Execution Workflow</span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {direction.workflowSteps.map((ws) => (
                <div
                  key={ws.step}
                  className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/40 hover:border-indigo-300 dark:hover:border-indigo-500 transition-colors"
                >
                  <div className="flex items-center gap-2.5 mb-1.5">
                    <span className="w-6 h-6 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-900 dark:text-indigo-200 font-bold text-xs flex items-center justify-center shrink-0">
                      {ws.step}
                    </span>
                    <h5 className="font-semibold text-slate-900 dark:text-white text-sm">{ws.title}</h5>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 pl-8 leading-relaxed">
                    {ws.description}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 space-y-2.5">
              <div className="flex items-center gap-2 text-emerald-900 dark:text-emerald-200 font-bold text-sm">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                <span>Authorized Responsibilities &amp; Powers</span>
              </div>
              <ul className="text-xs text-emerald-950 dark:text-slate-200 space-y-1.5 pl-5 list-disc">
                {direction.responsibilities.map((r, idx) => (
                  <li key={idx} className="leading-relaxed">
                    {r}
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 space-y-2.5">
              <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200 font-bold text-sm">
                <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
                <span>Restricted &amp; Prohibited Actions</span>
              </div>
              <ul className="text-xs text-amber-950 dark:text-slate-200 space-y-1.5 pl-5 list-disc">
                {direction.prohibitedOrRestrictedActions.map((p, idx) => (
                  <li key={idx} className="leading-relaxed">
                    {p}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-5 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-slate-600 dark:text-slate-400 font-medium flex items-center gap-1.5">
            <ShieldAlert className="w-4 h-4 text-slate-400" />
            <span>Adherence to these directions is audited in official logs.</span>
          </div>

          <div className="flex items-center gap-3">
            {onSelectRole && (
              <button
                type="button"
                onClick={() => {
                  onSelectRole(selectedRole);
                  onClose();
                }}
                className="px-4 py-2 text-sm font-semibold text-white bg-gradient-to-r from-blue-700 to-indigo-700 hover:from-blue-800 hover:to-indigo-800 rounded-lg shadow-sm transition-colors"
              >
                Sign In / Switch to {identity.fullName}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
            >
              Close Guide
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
