import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronRight,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Languages,
  Lock,
  Moon,
  Scale,
  Search,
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
import {
  filterOfficialLanguages,
  OFFICIAL_INDIAN_LANGUAGES,
} from '../shared/i18n';
import { getRoleSpec } from '../shared/rolePermissions';
import type { UserRole } from '../shared/types';
import { useLanguage } from '../utils/languageContext';
import type { AppTheme } from '../utils/theme';
import { DirectionOfUseModal } from './DirectionOfUseModal';

interface LoginPageProps {
  onLogin: (identity: UserIdentity) => void;
  theme: AppTheme;
  onToggleTheme: () => void;
  requestedRole?: UserRole | null;
}

type GatewayStep = 'language' | 'role';

export function LoginPage({
  onLogin,
  theme,
  onToggleTheme,
  requestedRole = null,
}: LoginPageProps) {
  const { language, languageMeta, setLanguage, t } = useLanguage();

  const [step, setStep] = useState<GatewayStep>('language');
  const [langQuery, setLangQuery] = useState('');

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

  const filteredLanguages = useMemo(
    () => filterOfficialLanguages(langQuery),
    [langQuery]
  );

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

  function getLocalizedRoleLabel(roleKey: UserRole): string {
    switch (roleKey) {
      case 'inspector':
        return t('roleInspector');
      case 'manufacturer':
        return t('roleMsme');
      case 'maintainer':
        return t('roleAdmin');
      case 'public':
        return t('rolePublic');
    }
  }

  function handleProceedToRoles() {
    setStep('role');
    window.scrollTo({ top: 0, behavior: 'auto' });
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
            <span dir="auto" className="font-semibold tracking-wide">
              {t('govHeaderBanner')}
            </span>
          </div>
          <div className="flex items-center gap-3 text-slate-300">
            <span dir="auto" className="hidden md:inline">
              {t('actSubtitle')}
            </span>
            <button
              type="button"
              onClick={() => setStep('language')}
              data-testid="header-language-pill"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-500/25 hover:bg-indigo-500/40 text-indigo-100 border border-indigo-400/30 transition-colors whitespace-nowrap shrink-0"
            >
              <Languages className="w-3.5 h-3.5 text-indigo-300" />
              <span>{languageMeta.nativeName}</span>
            </button>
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
        {/* Two-Step Onboarding Stepper */}
        <div className="max-w-3xl mx-auto">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2 sm:gap-4 p-2 rounded-2xl bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-xs text-xs font-semibold">
            <button
              type="button"
              onClick={() => setStep('language')}
              className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl transition-colors ${
                step === 'language'
                  ? 'bg-gradient-to-r from-indigo-700 to-blue-700 text-white shadow-xs'
                  : 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/50'
              }`}
            >
              {step === 'role' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <Globe className="w-4 h-4 shrink-0" />
              )}
              <span dir="auto">{t('step1Badge')}</span>
            </button>

            <ChevronRight className="hidden sm:block w-4 h-4 text-slate-400 shrink-0" />

            <button
              type="button"
              onClick={() => setStep('role')}
              className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl transition-colors ${
                step === 'role'
                  ? 'bg-gradient-to-r from-indigo-700 to-blue-700 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Shield className="w-4 h-4 shrink-0" />
              <span dir="auto">{t('step2Badge')}</span>
            </button>
          </div>
        </div>

        {/* STEP 1: OFFICIAL INDIAN LANGUAGES SELECTION BEFORE ROLE CHOICE */}
        {step === 'language' ? (
          <section
            aria-labelledby="language-gateway-heading"
            data-testid="language-selection-step"
            className="space-y-6"
          >
            <div className="text-center max-w-3xl mx-auto space-y-3">
              <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-wider uppercase text-indigo-700 dark:text-indigo-300">
                <Languages className="w-4 h-4" />
                <span>22 Eighth Schedule Official Languages + English ({OFFICIAL_INDIAN_LANGUAGES.length} Languages)</span>
              </div>
              <h1
                id="language-gateway-heading"
                dir="auto"
                className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight text-balance"
              >
                {t('chooseLanguageTitle')}
              </h1>
              <p
                dir="auto"
                className="text-base sm:text-lg font-semibold text-indigo-700 dark:text-indigo-300"
              >
                {languageMeta.greetingPrompt}
              </p>
              <p dir="auto" className="text-slate-600 dark:text-slate-300 text-sm sm:text-base leading-relaxed">
                {t('chooseLanguageSubtitle')}
              </p>
            </div>

            {requestedRole && (
              <div className="max-w-2xl mx-auto p-3.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-xs sm:text-sm text-indigo-950 dark:text-indigo-200 text-center font-medium">
                Requested portal: <span className="font-bold">{REAL_IDENTITIES[requestedRole].portalName}</span>{' '}
                (<span className="font-mono">{REAL_IDENTITIES[requestedRole].dashboardPath}</span>). Select your preferred language below, then proceed to sign in.
              </div>
            )}

            {/* Search Bar + Selected Language Proceed CTA */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-indigo-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={langQuery}
                  onChange={(e) => setLangQuery(e.target.value)}
                  placeholder={t('searchLanguagePlaceholder')}
                  aria-label="Search official languages of India"
                  data-testid="language-search-input"
                  className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between md:justify-end gap-3 shrink-0">
                <div className="text-xs px-3 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-indigo-950 dark:text-indigo-200">
                  <span className="text-slate-500 dark:text-slate-400 mr-1.5">
                    {t('selectedLanguageLabel')}:
                  </span>
                  <span className="font-bold">
                    {languageMeta.nativeName} ({languageMeta.englishName})
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleProceedToRoles}
                  data-testid="proceed-to-role-btn"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-bold text-white bg-gradient-to-r from-blue-700 to-indigo-700 hover:from-blue-800 hover:to-indigo-800 rounded-xl shadow-md transition-colors whitespace-nowrap"
                >
                  <span dir="auto">{t('proceedToRoleBtn')}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* All 23 Official Languages Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
              {filteredLanguages.map((lang) => {
                const isSelected = language === lang.code;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    data-testid={`lang-option-${lang.code}`}
                    onClick={() => setLanguage(lang.code)}
                    className={`text-left p-4 rounded-2xl border transition-all flex flex-col justify-between gap-2.5 ${
                      isSelected
                        ? 'bg-gradient-to-br from-indigo-50 via-white to-blue-50 dark:from-indigo-950/80 dark:via-slate-900 dark:to-blue-950/60 border-indigo-600 ring-2 ring-indigo-500/30 shadow-sm'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-700 hover:shadow-xs'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div
                          dir="auto"
                          className="text-lg font-extrabold text-slate-900 dark:text-white leading-tight"
                        >
                          {lang.nativeName}
                        </div>
                        <div className="text-xs font-semibold text-indigo-700 dark:text-indigo-300 mt-0.5">
                          {lang.englishName}
                        </div>
                      </div>
                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                          isSelected
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                        }`}
                      >
                        {isSelected ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <span className="text-[10px] font-mono uppercase">{lang.code}</span>
                        )}
                      </span>
                    </div>

                    <div className="space-y-1">
                      <div dir="auto" className="text-xs font-medium text-slate-700 dark:text-slate-200 line-clamp-1">
                        {lang.greetingPrompt}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                        {lang.states}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {filteredLanguages.length === 0 && (
              <div className="p-8 text-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm text-slate-600 dark:text-slate-300">
                No official language matched &ldquo;{langQuery}&rdquo;. Try searching by English name (e.g., Tamil, Odia, Santali) or state name.
              </div>
            )}

            {/* Bottom Proceed CTA for long scroll convenience */}
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={handleProceedToRoles}
                className="inline-flex items-center gap-2.5 px-7 py-3.5 text-sm sm:text-base font-bold text-white bg-gradient-to-r from-indigo-700 via-blue-700 to-indigo-800 hover:from-indigo-800 hover:to-blue-900 rounded-xl shadow-md transition-colors"
              >
                <span dir="auto">
                  {t('proceedToRoleBtn')} · {languageMeta.nativeName}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </section>
        ) : (
          /* STEP 2: ROLE SELECTION & CREDENTIAL SIGN-IN */
          <div data-testid="role-selection-step" className="space-y-8">
            {/* Chosen Language Banner + Return to Step 1 */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-white/95 dark:bg-slate-900 border border-indigo-200 dark:border-slate-800 shadow-xs">
              <div className="flex items-center gap-2.5 text-xs sm:text-sm">
                <Languages className="w-4 h-4 text-indigo-700 dark:text-indigo-400 shrink-0" />
                <span className="text-slate-600 dark:text-slate-300">
                  {t('selectedLanguageLabel')}:
                </span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {languageMeta.nativeName} ({languageMeta.englishName})
                </span>
                <span className="hidden md:inline text-xs text-slate-500 dark:text-slate-400">
                  · {languageMeta.states}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setStep('language')}
                data-testid="change-language-btn"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-800 dark:text-indigo-200 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 border border-indigo-200 dark:border-indigo-800 rounded-lg transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span dir="auto">{t('changeLanguageBtn')}</span>
              </button>
            </div>

            {/* Title & Gateway Intro */}
            <div className="text-center max-w-3xl mx-auto space-y-3">
              <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-wider uppercase text-indigo-700 dark:text-indigo-300">
                <Shield className="w-4 h-4" />
                <span dir="auto">{t('gatewayTagline')}</span>
              </div>
              <h1
                dir="auto"
                className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight text-balance"
              >
                {t('gatewayHeading')}
              </h1>
              <p dir="auto" className="text-slate-600 dark:text-slate-300 text-sm sm:text-base leading-relaxed">
                {t('gatewayDescription')}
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
                    <h2 id="signin-heading" dir="auto" className="text-lg font-bold text-slate-900 dark:text-white">
                      {t('signInFormHeading')}
                    </h2>
                    <p dir="auto" className="text-xs text-slate-600 dark:text-slate-400">
                      {t('signInFormSub')}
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
                      dir="auto"
                      className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                      {t('loginIdLabel')}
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
                      dir="auto"
                      className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                      {t('passwordLabel')}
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
                    <span dir="auto">{t('signInSubmitBtn')}</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </form>

                {/* Quick-Fill Summary Reference Table */}
                <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                  <div dir="auto" className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    {t('demoReferenceTitle')}
                  </div>
                  <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-50/70 dark:bg-slate-950/60">
                    {(Object.entries(REAL_IDENTITIES) as Array<[UserRole, UserIdentity]>).map(
                      ([roleKey, ident]) => {
                        return (
                          <button
                            key={roleKey}
                            type="button"
                            onClick={() => prefillCredentials(roleKey)}
                            className="w-full px-3.5 py-2.5 text-left hover:bg-indigo-50/80 dark:hover:bg-slate-800/70 transition-colors flex items-center justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                                <span dir="auto">{getLocalizedRoleLabel(roleKey)}</span>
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
                  <h2 id="demo-portals-heading" dir="auto" className="text-base font-bold text-slate-900 dark:text-white">
                    {t('fourPortalsHeading')}
                  </h2>
                  <span dir="auto" className="text-xs text-slate-600 dark:text-slate-400">
                    {t('fourPortalsSub')}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {(Object.entries(REAL_IDENTITIES) as Array<[UserRole, UserIdentity]>).map(
                    ([roleKey, ident]) => {
                      const spec = getRoleSpec(roleKey);
                      const localizedRole = getLocalizedRoleLabel(roleKey);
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
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className={`font-bold ${roleTextAccent}`}>{ident.portalName}</span>
                              <span className="font-mono text-slate-600 dark:text-slate-400">
                                {ident.dashboardPath}
                              </span>
                            </div>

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

                            <ul className="text-xs text-slate-700 dark:text-slate-300 space-y-1 pl-4 list-disc">
                              {spec.gatewayFeatureBullets.map((item, idx) => (
                                <li key={idx} className="leading-snug">
                                  {item}
                                </li>
                              ))}
                            </ul>
                          </div>

                          <div className="p-4 bg-slate-50/90 dark:bg-slate-950/70 border-t border-slate-200 dark:border-slate-800 space-y-2">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                data-testid={`demo-login-${roleKey}`}
                                onClick={() => handleDemoLogin(ident)}
                                className={`flex-1 py-2 px-3 text-xs sm:text-sm font-semibold text-white rounded-xl shadow-xs transition-all flex items-center justify-center gap-1.5 whitespace-nowrap ${buttonGradient}`}
                              >
                                <span dir="auto">
                                  {t('demoLoginPrefix')}: {localizedRole}
                                </span>
                                <ArrowRight className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => prefillCredentials(roleKey)}
                                className="py-2 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl transition-colors whitespace-nowrap shrink-0"
                                title={`Fill ${ident.demoLoginId} credentials into the login form`}
                              >
                                <span dir="auto">{t('fillIdBtn')}</span>
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={(e) => openDirectionsForRole(roleKey, e)}
                              className="w-full py-1 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg transition-colors flex items-center justify-center gap-1.5"
                            >
                              <BookOpen className="w-3.5 h-3.5" />
                              <span dir="auto">
                                {t('viewDirectionsBtn')} ({localizedRole})
                              </span>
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
                  <h3 dir="auto" className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                    {t('statutorySepHeading')}
                  </h3>
                  <p dir="auto" className="text-xs text-slate-600 dark:text-slate-400">
                    {t('signInFormSub')}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs text-slate-700 dark:text-slate-300">
                <div className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/35 border border-blue-200/70 dark:border-blue-900/60 space-y-1">
                  <div className="font-bold text-blue-950 dark:text-blue-200 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
                    <span>{t('roleInspector')} ({REAL_IDENTITIES.inspector.demoLoginId})</span>
                  </div>
                  <p className="leading-relaxed">
                    Dedicated enforcement portal for field inspections, officer adjudication, district heatmaps, and complaint triage.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/35 border border-emerald-200/70 dark:border-emerald-900/60 space-y-1">
                  <div className="font-bold text-emerald-950 dark:text-emerald-200 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                    <span>{t('roleMsme')} ({REAL_IDENTITIES.manufacturer.demoLoginId})</span>
                  </div>
                  <p className="leading-relaxed">
                    Private pre-market QA studio for artwork screening, QR parity verification, and vendor compliance PDFs.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/35 border border-amber-200/70 dark:border-amber-900/60 space-y-1">
                  <div className="font-bold text-amber-950 dark:text-amber-200 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
                    <span>{t('roleAdmin')} ({REAL_IDENTITIES.maintainer.demoLoginId})</span>
                  </div>
                  <p className="leading-relaxed">
                    Executive standards console for pan-India surveillance, rule authoring &amp; publishing, and audit retention.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-violet-50/70 dark:bg-violet-950/35 border border-violet-200/70 dark:border-violet-900/60 space-y-1">
                  <div className="font-bold text-violet-950 dark:text-violet-200 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-violet-700 dark:text-violet-400 shrink-0" />
                    <span>{t('rolePublic')} ({REAL_IDENTITIES.public.demoLoginId})</span>
                  </div>
                  <p className="leading-relaxed">
                    Citizen transparency portal for read-only compliance report inspection and geo-tagged violation complaints.
                  </p>
                </div>
              </div>
            </section>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="bg-slate-950 text-slate-400 py-5 px-5 border-t border-slate-800 text-xs">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
          <div className="flex items-center gap-2 text-slate-300">
            <ShieldCheck className="w-4 h-4 text-blue-400" />
            <span className="font-semibold">LabelSure Platform</span>
            <span className="text-slate-600">·</span>
            <span dir="auto">{t('actSubtitle')}</span>
          </div>
          <p className="text-slate-500">
            23 Official Languages of India · {languageMeta.nativeName} ({languageMeta.englishName})
          </p>
        </div>
      </footer>
    </div>
  );
}
