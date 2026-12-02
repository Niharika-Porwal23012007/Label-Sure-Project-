import { Languages } from 'lucide-react';
import {
  isValidOfficialLanguageCode,
  OFFICIAL_INDIAN_LANGUAGES,
} from '../shared/i18n';
import { useLanguage } from '../utils/languageContext';

interface LanguageSelectorProps {
  variant?: 'header' | 'sidebar';
  testId?: string;
}

export function LanguageSelector({
  variant = 'header',
  testId = 'dashboard-language-select',
}: LanguageSelectorProps) {
  const { language, setLanguage, t } = useLanguage();

  return (
    <div
      className={
        variant === 'sidebar'
          ? 'space-y-1.5'
          : 'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-indigo-50/90 dark:bg-slate-800 border border-indigo-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 shrink-0'
      }
    >
      {variant === 'sidebar' ? (
        <label
          htmlFor={`${testId}-sidebar`}
          className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300"
        >
          <Languages className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
          <span>{t('dashboardLanguageLabel')}</span>
        </label>
      ) : (
        <Languages
          className="w-4 h-4 text-indigo-700 dark:text-indigo-400 shrink-0"
          aria-hidden="true"
        />
      )}
      <select
        id={variant === 'sidebar' ? `${testId}-sidebar` : testId}
        data-testid={variant === 'header' ? testId : `${testId}-sidebar`}
        aria-label={t('dashboardLanguageLabel')}
        value={language}
        onChange={(e) => {
          const val = e.target.value;
          if (isValidOfficialLanguageCode(val)) {
            setLanguage(val);
          }
        }}
        className={
          variant === 'sidebar'
            ? 'w-full px-2.5 py-2 text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-600'
            : 'bg-transparent text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none cursor-pointer max-w-[88px] sm:max-w-[135px]'
        }
      >
        {OFFICIAL_INDIAN_LANGUAGES.map((lang) => (
          <option
            key={lang.code}
            value={lang.code}
            className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
          >
            {lang.nativeName === lang.englishName
              ? lang.englishName
              : `${lang.nativeName} (${lang.englishName})`}
          </option>
        ))}
      </select>
    </div>
  );
}
