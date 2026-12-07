import { useState, type ReactNode } from 'react';
import {
  BookOpen,
  ChevronDown,
  LogOut,
  Menu,
  Moon,
  Shield,
  Sun,
  X,
} from 'lucide-react';
import type { UserIdentity } from '../../shared/authTypes';
import { useLanguage } from '../../utils/languageContext';
import type { AppTheme } from '../../utils/theme';
import { DirectionOfUseModal } from '../DirectionOfUseModal';
import { LanguageSelector } from '../LanguageSelector';

export interface DashboardNavItem<T extends string> {
  id: T;
  label: string;
  icon: ReactNode;
  badge?: number | string | null;
  badgeAlert?: boolean;
}

interface RoleDashboardShellProps<T extends string> {
  identity: UserIdentity;
  theme: AppTheme;
  onToggleTheme: () => void;
  onLogout: () => void;
  activeView: T;
  isDetailViewOpen?: boolean;
  onSelectView: (view: T) => void;
  navItems: Array<DashboardNavItem<T>>;
  primaryCta: { label: string; onClick: () => void };
  activeVersionId: string;
  accessSummary: string;
  children: ReactNode;
}

function getToneGradientClass(tone: UserIdentity['badgeTone']): string {
  switch (tone) {
    case 'blue':
      return 'bg-gradient-to-br from-blue-600 to-indigo-700';
    case 'emerald':
      return 'bg-gradient-to-br from-emerald-600 to-teal-700';
    case 'amber':
      return 'bg-gradient-to-br from-amber-600 to-orange-700';
    case 'violet':
      return 'bg-gradient-to-br from-violet-600 to-purple-700';
  }
}

function getPrimaryButtonClass(tone: UserIdentity['badgeTone']): string {
  switch (tone) {
    case 'blue':
      return 'bg-gradient-to-r from-blue-700 to-indigo-700 hover:from-blue-800 hover:to-indigo-800';
    case 'emerald':
      return 'bg-gradient-to-r from-emerald-700 to-teal-700 hover:from-emerald-800 hover:to-teal-800';
    case 'amber':
      return 'bg-gradient-to-r from-amber-600 to-orange-700 hover:from-amber-700 hover:to-orange-800';
    case 'violet':
      return 'bg-gradient-to-r from-violet-700 to-purple-700 hover:from-violet-800 hover:to-purple-800';
  }
}

function getActiveNavClass(tone: UserIdentity['badgeTone']): string {
  switch (tone) {
    case 'blue':
      return 'text-blue-700 dark:text-blue-300 border-b-2 border-blue-600 dark:border-blue-400 font-semibold';
    case 'emerald':
      return 'text-emerald-700 dark:text-emerald-300 border-b-2 border-emerald-600 dark:border-emerald-400 font-semibold';
    case 'amber':
      return 'text-amber-700 dark:text-amber-300 border-b-2 border-amber-600 dark:border-amber-400 font-semibold';
    case 'violet':
      return 'text-violet-700 dark:text-violet-300 border-b-2 border-violet-600 dark:border-violet-400 font-semibold';
  }
}

function getSidebarActiveClass(tone: UserIdentity['badgeTone']): string {
  switch (tone) {
    case 'blue':
      return 'bg-blue-50 dark:bg-blue-950/70 text-blue-900 dark:text-blue-200 font-semibold';
    case 'emerald':
      return 'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-900 dark:text-emerald-200 font-semibold';
    case 'amber':
      return 'bg-amber-50 dark:bg-amber-950/60 text-amber-950 dark:text-amber-200 font-semibold';
    case 'violet':
      return 'bg-violet-50 dark:bg-violet-950/70 text-violet-900 dark:text-violet-200 font-semibold';
  }
}

