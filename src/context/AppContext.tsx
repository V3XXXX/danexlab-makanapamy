import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Food, Lang, Theme } from '@/types';
import { COPY, foodName, otherLang, t as translate, type CopyKey } from '@/lib/i18n';
import { STORAGE_KEYS, readJson, readStringSet, writeJson } from '@/lib/storage';
import { getFood } from '@/data/foods';

export interface AppContextValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  toggleLang: () => void;
  t: (key: CopyKey, params?: Record<string, string | number>) => string;
  theme: Theme;
  toggleTheme: () => void;
  favourites: string[];
  isFavourite: (id: string) => boolean;
  /** Returns true when the dish was added, false when removed. */
  toggleFavourite: (id: string) => boolean;
  passport: string[];
  hasTried: (id: string) => boolean;
  toggleTried: (id: string) => boolean;
  showToast: (message: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function initialLang(): Lang {
  const stored = readJson<unknown>(STORAGE_KEYS.lang, null);
  return stored === 'en' ? 'en' : 'ms';
}

function initialTheme(): Theme {
  const stored = readJson<unknown>(STORAGE_KEYS.theme, null);
  if (stored === 'light' || stored === 'dark') return stored;
  try {
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) return 'dark';
  } catch {
    // Ignore matchMedia failures and use the light default.
  }
  return 'light';
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang);
  const [theme, setTheme] = useState<Theme>(initialTheme);
  const [favourites, setFavourites] = useState<string[]>(() => readStringSet(STORAGE_KEYS.favourites));
  const [passport, setPassport] = useState<string[]>(() => readStringSet(STORAGE_KEYS.passport));
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const t = useCallback(
    (key: CopyKey, params?: Record<string, string | number>) => translate(lang, key, params),
    [lang],
  );

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang === 'ms' ? 'ms-MY' : 'en-MY';
    writeJson(STORAGE_KEYS.lang, lang);
  }, [lang]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    writeJson(STORAGE_KEYS.theme, theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#141613' : '#F5F2E9');
  }, [theme]);

  const setLang = useCallback((next: Lang) => setLangState(next), []);
  const toggleLang = useCallback(() => setLangState((prev) => otherLang(prev)), []);
  const toggleTheme = useCallback(() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light')), []);

  const isFavourite = useCallback((id: string) => favourites.includes(id), [favourites]);
  const hasTried = useCallback((id: string) => passport.includes(id), [passport]);

  const toggleFavourite = useCallback(
    (id: string) => {
      const exists = favourites.includes(id);
      const next = exists ? favourites.filter((item) => item !== id) : [...favourites, id];
      setFavourites(next);
      writeJson(STORAGE_KEYS.favourites, next);
      const food: Food | undefined = getFood(id);
      const name = food ? foodName(food, lang) : id;
      showToast(translate(lang, exists ? 'common.removedFav' : 'common.addedFav', { name }));
      return !exists;
    },
    [favourites, lang, showToast],
  );

  const toggleTried = useCallback(
    (id: string) => {
      const exists = passport.includes(id);
      const next = exists ? passport.filter((item) => item !== id) : [...passport, id];
      setPassport(next);
      writeJson(STORAGE_KEYS.passport, next);
      if (!exists) showToast(translate(lang, 'detail.passportAdded'));
      return !exists;
    },
    [passport, lang, showToast],
  );

  const value = useMemo<AppContextValue>(
    () => ({
      lang, setLang, toggleLang, t, theme, toggleTheme,
      favourites, isFavourite, toggleFavourite,
      passport, hasTried, toggleTried, showToast,
    }),
    [lang, setLang, toggleLang, t, theme, toggleTheme, favourites, isFavourite, toggleFavourite, passport, hasTried, toggleTried, showToast],
  );

  return (
    <AppContext.Provider value={value}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-5 z-[110] flex justify-center px-4"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        {toast ? (
          <div className="pointer-events-auto max-w-md rounded-md border-2 border-ink bg-ink px-4 py-3 text-sm font-semibold text-paper shadow-[4px_4px_0_#D4FA45]">
            {toast}
          </div>
        ) : null}
      </div>
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

export function useCopy() {
  const { lang, t } = useApp();
  return { lang, t, copy: COPY[lang] };
}
