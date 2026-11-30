import { useState } from 'react';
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

  if (!isOpen) return null;

  const identity = REAL_IDENTITIES[selectedRole];
  const direction: RoleDirectionOfUse = identity.directionOfUse;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-950/70 backdrop-blur-sm overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="direction-modal-title"
    >
      <div className="relative w-full max-w-4xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-8 max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="p-6 bg-slate-900 text-white flex items-start justify-between border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600/30 border border-blue-400/40 flex items-center justify-center text-blue-300">
              <Scale className="w-5 h-5" />
            </div>
            <div>
              <h2 id="direction-modal-title" className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
                Directions of Use & Real-World Statutory Mandates
              </h2>
              <p className="text-xs text-slate-300 mt-0.5">
                Standard Operating Procedures under the Legal Metrology (Packaged Commodities) Rules, 2011
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Role Selector Tabs */}
        <div className="flex border-b border-slate-200 bg-slate-50 px-6 pt-3 gap-2 shrink-0 overflow-x-auto">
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
                      ? 'bg-white border-blue-600 text-blue-900 shadow-sm'
                      : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${
                      roleObj.badgeTone === 'blue'
                        ? 'bg-blue-600'
                        : roleObj.badgeTone === 'emerald'
                          ? 'bg-emerald-600'
                          : 'bg-amber-600'
                    }`}
                  />
                  <span>{roleObj.fullName}</span>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 font-mono">
                    {roleKey}
                  </span>
                </button>
              );
            }
          )}
        </div>

        {/* Content Body */}
        <div className="p-6 sm:p-8 space-y-6 overflow-y-auto flex-1">
          {/* Identity Profile Badge */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div
                className={`w-14 h-14 rounded-2xl flex items-center justify-center font-bold text-lg text-white shadow-md ${
                  identity.badgeTone === 'blue'
                    ? 'bg-gradient-to-br from-blue-700 to-indigo-900'
                    : identity.badgeTone === 'emerald'
                      ? 'bg-gradient-to-br from-emerald-700 to-teal-900'
                      : 'bg-gradient-to-br from-amber-700 to-orange-900'
                }`}
              >
                {identity.avatarInitials}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-bold text-slate-900">{identity.fullName}</h3>
                  <span
                    className={`text-xs px-2.5 py-0.5 font-semibold rounded-full border ${
                      identity.badgeTone === 'blue'
                        ? 'bg-blue-50 text-blue-800 border-blue-200'
                        : identity.badgeTone === 'emerald'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                    }`}
                  >
                    {identity.badgeLabel}
                  </span>
                </div>
                <p className="text-sm text-slate-600 font-medium">{identity.designation}</p>
                <p className="text-xs text-slate-500 mt-0.5">{identity.departmentOrCompany}</p>
              </div>
            </div>

            <div className="sm:text-right border-t sm:border-t-0 pt-3 sm:pt-0 border-slate-200">
              <div className="text-xs font-mono font-bold text-slate-700 bg-slate-200/80 px-2.5 py-1 rounded-md inline-block">
                ID: {identity.employeeOrRegId}
              </div>
              <p className="text-xs text-slate-500 mt-1">{identity.jurisdictionOrZone}</p>
            </div>
          </div>

          {/* Real-World Persona & Mandate */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-100 space-y-2">
              <div className="flex items-center gap-2 text-blue-900 font-bold text-sm">
                <Shield className="w-4 h-4 text-blue-700" />
                <span>Real-World Role Persona</span>
              </div>
              <p className="text-xs text-blue-950 leading-relaxed">
                {direction.realWorldPersona}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
                <BookOpen className="w-4 h-4 text-slate-700" />
                <span>Statutory Authority & Act</span>
              </div>
              <p className="text-xs text-slate-700 font-mono leading-relaxed">
                {direction.statutoryBasis}
              </p>
            </div>
          </div>

          {/* Operational Mandate */}
          <div className="space-y-2">
            <h4 className="text-sm font-bold text-slate-900 uppercase tracking-wider text-xs">
              Operational Mandate & Target Objective
            </h4>
            <p className="text-sm text-slate-700 leading-relaxed bg-white p-4 rounded-xl border border-slate-200">
              {direction.operationalMandate}
            </p>
          </div>

          {/* Step-by-Step Workflow in LabelSure */}
          <div className="space-y-3">
            <h4 className="text-sm font-bold text-slate-900 uppercase tracking-wider text-xs flex items-center gap-2">
              <FileCheck2 className="w-4 h-4 text-blue-700" />
              <span>Step-by-Step Platform Execution Workflow</span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {direction.workflowSteps.map((ws) => (
                <div
                  key={ws.step}
                  className="p-3.5 rounded-xl border border-slate-200 bg-white hover:border-blue-300 transition-colors"
                >
                  <div className="flex items-center gap-2.5 mb-1.5">
                    <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-900 font-bold text-xs flex items-center justify-center shrink-0">
                      {ws.step}
                    </span>
                    <h5 className="font-semibold text-slate-900 text-sm">{ws.title}</h5>
                  </div>
                  <p className="text-xs text-slate-600 pl-8 leading-relaxed">
                    {ws.description}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Key Powers / Responsibilities vs Prohibitions */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-2.5">
              <div className="flex items-center gap-2 text-emerald-900 font-bold text-sm">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>Authorized Responsibilities & Powers</span>
              </div>
              <ul className="text-xs text-emerald-950 space-y-1.5 pl-5 list-disc">
                {direction.responsibilities.map((r, idx) => (
                  <li key={idx} className="leading-relaxed">
                    {r}
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-200 space-y-2.5">
              <div className="flex items-center gap-2 text-amber-900 font-bold text-sm">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                <span>Restricted & Prohibited Actions</span>
              </div>
              <ul className="text-xs text-amber-950 space-y-1.5 pl-5 list-disc">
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
        <div className="p-5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-slate-500 font-medium flex items-center gap-1.5">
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
                className="px-4 py-2 text-sm font-semibold text-white bg-blue-800 hover:bg-blue-900 rounded-lg shadow-sm transition-colors"
              >
                Sign In / Switch to {identity.fullName}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors"
            >
              Close Guide
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