export function RoleDashboardShell<T extends string>({
  identity,
  theme,
  onToggleTheme,
  onLogout,
  activeView,
  isDetailViewOpen = false,
  onSelectView,
  navItems,
  primaryCta,
  activeVersionId,
  accessSummary,
  children,
}: RoleDashboardShellProps<T>) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [isDirectionModalOpen, setIsDirectionModalOpen] = useState(false);
  const { t } = useLanguage();

  const defaultView = navItems[0]?.id ?? activeView;

  function handleNavClick(view: T) {
    onSelectView(view);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  return (
    <div className="min-h-screen flex flex-col text-slate-900 dark:text-slate-100">
      <DirectionOfUseModal
        currentIdentity={identity}
        isOpen={isDirectionModalOpen}
        onClose={() => setIsDirectionModalOpen(false)}
      />

      {/* Top Bar */}
      <header className="h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-2.5 sm:px-5 lg:px-6 flex items-center justify-between gap-2 lg:gap-4 sticky top-0 z-30">
        {/* Zone 1: Brand Wordmark */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="lg:hidden p-1.5 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-lg"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <a
            href={identity.dashboardPath}
            onClick={(e) => {
              e.preventDefault();
              handleNavClick(defaultView);
            }}
            className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 flex items-center gap-2"
          >
            <span
              className={`w-8 h-8 rounded-lg text-white flex items-center justify-center shadow-xs shrink-0 ${getToneGradientClass(
                identity.badgeTone
              )}`}
            >
              <Shield className="w-4 h-4" aria-hidden="true" />
            </span>
            <span>LabelSure</span>
          </a>
        </div>

        {/* Zone 2: Dedicated Role Navigation Links */}
        <nav
          aria-label="Primary"
          className="hidden md:flex flex-wrap items-center justify-center gap-x-3 lg:gap-x-5 gap-y-1 text-xs lg:text-[13px] font-medium text-slate-600 dark:text-slate-300 min-w-0 flex-1"
        >
          {navItems.map((item) => {
            const active = activeView === item.id && !isDetailViewOpen;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 py-1.5 ${
                  active ? getActiveNavClass(identity.badgeTone) : ''
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Language Switcher, Theme, Profile & Primary Action */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <LanguageSelector variant="header" testId="dashboard-language-select" />
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            title={theme === 'dark' ? 'Switch to light background' : 'Switch to dark background'}
            className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-semibold rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-200/70 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="w-4 h-4 text-amber-400" />
                <span className="hidden xl:inline" dir="auto">{t('lightMode')}</span>
              </>
            ) : (
              <>
                <Moon className="w-4 h-4 text-indigo-700" />
                <span className="hidden xl:inline" dir="auto">{t('darkMode')}</span>
              </>
            )}
          </button>

          {/* Single-Identity Account Menu (Sign Out only, no 4-role switcher) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setProfileMenuOpen((v) => !v)}
              className="flex items-center gap-2 p-1 sm:px-2.5 sm:py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 bg-slate-50 dark:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              aria-label="Account menu"
            >
              <div
                className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs text-white shadow-xs shrink-0 ${getToneGradientClass(
                  identity.badgeTone
                )}`}
              >
                {identity.avatarInitials}
              </div>
              <div className="hidden xl:block text-left text-xs leading-tight">
                <div className="font-bold text-slate-900 dark:text-white truncate max-w-[130px]">
                  {identity.fullName}
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 font-medium truncate max-w-[130px]">
                  {identity.portalName} · {identity.demoLoginId}
                </div>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>

            {profileMenuOpen && (
              <div className="absolute right-0 mt-2 w-72 bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 py-3 z-50 space-y-2 text-xs">
                <div className="px-4 pb-2.5 border-b border-slate-100 dark:border-slate-800 space-y-1">
                  <div className="font-bold text-slate-900 dark:text-white text-sm">
                    {identity.fullName}
                  </div>
                  <div className="text-slate-600 dark:text-slate-300 line-clamp-1">
                    {identity.designation}
                  </div>
                  <div className="text-[11px] font-mono text-slate-600 dark:text-slate-300">
                    {identity.demoLoginId} · {identity.employeeOrRegId}
                  </div>
                </div>

                <div className="px-2 space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      setIsDirectionModalOpen(true);
                      setProfileMenuOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 text-slate-700 dark:text-slate-200 font-medium transition-colors"
                  >
                    <BookOpen className="w-4 h-4 text-indigo-700 dark:text-indigo-400" />
                    <span dir="auto">{t('directionOfUseBtn')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      onLogout();
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/50 text-red-700 dark:text-red-400 font-semibold flex items-center gap-2 transition-colors"
                  >
                    <LogOut className="w-4 h-4 text-red-600 dark:text-red-400" />
                    <span dir="auto">{t('signOutBtn')}</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={primaryCta.onClick}
            className={`hidden sm:inline-flex px-4 py-2 text-xs sm:text-sm font-semibold text-white rounded-lg shadow-xs transition-colors whitespace-nowrap shrink-0 ${getPrimaryButtonClass(
              identity.badgeTone
            )}`}
          >
            {primaryCta.label}
          </button>
        </div>
      </header>

      {/* Main Workspace Canvas */}
      <div className="flex-1 flex relative">
        <aside
          className={`${
            mobileMenuOpen ? 'fixed inset-y-16 left-0 z-20 flex overflow-y-auto' : 'hidden'
          } lg:sticky lg:top-16 lg:h-[calc(100vh-4rem)] lg:overflow-y-auto lg:flex w-72 shrink-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border-r border-slate-200 dark:border-slate-800 p-5 flex-col justify-between`}
        >
          <div className="space-y-6">
            <div className="px-1">
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                {identity.portalName}
              </div>
              <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                {identity.dashboardPath}
              </div>
            </div>

            <div className="space-y-1.5">
              {navItems.map((item) => {
                const isActive = activeView === item.id && !isDetailViewOpen;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors ${
                      isActive
                        ? getSidebarActiveClass(identity.badgeTone)
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0 text-left">
                      {item.icon}
                      <span className="leading-snug break-words">{item.label}</span>
                    </span>
                    {item.badge !== undefined && item.badge !== null && (
                      <span
                        className={`font-mono tabular-nums text-sm shrink-0 ${
                          item.badgeAlert
                            ? 'font-semibold text-red-700 dark:text-red-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Authenticated Single-Role Identity Card */}
            <div className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <div className="p-3.5 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl space-y-2.5">
                <div className="flex items-center gap-2.5">
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center font-bold text-xs text-white shadow-xs shrink-0 ${getToneGradientClass(
                      identity.badgeTone
                    )}`}
                  >
                    {identity.avatarInitials}
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 dark:text-white text-xs truncate">
                      {identity.fullName}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium truncate">
                      {identity.badgeLabel}
                    </div>
                  </div>
                </div>

                <div className="text-[11px] font-mono text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 px-2.5 py-1.5 rounded border border-slate-200/80 dark:border-slate-700 break-words leading-snug">
                  {identity.demoLoginId} · {identity.employeeOrRegId}
                </div>

                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                  {accessSummary}
                </p>

                <button
                  type="button"
                  onClick={() => setIsDirectionModalOpen(true)}
                  className="w-full py-1.5 px-2 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <BookOpen className="w-3.5 h-3.5 text-indigo-700 dark:text-indigo-400" />
                  <span dir="auto">{t('directionOfUseBtn')}</span>
                </button>
              </div>

              <div className="p-3 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl">
                <LanguageSelector variant="sidebar" testId="dashboard-language-select" />
              </div>

              <button
                type="button"
                onClick={onLogout}
                className="w-full py-2 text-xs font-semibold text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 border border-red-200/70 dark:border-red-900/60 rounded-lg transition-colors flex items-center justify-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span dir="auto">{t('signOutBtn')}</span>
              </button>
            </div>
          </div>

          <div className="pt-4 mt-6 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
            <div className="font-mono text-slate-700 dark:text-slate-300">{activeVersionId}</div>
          </div>
        </aside>

        <main className="flex-1 p-5 sm:p-8 lg:p-10 min-w-0">{children}</main>
      </div>
    </div>
  );
}
