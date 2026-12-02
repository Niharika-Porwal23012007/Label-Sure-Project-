import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  getOfficialLanguageMeta,
  getTranslation,
  isValidOfficialLanguageCode,
  type OfficialLanguageCode,
  type OfficialLanguageMeta,
  type TranslationKey,
} from '../shared/i18n';

const STORAGE_KEY = 'labelsure_official_language';

function readStoredLanguage(): OfficialLanguageCode {
  if (typeof window === 'undefined') return 'en';
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (isValidOfficialLanguageCode(raw)) return raw;
  } catch {
    // ignore storage restrictions
  }
  return 'en';
}

interface LanguageContextValue {
  language: OfficialLanguageCode;
  languageMeta: OfficialLanguageMeta;
  setLanguage: (code: OfficialLanguageCode) => void;
  t: (key: TranslationKey) => string;
}

const LanguageContext = createContext<LanguageContextValue>({
  language: 'en',
  languageMeta: getOfficialLanguageMeta('en'),
  setLanguage: () => {},
  t: (key) => getTranslation('en', key),
});

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<OfficialLanguageCode>(() => readStoredLanguage());

  const setLanguage = useCallback((code: OfficialLanguageCode) => {
    setLanguageState(code);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(STORAGE_KEY, code);
      } catch {
        // ignore storage errors
      }
    }
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = language;
    }
  }, [language]);

  const value = useMemo<LanguageContextValue>(() => {
    const languageMeta = getOfficialLanguageMeta(language);
    return {
      language,
      languageMeta,
      setLanguage,
      t: (key: TranslationKey) => getTranslation(language, key),
    };
  }, [language, setLanguage]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}
