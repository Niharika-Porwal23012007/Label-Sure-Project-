import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  BookOpen,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Landmark,
  Languages,
  Loader2,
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
  GOVT_JURISDICTION_CIRCLES,
  REAL_IDENTITIES,
  validateCredentials,
  validateGovtVerificationInput,
  type UserIdentity,
} from '../shared/authTypes';
import {
  filterOfficialLanguages,
  OFFICIAL_INDIAN_LANGUAGES,
} from '../shared/i18n';
import { getRoleSpec } from '../shared/rolePermissions';
import type { UserRole } from '../shared/types';
import { fetchApiJson } from '../utils/api';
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
type AuthTab = 'credentials' | 'govt_sso';

export function LoginPage({
  onLogin,
  theme,
  onToggleTheme,
  requestedRole = null,
}: LoginPageProps) {
  const { language, languageMeta, setLanguage, t } = useLanguage();

  const [step, setStep] = useState<GatewayStep>('language');
  const [langQuery, setLangQuery] = useState('');

  const [authTab, setAuthTab] = useState<AuthTab>(() =>
    requestedRole === 'inspector' || requestedRole === 'maintainer' ? 'govt_sso' : 'credentials'
  );
  const [sandboxOpen, setSandboxOpen] = useState(false);

  const [loginInput, setLoginInput] = useState(() =>
    requestedRole ? REAL_IDENTITIES[requestedRole].demoLoginId : ''
  );
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Government Officer Verification fields (Inspector / Admin)
  const [govRole, setGovRole] = useState<'inspector' | 'maintainer'>(() =>
    requestedRole === 'maintainer' ? 'maintainer' : 'inspector'
  );
  const [govChannel, setGovChannel] = useState<'gov_email' | 'parichay_sso'>('gov_email');
  const [govFullName, setGovFullName] = useState('');
  const [govEmail, setGovEmail] = useState('');
  const [gazettedId, setGazettedId] = useState('');
  const [jurisdictionCircle, setJurisdictionCircle] = useState<string>(
    GOVT_JURISDICTION_CIRCLES[0]
  );
  const [isVerifyingGov, setIsVerifyingGov] = useState(false);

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
      setPassword('');
      setModalRole(requestedRole);
      setAuthError(null);
      if (requestedRole === 'inspector' || requestedRole === 'maintainer') {
        setGovRole(requestedRole);
      }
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

  async function handleGovtVerificationSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);

    const validation = validateGovtVerificationInput({
      role: govRole,
      fullName: govFullName,
      officialEmail: govEmail,
      authChannel: govChannel,
      gazettedOfficerId: gazettedId,
      jurisdictionCircle,
    });

    if (!validation.valid || !validation.identity) {
      setAuthError(validation.error || 'Government verification failed.');
      return;
    }

    setIsVerifyingGov(true);
    try {
      const { res, data } = await fetchApiJson<{
        identity?: UserIdentity;
        error?: string;
      }>('/api/auth/gov-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: govRole,
          fullName: govFullName.trim() || validation.identity.fullName,
          officialEmail: govEmail.trim(),
          authChannel: govChannel,
          gazettedOfficerId: gazettedId.trim(),
          jurisdictionCircle,
        }),
      });

      if (!res.ok || !data.identity) {
        throw new Error(data.error || 'Government officer verification service unavailable.');
      }

      onLogin(data.identity);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Unable to complete government verification.'
      );
    } finally {
      setIsVerifyingGov(false);
    }
  }

  function prefillCredentials(roleKey: UserRole, includePassword = false) {
    const ident = REAL_IDENTITIES[roleKey];
    setAuthTab('credentials');
    setLoginInput(ident.demoLoginId);
    setPassword(includePassword ? ident.passwordHash : '');
    setAuthError(null);
  }

  function openGovtVerificationForRole(roleKey: 'inspector' | 'maintainer') {
    setAuthTab('govt_sso');
    setGovRole(roleKey);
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
          <div className="flex flex-wrap items-center gap-3 text-slate-300">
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
                  <span dir="auto">{t('lightMode')}</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-sky-300" />
                  <span dir="auto">{t('darkMode')}</span>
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
                <Languages className="w-4 h-4 shrink-0" />
                <span dir="auto">
                  {t('eightScheduleSubtitle')} ({OFFICIAL_INDIAN_LANGUAGES.length})
                </span>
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
          /* STEP 2: ROLE SELECTION & GOVERNMENT / CREDENTIAL SIGN-IN */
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
              </div>
            )}

            {/* Primary Two-Column Layout */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Column (5 cols): Credential Sign-In + Govt Verification + Collapsible Demo / Sandbox Drawer */}
              <section
                aria-labelledby="signin-heading"
                className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-7 shadow-sm space-y-5"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white flex items-center justify-center shrink-0">
                    {authTab === 'govt_sso' ? (
                      <Landmark className="w-5 h-5" />
                    ) : (
                      <KeyRound className="w-5 h-5" />
                    )}
                  </div>
                  <div>
                    <h2 id="signin-heading" dir="auto" className="text-lg font-bold text-slate-900 dark:text-white">
                      {authTab === 'govt_sso' ? 'Government Officer Verification' : t('signInFormHeading')}
                    </h2>
                    <p dir="auto" className="text-xs text-slate-600 dark:text-slate-400">
                      {authTab === 'govt_sso'
                        ? 'Inspector & Admin authentication via .gov.in email or Parichay SSO'
                        : t('signInFormSub')}
                    </p>
                  </div>
                </div>

                {/* Auth Mode Switcher */}
                <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthTab('credentials');
                      setAuthError(null);
                    }}
                    className={`py-2 px-3 rounded-lg transition-colors whitespace-nowrap ${
                      authTab === 'credentials'
                        ? 'bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-300 shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Account Sign-In
                  </button>
                  <button
                    type="button"
                    data-testid="govt-sso-tab-btn"
                    onClick={() => {
                      setAuthTab('govt_sso');
                      setAuthError(null);
                    }}
                    className={`py-2 px-3 rounded-lg transition-colors whitespace-nowrap flex items-center justify-center gap-1.5 ${
                      authTab === 'govt_sso'
                        ? 'bg-gradient-to-r from-blue-700 to-indigo-700 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Landmark className="w-3.5 h-3.5" />
                    <span>Govt / Parichay SSO</span>
                  </button>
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

                {authTab === 'credentials' ? (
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
                          placeholder="Enter Portal ID or Official Email"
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
                          placeholder="Enter account password"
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
                ) : (
                  <form
                    onSubmit={handleGovtVerificationSubmit}
                    data-testid="govt-verification-form"
                    className="space-y-3.5"
                  >
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => setGovRole('inspector')}
                        className={`py-2 px-3 rounded-xl border font-semibold transition-colors ${
                          govRole === 'inspector'
                            ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-600 text-blue-900 dark:text-blue-200'
                            : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        Inspector Portal
                      </button>
                      <button
                        type="button"
                        onClick={() => setGovRole('maintainer')}
                        className={`py-2 px-3 rounded-xl border font-semibold transition-colors ${
                          govRole === 'maintainer'
                            ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-600 text-amber-950 dark:text-amber-200'
                            : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        Admin Directorate
                      </button>
                    </div>

                    <div>
                      <span className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                        Verification Channel
                      </span>
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() => setGovChannel('gov_email')}
                          className={`py-2 px-2.5 rounded-xl border font-semibold transition-colors ${
                            govChannel === 'gov_email'
                              ? 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-600 text-indigo-900 dark:text-indigo-200'
                              : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          Official .gov.in Email
                        </button>
                        <button
                          type="button"
                          onClick={() => setGovChannel('parichay_sso')}
                          className={`py-2 px-2.5 rounded-xl border font-semibold transition-colors ${
                            govChannel === 'parichay_sso'
                              ? 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-600 text-indigo-900 dark:text-indigo-200'
                              : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          Parichay (MeriPehchaan)
                        </button>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="gov-fullname"
                        className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1"
                      >
                        Officer Full Name
                      </label>
                      <input
                        id="gov-fullname"
                        type="text"
                        required
                        value={govFullName}
                        onChange={(e) => setGovFullName(e.target.value)}
                        placeholder={
                          govRole === 'inspector' ? 'Inspector Rajesh Sharma' : 'Dr. Ananya Verma'
                        }
                        className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="gov-email"
                        className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1"
                      >
                        {govChannel === 'parichay_sso'
                          ? 'Parichay / Official Govt Email'
                          : 'Official .gov.in / .nic.in Email'}
                      </label>
                      <input
                        id="gov-email"
                        type="email"
                        required
                        value={govEmail}
                        onChange={(e) => setGovEmail(e.target.value)}
                        placeholder={
                          govRole === 'inspector'
                            ? 'officer@metrology.gov.in'
                            : 'director@consumeraffairs.nic.in'
                        }
                        className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="gov-gazetted-id"
                        className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1"
                      >
                        Gazetted Officer / Inspector ID
                      </label>
                      <input
                        id="gov-gazetted-id"
                        type="text"
                        required
                        value={gazettedId}
                        onChange={(e) => setGazettedId(e.target.value)}
                        placeholder={
                          govRole === 'inspector' ? 'LMO-GOI-2024-8842' : 'DOCA-ND-DIR-049'
                        }
                        className="w-full px-3.5 py-2 text-sm font-mono bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="gov-jurisdiction"
                        className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1"
                      >
                        Assigned Jurisdiction / State Circle
                      </label>
                      <select
                        id="gov-jurisdiction"
                        value={jurisdictionCircle}
                        onChange={(e) => setJurisdictionCircle(e.target.value)}
                        className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                      >
                        {GOVT_JURISDICTION_CIRCLES.map((circle) => (
                          <option key={circle} value={circle}>
                            {circle}
                          </option>
                        ))}
                      </select>
                    </div>

                    <button
                      type="submit"
                      disabled={isVerifyingGov}
                      data-testid="govt-verify-submit-btn"
                      className="w-full py-3 px-4 text-sm font-semibold text-white bg-gradient-to-r from-blue-700 to-indigo-700 hover:from-blue-800 hover:to-indigo-800 rounded-xl shadow-md transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
                    >
                      {isVerifyingGov ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Verifying Officer Gazette ID...</span>
                        </>
                      ) : (
                        <>
                          <BadgeCheck className="w-4 h-4" />
                          <span>
                            {govChannel === 'parichay_sso'
                              ? 'Verify via Parichay SSO'
                              : 'Verify Official Credentials'}
                          </span>
                        </>
                      )}
                    </button>
                  </form>
                )}

                {/* Collapsible Demo / Sandbox Mode Drawer (Hidden by Default) */}
                <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    aria-expanded={sandboxOpen}
                    data-testid="demo-sandbox-toggle"
                    onClick={() => setSandboxOpen((v) => !v)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2 text-xs font-bold text-slate-800 dark:text-slate-200 transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                      <span>Demo / Sandbox Mode</span>
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-500 transition-transform ${
                        sandboxOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {sandboxOpen && (
                    <div
                      data-testid="demo-sandbox-drawer"
                      className="mt-3 space-y-2.5 animate-in fade-in duration-150"
                    >
                      <div dir="auto" className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                        {t('demoReferenceTitle')}
                      </div>
                      <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-50/70 dark:bg-slate-950/60">
                        {(Object.entries(REAL_IDENTITIES) as Array<[UserRole, UserIdentity]>).map(
                          ([roleKey, ident]) => (
                            <div
                              key={roleKey}
                              className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                            >
                              <button
                                type="button"
                                onClick={() => prefillCredentials(roleKey, true)}
                                className="min-w-0 flex-1 text-left hover:opacity-80"
                              >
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
                                <div className="font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-300 mt-0.5">
                                  Pass: {ident.passwordHash}
                                </div>
                              </button>
                              <button
                                type="button"
                                data-testid={`demo-login-${roleKey}`}
                                onClick={() => handleDemoLogin(ident)}
                                className="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold whitespace-nowrap shrink-0"
                              >
                                Launch
                              </button>
                            </div>
                          )
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </section>

              {/* Right Column (7 cols): 4 Isolated Role Portal Cards (Zero Open Passwords) */}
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
                      const isGovRole = isInspector || isMaintainer;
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
                                <span className="text-slate-500 dark:text-slate-400">Portal ID:</span>
                                <span className="font-bold text-slate-900 dark:text-white">
                                  {ident.demoLoginId}
                                </span>
                              </div>
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-slate-500 dark:text-slate-400">Email:</span>
                                <span className="text-slate-700 dark:text-slate-300 truncate">
                                  {ident.email}
                                </span>
                              </div>
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-slate-500 dark:text-slate-400">Access:</span>
                                <span className="text-indigo-700 dark:text-indigo-300 font-semibold">
                                  {isGovRole ? '.gov.in / Parichay SSO' : 'Password / Sandbox'}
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
                            <div className="flex flex-wrap items-center gap-2">
                              {isGovRole ? (
                                <button
                                  type="button"
                                  onClick={() => openGovtVerificationForRole(roleKey)}
                                  className={`flex-1 py-2 px-3 text-xs sm:text-sm font-semibold text-white rounded-xl shadow-xs transition-all flex items-center justify-center gap-1.5 whitespace-nowrap ${buttonGradient}`}
                                >
                                  <Landmark className="w-3.5 h-3.5" />
                                  <span>Verify Govt ID</span>
                                  <ArrowRight className="w-3.5 h-3.5" />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleDemoLogin(ident)}
                                  className={`flex-1 py-2 px-3 text-xs sm:text-sm font-semibold text-white rounded-xl shadow-xs transition-all flex items-center justify-center gap-1.5 whitespace-nowrap ${buttonGradient}`}
                                >
                                  <span dir="auto">
                                    {t('demoLoginPrefix')}: {localizedRole}
                                  </span>
                                  <ArrowRight className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => prefillCredentials(roleKey, false)}
                                className="py-2 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl transition-colors whitespace-nowrap shrink-0"
                                title={`Select ${ident.demoLoginId} in the login form`}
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
                    Executive standards console for pan-India surveillance, rule authoring &amp; publishing, and officer verification.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-violet-50/70 dark:bg-violet-950/35 border border-violet-200/70 dark:border-violet-900/60 space-y-1">
                  <div className="font-bold text-violet-950 dark:text-violet-200 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-violet-700 dark:text-violet-400 shrink-0" />
                    <span>{t('rolePublic')} ({REAL_IDENTITIES.public.demoLoginId})</span>
                  </div>
                  <p className="leading-relaxed">
                    Citizen transparency portal for quick package scans, report inspection, and private grievance tracking.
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
