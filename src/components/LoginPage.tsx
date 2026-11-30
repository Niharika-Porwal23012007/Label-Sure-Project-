import { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Eye,
  EyeOff,
  FileCheck,
  KeyRound,
  Lock,
  Mail,
  Scale,
  Shield,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import {
  REAL_IDENTITIES,
  validateCredentials,
  type UserIdentity,
} from '../shared/authTypes';
import type { UserRole } from '../shared/types';
import { DirectionOfUseModal } from './DirectionOfUseModal';

interface LoginPageProps {
  onLogin: (identity: UserIdentity) => void;
}

export function LoginPage({ onLogin }: LoginPageProps) {
  const [activeTab, setActiveTab] = useState<'identities' | 'credentials'>('identities');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Direction of Use Modal state
  const [modalRole, setModalRole] = useState<UserRole>('inspector');
  const [isModalOpen, setIsModalOpen] = useState(false);

  function handleQuickLogin(identity: UserIdentity) {
    setAuthError(null);
    onLogin(identity);
  }

  function handleCredentialSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);

    const result = validateCredentials(email, password);
    if (!result.success || !result.identity) {
      setAuthError(result.error || 'Authentication failed. Please verify credentials.');
      return;
    }

    onLogin(result.identity);
  }

  function prefillCredentials(roleKey: UserRole) {
    const ident = REAL_IDENTITIES[roleKey];
    setEmail(ident.email);
    setPassword(ident.passwordHash);
    setAuthError(null);
  }

  function openDirectionsForRole(roleKey: UserRole, e: React.MouseEvent) {
    e.stopPropagation();
    setModalRole(roleKey);
    setIsModalOpen(true);
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-100 via-slate-50 to-slate-100 flex flex-col justify-between selection:bg-blue-100 selection:text-blue-900">
      {/* Direction of Use Modal */}
      <DirectionOfUseModal
        initialRole={modalRole}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSelectRole={(r) => handleQuickLogin(REAL_IDENTITIES[r])}
      />

      {/* Top Banner */}
      <header className="bg-slate-900 border-b border-slate-800 text-slate-300 py-3 px-5 sm:px-8 text-xs font-medium">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-white">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="font-semibold tracking-wide">
              Ministry of Consumer Affairs, Food & Public Distribution · Government of India
            </span>
          </div>
          <div className="flex items-center gap-4 text-slate-400">
            <span className="hidden sm:inline">Legal Metrology Act, 2009 & LMPC Rules, 2011</span>
            <span className="bg-blue-950 text-blue-300 px-2.5 py-0.5 rounded border border-blue-800/60 font-mono text-[11px]">
              SIH PS34 / SIH26034
            </span>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <div className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-10">
        {/* Title & Portal Badge */}
        <div className="text-center max-w-3xl mx-auto space-y-3.5">
          <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-blue-100/80 border border-blue-200 text-blue-900 text-xs font-bold tracking-wide uppercase">
            <Shield className="w-3.5 h-3.5 text-blue-700" />
            <span>National Screening & Verification Gateway</span>
          </div>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-slate-900 tracking-tight">
            LabelSure Identity & Access Portal
          </h1>
          <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
            Select your verified real-world operational identity or authenticate with statutory credentials.
            Each role defines specific legal authorities, inspection workflows, and direction of use under Indian law.
          </p>
        </div>

        {/* Auth Mode Switcher */}
        <div className="flex justify-center">
          <div className="inline-flex bg-slate-200/80 p-1.5 rounded-xl border border-slate-300/60 text-sm font-semibold">
            <button
              type="button"
              onClick={() => {
                setActiveTab('identities');
                setAuthError(null);
              }}
              className={`px-5 py-2 rounded-lg transition-all flex items-center gap-2 ${
                activeTab === 'identities'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <UserCheck className="w-4 h-4 text-blue-700" />
              <span>Real-World Official Personas (Recommended)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('credentials');
                setAuthError(null);
              }}
              className={`px-5 py-2 rounded-lg transition-all flex items-center gap-2 ${
                activeTab === 'credentials'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <KeyRound className="w-4 h-4 text-slate-700" />
              <span>Credential Sign-In</span>
            </button>
          </div>
        </div>

        {/* Tab 1: Real-World Identities (3 Distinct Role Cards) */}
        {activeTab === 'identities' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {(Object.entries(REAL_IDENTITIES) as Array<[UserRole, UserIdentity]>).map(
                ([roleKey, ident]) => {
                  const isInspector = roleKey === 'inspector';
                  const isMfg = roleKey === 'manufacturer';
                  const isMaintainer = roleKey === 'maintainer';

                  return (
                    <div
                      key={roleKey}
                      className="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md hover:border-blue-400 transition-all overflow-hidden flex flex-col justify-between group"
                    >
                      {/* Top Header Card */}
                      <div className="p-6 space-y-4">
                        {/* Header Badges */}
                        <div className="flex items-start justify-between gap-3">
                          <span
                            className={`text-xs px-2.5 py-1 font-semibold rounded-full border ${
                              isInspector
                                ? 'bg-blue-50 text-blue-800 border-blue-200'
                                : isMfg
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}
                          >
                            {ident.badgeLabel}
                          </span>
                          <span className="text-[11px] font-mono text-slate-500 font-semibold bg-slate-100 px-2 py-0.5 rounded">
                            {ident.employeeOrRegId}
                          </span>
                        </div>

                        {/* Persona Profile */}
                        <div className="flex items-center gap-3.5 pt-1">
                          <div
                            className={`w-13 h-13 rounded-2xl flex items-center justify-center font-bold text-white shadow-sm shrink-0 text-base ${
                              isInspector
                                ? 'bg-gradient-to-br from-blue-700 to-indigo-900'
                                : isMfg
                                  ? 'bg-gradient-to-br from-emerald-700 to-teal-900'
                                  : 'bg-gradient-to-br from-amber-700 to-orange-900'
                            }`}
                          >
                            {ident.avatarInitials}
                          </div>
                          <div>
                            <h3 className="text-base font-bold text-slate-900 leading-tight">
                              {ident.fullName}
                            </h3>
                            <p className="text-xs text-slate-600 font-medium mt-0.5 line-clamp-1">
                              {ident.designation}
                            </p>
                            <p className="text-[11px] text-slate-500 line-clamp-1">
                              {ident.departmentOrCompany}
                            </p>
                          </div>
                        </div>

                        {/* Persona Real-World Scope & Jurisdiction */}
                        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 space-y-1.5 text-xs">
                          <div className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                            Jurisdiction / Sphere:
                          </div>
                          <p className="text-slate-600 leading-snug font-medium">
                            {ident.jurisdictionOrZone}
                          </p>
                        </div>

                        {/* Directions of Use Summary */}
                        <div className="space-y-1.5">
                          <div className="text-[11px] font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                            <Scale className="w-3.5 h-3.5 text-slate-600" />
                            <span>Statutory Direction of Use:</span>
                          </div>
                          <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                            {ident.directionOfUse.operationalMandate}
                          </p>
                        </div>

                        {/* Key Responsibilities list */}
                        <div className="space-y-1 pt-1">
                          <div className="text-[11px] font-semibold text-slate-500">
                            Key Authorized Actions:
                          </div>
                          <ul className="text-xs text-slate-700 space-y-1 pl-4 list-disc">
                            {ident.directionOfUse.responsibilities.slice(0, 2).map((item, idx) => (
                              <li key={idx} className="line-clamp-1">
                                {item}
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      {/* Card Footer Actions */}
                      <div className="p-5 bg-slate-50 border-t border-slate-200 flex flex-col gap-2.5">
                        <button
                          type="button"
                          onClick={() => handleQuickLogin(ident)}
                          className={`w-full py-2.5 px-4 text-sm font-semibold text-white rounded-xl shadow-sm transition-all flex items-center justify-center gap-2 group-hover:scale-[1.01] ${
                            isInspector
                              ? 'bg-blue-800 hover:bg-blue-900'
                              : isMfg
                                ? 'bg-emerald-800 hover:bg-emerald-900'
                                : 'bg-amber-800 hover:bg-amber-900'
                          }`}
                        >
                          <span>Sign In as {ident.fullName.split(' ')[0]}</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          onClick={(e) => openDirectionsForRole(roleKey, e)}
                          className="w-full py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 rounded-lg transition-colors flex items-center justify-center gap-1.5"
                        >
                          <BookOpen className="w-3.5 h-3.5 text-slate-500" />
                          <span>View Full Statutory Directions</span>
                        </button>
                      </div>
                    </div>
                  );
                }
              )}
            </div>
          </div>
        )}

        {/* Tab 2: Standard Credential Form */}
        {activeTab === 'credentials' && (
          <div className="max-w-xl mx-auto bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
            <div className="space-y-1 text-center">
              <h2 className="text-xl font-bold text-slate-900">Sign In with Official Credentials</h2>
              <p className="text-xs text-slate-500">
                Enter your designated government or enterprise email and security passphrase.
              </p>
            </div>

            {/* Quick Prefill Chips */}
            <div className="space-y-2">
              <span className="text-xs font-semibold text-slate-500 block text-center">
                Quick Fill Registered Identities:
              </span>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => prefillCredentials('inspector')}
                  className="px-2.5 py-1.5 text-xs font-medium rounded-lg bg-blue-50 border border-blue-200 text-blue-900 hover:bg-blue-100 transition-colors truncate"
                >
                  Insp. Rajesh
                </button>
                <button
                  type="button"
                  onClick={() => prefillCredentials('manufacturer')}
                  className="px-2.5 py-1.5 text-xs font-medium rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 hover:bg-emerald-100 transition-colors truncate"
                >
                  MSME Priya
                </button>
                <button
                  type="button"
                  onClick={() => prefillCredentials('maintainer')}
                  className="px-2.5 py-1.5 text-xs font-medium rounded-lg bg-amber-50 border border-amber-200 text-amber-900 hover:bg-amber-100 transition-colors truncate"
                >
                  Admin Ananya
                </button>
              </div>
            </div>

            {authError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-start gap-2">
                <Shield className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{authError}</span>
              </div>
            )}

            <form onSubmit={handleCredentialSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
                >
                  Official Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="e.g. inspector.rajesh@metrology.gov.in"
                    className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
                >
                  Security Passphrase / Token
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter security passphrase"
                    className="w-full pl-10 pr-11 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="p-1.5 text-slate-400 hover:text-slate-600 absolute right-3 top-1/2 -translate-y-1/2 rounded"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3 px-4 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-xl shadow-md transition-colors flex items-center justify-center gap-2 mt-2"
              >
                <span>Authenticate & Access Workspace</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </form>

            {/* Credential Reference Table */}
            <div className="pt-4 border-t border-slate-100 space-y-2">
              <span className="text-xs font-semibold text-slate-500 block">
                Official Registered Test Passwords:
              </span>
              <div className="text-[11px] font-mono space-y-1 text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-200">
                <div>
                  <span className="font-bold text-blue-900">inspector.rajesh@metrology.gov.in</span> :{' '}
                  <span className="text-slate-800">Inspector@2026</span>
                </div>
                <div>
                  <span className="font-bold text-emerald-900">compliance@sahyadricrafts.in</span> :{' '}
                  <span className="text-slate-800">MSMECompliance#26</span>
                </div>
                <div>
                  <span className="font-bold text-amber-900">director.standards@consumeraffairs.nic.in</span> :{' '}
                  <span className="text-slate-800">StandardsAdmin*2026</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Informational Statutory Foundation Banner */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-800 border border-blue-200 flex items-center justify-center">
              <Scale className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Why Role Identification Matters in Legal Metrology
              </h3>
              <p className="text-xs text-slate-500">
                Separation of legal authorities under the Legal Metrology Act, 2009
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 text-xs text-slate-600">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5">
              <div className="font-bold text-slate-900 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-blue-700" />
                <span>Enforcement Officer Integrity</span>
              </div>
              <p className="leading-relaxed">
                Field inspectors possess statutory search, seizure, and compounding authority under Section 15. Every inspection signed by an officer creates an indelible legal record.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5">
              <div className="font-bold text-slate-900 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                <span>MSME Pre-Market Self-Audit</span>
              </div>
              <p className="leading-relaxed">
                Allows manufacturers to verify cylinder proofs before investing millions in packaging print runs, preventing unintentional violations of mandatory font sizes and USP.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5">
              <div className="font-bold text-slate-900 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-amber-700" />
                <span>Central Rule Promulgation</span>
              </div>
              <p className="leading-relaxed">
                Only gazetted administrators can modify regulatory thresholds or publish new versioned rule sets (e.g. LMPC 2024 Digital QR Amendment) with immutable audit history.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="bg-slate-900 text-slate-400 py-6 px-5 border-t border-slate-800 text-xs">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
          <div className="flex items-center gap-2 text-slate-300">
            <ShieldCheck className="w-4 h-4 text-blue-400" />
            <span className="font-semibold">LabelSure Platform</span>
            <span className="text-slate-500">·</span>
            <span>Smart India Hackathon Problem Statement PS34 / SIH26034</span>
          </div>
          <p className="text-slate-500">
            Compliant with Legal Metrology (Packaged Commodities) Rules, 2011 & FSSAI Display Regulations
          </p>
        </div>
      </footer>
    </div>
  );
}
