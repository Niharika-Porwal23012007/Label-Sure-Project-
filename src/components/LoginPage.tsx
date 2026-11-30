import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Moon,
  Scale,
  Shield,
  ShieldCheck,
  Sun,
  UserCheck,
} from 'lucide-react';
import {
  REAL_IDENTITIES,
  validateCredentials,
  type UserIdentity,
} from '../shared/authTypes';
import { getRoleSpec } from '../shared/rolePermissions';
import type { UserRole } from '../shared/types';
import type { AppTheme } from '../utils/theme';
import { DirectionOfUseModal } from './DirectionOfUseModal';

interface LoginPageProps {
  onLogin: (identity: UserIdentity) => void;
  theme: AppTheme;
  onToggleTheme: () => void;
  requestedRole?: UserRole | null;
}

export function LoginPage({
  onLogin,
  theme,
  onToggleTheme,
  requestedRole = null,
}: LoginPageProps) {
  const [loginInput, setLoginInput] = useState(() =>
    requestedRole ? REAL_IDENTITIES[requestedRole].demoLoginId : ''
  );
  const [password, setPassword] = useState(() =>
    requestedRole ? REAL_IDENTITIES[requestedRole].passwordHash : ''
  );
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [modalRole, setModalRole] = useState<UserRole>(requestedRole || 'inspector');
  const [isModalOpen, setIsModalOpen] = useState(false);

  useEffect(() => {
    if (requestedRole) {
      const ident = REAL_IDENTITIES[requestedRole];
      setLoginInput(ident.demoLoginId);
      setPassword(ident.passwordHash);
      setModalRole(requestedRole);
      setAuthError(null);
    }
  }, [requestedRole]);

  function handleDemoLogin(identity: UserIdentity) {
    setAuthError(null);
    onLogin(identity);
  }

  function handleCredentialSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);

    const result = validateCredentials(loginInput, password);
    if (!result.success || !result.identity) {
      setAuthError(result.error || 'Authentication failed. Verify Login ID and password.');
      return;
    }

    onLogin(result.identity);
  }

  function prefillCredentials(roleKey: UserRole) {
    const ident = REAL_IDENTITIES[roleKey];
    setLoginInput(ident.demoLoginId);
    setPassword(ident.passwordHash);
    setAuthError(null);
  }

  function openDirectionsForRole(roleKey: UserRole, e: React.MouseEvent) {
    e.stopPropagation();
    setModalRole(roleKey);
    setIsModalOpen(true);
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-indigo-50/70 to-sky-100/80 dark:from-[#070b14] dark:via-slate-950 dark:to-indigo-950/60 text-slate-900 dark:text-slate-100 flex flex-col justify-between transition-colors">
      <DirectionOfUseModal
        initialRole={modalRole}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSelectRole={(r) => handleDemoLogin(REAL_IDENTITIES[r])}
      />

      {/* Top Banner */}
      <header className="bg-gradient-to-r from-slate-950 via-indigo-950 to-blue-950 border-b border-indigo-900/60 text-slate-200 py-3 px-5 sm:px-8 text-xs font-medium">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-white">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
            <span className="font-semibold tracking-wide">
              Ministry of Consumer Affairs, Food &amp; Public Distribution · Government of India
            </span>
          </div>
          <div className="flex items-center gap-3 text-slate-300">
            <span className="hidden sm:inline">Legal Metrology Act, 2009 &amp; LMPC Rules, 2011</span>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light background' : 'Switch to dark background'}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/15 transition-colors whitespace-nowrap shrink-0"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-300" />
                  <span>Light</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-sky-300" />
                  <span>Dark</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
        {/* Title & Gateway Intro */}
        <div className="text-center max-w-3xl mx-auto space-y-3">
          <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-wider uppercase text-indigo-700 dark:text-indigo-300">
            <Shield className="w-4 h-4" />
            <span>Role-Separated Authentication Gateway</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight text-balance">
            Sign In to Your Dedicated LabelSure Portal
          </h1>
          <p className="text-slate-600 dark:text-slate-300 text-sm sm:text-base leading-relaxed">
            Each role opens its own isolated dashboard after login. Sign in below using a Demo Login ID
            or click <span className="font-semibold text-slate-900 dark:text-white">Demo Login</span> on any role card.
          </p>
        </div>

        {/* Requested Route Notice */}
        {requestedRole && (
          <div className="max-w-2xl mx-auto p-3.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-xs sm:text-sm text-indigo-950 dark:text-indigo-200 text-center font-medium">
            Sign in required to open <span className="font-bold">{REAL_IDENTITIES[requestedRole].portalName}</span>{' '}
            (<span className="font-mono">{REAL_IDENTITIES[requestedRole].dashboardPath}</span>).
            Demo ID <span className="font-mono font-bold">{REAL_IDENTITIES[requestedRole].demoLoginId}</span> has been pre-filled below.
          </div>
        )}

        {/* Primary Two-Column Layout: Sign-In Form + 4 Demo ID Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column (5 cols): Credential Sign-In Form */}
          <section
            aria-labelledby="signin-heading"
            className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-7 shadow-sm space-y-5"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white flex items-center justify-center shrink-0">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h2 id="signin-heading" className="text-lg font-bold text-slate-900 dark:text-white">
                  Sign In with Login ID or Email
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Redirects strictly to the authenticated role&apos;s dedicated dashboard
                </p>
              </div>
            </div>

            {authError && (
              <div
                role="alert"
                className="p-3 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 rounded-xl text-xs text-red-700 dark:text-red-300 flex items-start gap-2"
              >
                <Shield className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                <span>{authError}</span>
              </div>
            )}

            <form onSubmit={handleCredentialSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Demo Login ID or Official Email
                </label>
                <div className="relative">
                  <UserCheck className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-email"
                    type="text"
                    required
                    value={loginInput}
                    onChange={(e) => setLoginInput(e.target.value)}
                    placeholder="INSP-01, MSME-02, ADMIN-03, or PUBLIC-04"
                    className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:bg-white dark:focus:bg-slate-900 transition-all"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter demo password"
                    className="w-full pl-10 pr-11 py-2.5 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:bg-white dark:focus:bg-slate-900 transition-all font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 absolute right-3 top-1/2 -translate-y-1/2 rounded"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3 px-4 text-sm font-semibold text-white bg-gradient-to-r from-blue-700 to-indigo-700 hover:from-blue-800 hover:to-indigo-800 rounded-xl shadow-md transition-colors flex items-center justify-center gap-2"
              >
                <span>Sign In to Role Dashboard</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </form>

            {/* Quick-Fill Summary Reference Table */}
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
              <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                Demo Login Reference (Click a row to fill form)
              </div>
              <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-50/70 dark:bg-slate-950/60">
                {(Object.entries(REAL_IDENTITIES) as Array<[UserRole, UserIdentity]>).map(
                  ([roleKey, ident]) => {
                    const spec = getRoleSpec(roleKey);
                    return (
                      <button
                        key={roleKey}
                        type="button"
                        onClick={() => prefillCredentials(roleKey)}
                        className="w-full px-3.5 py-2.5 text-left hover:bg-indigo-50/80 dark:hover:bg-slate-800/70 transition-colors flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                            <span>{spec.shortLabel}</span>
                            <span className="text-slate-400">·</span>
                            <span className="font-mono text-indigo-700 dark:text-indigo-300">
                              {ident.demoLoginId}
                            </span>
                          </div>
                          <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {ident.email}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                            {ident.passwordHash}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                            {ident.dashboardPath}
                          </div>
                        </div>
                      </button>
                    );
                  }
                )}
              </div>
            </div>
          </section>

          {/* Right Column (7 cols): 4 Isolated Role Portal Cards */}
          <section aria-labelledby="demo-portals-heading" className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <h2 id="demo-portals-heading" className="text-base font-bold text-slate-900 dark:text-white">
                4 Isolated Role Portals (Demo Accounts)
              </h2>
              <span className="text-xs text-slate-600 dark:text-slate-400">
                Each login opens its own separate dashboard page
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(Object.entries(REAL_IDENTITIES) as Array<[UserRole, UserIdentity]>).map(
                ([roleKey, ident]) => {
                  const spec = getRoleSpec(roleKey);
                  const isInspector = roleKey === 'inspector';
                  const isMfg = roleKey === 'manufacturer';
                  const isMaintainer = roleKey === 'maintainer';
                  const isRequested = requestedRole === roleKey;

                  const accentTint = isInspector
                    ? 'bg-blue-50/60 dark:bg-blue-950/35'
                    : isMfg
                      ? 'bg-emerald-50/60 dark:bg-emerald-950/35'
                      : isMaintainer
                        ? 'bg-amber-50/60 dark:bg-amber-950/30'
                        : 'bg-violet-50/60 dark:bg-violet-950/35';

                  const roleTextAccent = isInspector
                    ? 'text-blue-800 dark:text-blue-300'
                    : isMfg
                      ? 'text-emerald-800 dark:text-emerald-300'
                      : isMaintainer
                        ? 'text-amber-800 dark:text-amber-300'
                        : 'text-violet-800 dark:text-violet-300';

                  const avatarGradient = isInspector
                    ? 'bg-gradient-to-br from-blue-600 to-indigo-800'
                    : isMfg
                      ? 'bg-gradient-to-br from-emerald-600 to-teal-800'
                      : isMaintainer
                        ? 'bg-gradient-to-br from-amber-600 to-orange-800'
                        : 'bg-gradient-to-br from-violet-600 to-purple-800';

                  const buttonGradient = isInspector
                    ? 'bg-gradient-to-r from-blue-700 to-indigo-700 hover:from-blue-800 hover:to-indigo-800'
                    : isMfg
                      ? 'bg-gradient-to-r from-emerald-700 to-teal-700 hover:from-emerald-800 hover:to-teal-800'
                      : isMaintainer
                        ? 'bg-gradient-to-r from-amber-600 to-orange-700 hover:from-amber-700 hover:to-orange-800'
                        : 'bg-gradient-to-r from-violet-700 to-purple-700 hover:from-violet-800 hover:to-purple-800';

                  return (
                    <article
                      key={roleKey}
                      className={`bg-white dark:bg-slate-900 rounded-2xl border shadow-sm transition-all overflow-hidden flex flex-col justify-between ${
                        isRequested
                          ? 'border-indigo-500 ring-2 ring-indigo-500/25'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <div className={`p-5 space-y-3.5 ${accentTint}`}>
                        {/* Clean Unboxed Header Metadata */}
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className={`font-bold ${roleTextAccent}`}>{ident.portalName}</span>
                          <span className="font-mono text-slate-600 dark:text-slate-400">
                            {ident.dashboardPath}
                          </span>
                        </div>

                        {/* Persona */}
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-11 h-11 rounded-xl flex items-center justify-center font-bold text-white shadow-xs shrink-0 text-sm ${avatarGradient}`}
                          >
                            {ident.avatarInitials}
                          </div>
                          <div className="min-w-0">
                            <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
                              {ident.fullName}
                            </h3>
                            <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                              {ident.badgeLabel} · {ident.employeeOrRegId}
                            </p>
                          </div>
                        </div>

                        {/* Demo ID & Password Display */}
                        <div className="p-2.5 rounded-xl bg-white/90 dark:bg-slate-950/75 border border-slate-200/80 dark:border-slate-800 text-xs font-mono space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-slate-500 dark:text-slate-400">Login ID:</span>
                            <span className="font-bold text-slate-900 dark:text-white select-all">
                              {ident.demoLoginId}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-slate-500 dark:text-slate-400">Email:</span>
                            <span className="text-slate-700 dark:text-slate-300 truncate select-all">
                              {ident.email}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-slate-500 dark:text-slate-400">Password:</span>
                            <span className="font-semibold text-slate-800 dark:text-slate-200 select-all">
                              {ident.passwordHash}
                            </span>
                          </div>
                        </div>

                        {/* Allowed Role Features */}
                        <ul className="text-xs text-slate-700 dark:text-slate-300 space-y-1 pl-4 list-disc">
                          {spec.gatewayFeatureBullets.map((item, idx) => (
                            <li key={idx} className="leading-snug">
                              {item}
                            </li>
                          ))}
                        </ul>
                      </div>

                      {/* Card Footer Actions */}
                      <div className="p-4 bg-slate-50/90 dark:bg-slate-950/70 border-t border-slate-200 dark:border-slate-800 space-y-2">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleDemoLogin(ident)}
                            className={`flex-1 py-2 px-3 text-xs sm:text-sm font-semibold text-white rounded-xl shadow-xs transition-all flex items-center justify-center gap-1.5 whitespace-nowrap ${buttonGradient}`}
                          >
                            <span>Demo Login: {spec.shortLabel}</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => prefillCredentials(roleKey)}
                            className="py-2 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl transition-colors whitespace-nowrap shrink-0"
                            title={`Fill ${ident.demoLoginId} credentials into the login form`}
                          >
                            Fill ID
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => openDirectionsForRole(roleKey, e)}
                          className="w-full py-1 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg transition-colors flex items-center justify-center gap-1.5"
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          <span>View Statutory Directions for {spec.shortLabel}</span>
                        </button>
                      </div>
                    </article>
                  );
                }
              )}
            </div>
          </section>
        </div>

        {/* Statutory Separation Summary */}
        <section className="bg-white/95 dark:bg-slate-900 rounded-2xl border border-indigo-200/70 dark:border-slate-800 p-6 shadow-sm">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white flex items-center justify-center shrink-0">
              <Scale className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                Strict Separation of Portals Under Legal Metrology Act, 2009
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Signing in loads only the authenticated role&apos;s workspace with zero cross-role dashboard mixing
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs text-slate-700 dark:text-slate-300">
            <div className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/35 border border-blue-200/70 dark:border-blue-900/60 space-y-1">
              <div className="font-bold text-blue-950 dark:text-blue-200 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
                <span>Inspector ({REAL_IDENTITIES.inspector.demoLoginId})</span>
              </div>
              <p className="leading-relaxed">
                Dedicated enforcement portal for field inspections, officer adjudication, district heatmaps, and complaint triage.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/35 border border-emerald-200/70 dark:border-emerald-900/60 space-y-1">
              <div className="font-bold text-emerald-950 dark:text-emerald-200 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                <span>MSME ({REAL_IDENTITIES.manufacturer.demoLoginId})</span>
              </div>
              <p className="leading-relaxed">
                Private pre-market QA studio for artwork screening, QR parity verification, and vendor compliance PDFs.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/35 border border-amber-200/70 dark:border-amber-900/60 space-y-1">
              <div className="font-bold text-amber-950 dark:text-amber-200 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
                <span>Admin ({REAL_IDENTITIES.maintainer.demoLoginId})</span>
              </div>
              <p className="leading-relaxed">
                Executive standards console for pan-India surveillance, rule authoring &amp; publishing, and audit retention.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-violet-50/70 dark:bg-violet-950/35 border border-violet-200/70 dark:border-violet-900/60 space-y-1">
              <div className="font-bold text-violet-950 dark:text-violet-200 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-violet-700 dark:text-violet-400 shrink-0" />
                <span>Public ({REAL_IDENTITIES.public.demoLoginId})</span>
              </div>
              <p className="leading-relaxed">
                Citizen transparency portal for read-only compliance report inspection and geo-tagged violation complaints.
              </p>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-slate-950 text-slate-400 py-5 px-5 border-t border-slate-800 text-xs">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
          <div className="flex items-center gap-2 text-slate-300">
            <ShieldCheck className="w-4 h-4 text-blue-400" />
            <span className="font-semibold">LabelSure Platform</span>
            <span className="text-slate-600">·</span>
            <span>Legal Metrology (Packaged Commodities) Rules, 2011</span>
          </div>
          <p className="text-slate-500">
            Role-separated login gateway · Sign out anytime to switch accounts
          </p>
        </div>
      </footer>
    </div>
  );
}
