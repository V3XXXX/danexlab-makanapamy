import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { DietaryPreference, Food, Lang, SavedEstablishment, Theme } from '@/types';
import { COPY, foodName, otherLang, t as translate, type CopyKey } from '@/lib/i18n';
import { STORAGE_KEYS, readJson, readStringSet, writeJson } from '@/lib/storage';
import { getFood } from '@/data/foods';
import { readSavedLocation, writeSavedLocation, type PreciseCoords, type SavedLocation } from '@/lib/location';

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
  /** True once the user has completed (or explicitly skipped) location + dietary onboarding. */
  onboardingComplete: boolean;
  location: SavedLocation | null;
  /**
   * Precise GPS coordinates kept in memory only (never persisted or sent) after an explicit
   * locate action, used solely for approximate nearby distance calculations.
   */
  preciseCoords: PreciseCoords | null;
  dietaryPreference: DietaryPreference;
  allowReportedHalal: boolean;
  savedPlaces: SavedEstablishment[];
  completeOnboarding: (
    location: SavedLocation | null,
    preference: DietaryPreference,
    allowReportedHalal: boolean,
    preciseCoords?: PreciseCoords | null,
  ) => void;
  setLocation: (location: SavedLocation | null, preciseCoords?: PreciseCoords | null) => void;
  setDietaryPreference: (preference: DietaryPreference) => void;
  setAllowReportedHalal: (allow: boolean) => void;
  toggleSavedPlace: (place: SavedEstablishment) => boolean;
  resetOnboarding: () => void;
  clearSavedFoods: () => void;
  clearSavedPlaces: () => void;
}

function readDietaryPreference(): DietaryPreference {
  const raw = readJson<unknown>(STORAGE_KEYS.dietaryPreference, 'all');
  return raw === 'halal' || raw === 'non_halal' ? raw : 'all';
}

function readOnboardingComplete(): boolean {
  const raw = readJson<unknown>(STORAGE_KEYS.onboarding, null);
  return Boolean(raw && typeof raw === 'object' && (raw as { completed?: unknown }).completed === true);
}

function readSavedPlaces(): SavedEstablishment[] {
  const raw = readJson<unknown>(STORAGE_KEYS.savedPlaces, []);
  if (!Array.isArray(raw)) return [];
  return raw.filter((item): item is SavedEstablishment => Boolean(
    item && typeof item === 'object'
    && typeof (item as SavedEstablishment).id === 'string'
    && typeof (item as SavedEstablishment).name === 'string'
    && typeof (item as SavedEstablishment).lat === 'number'
    && typeof (item as SavedEstablishment).lon === 'number',
  ));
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
  const [onboardingComplete, setOnboardingComplete] = useState<boolean>(readOnboardingComplete);
  const [location, setLocationState] = useState<SavedLocation | null>(readSavedLocation);
  // Deliberately not initialised from storage: precise coordinates only live for this session.
  const [preciseCoords, setPreciseCoordsState] = useState<PreciseCoords | null>(null);
  const [dietaryPreference, setDietaryPreferenceState] = useState<DietaryPreference>(readDietaryPreference);
  const [allowReportedHalal, setAllowReportedHalalState] = useState<boolean>(() => readJson<unknown>(STORAGE_KEYS.allowReportedHalal, false) === true);
  const [savedPlaces, setSavedPlaces] = useState<SavedEstablishment[]>(readSavedPlaces);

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

  const setLocation = useCallback((next: SavedLocation | null, precise: PreciseCoords | null = null) => {
    setLocationState(next);
    writeSavedLocation(next);
    setPreciseCoordsState(next && next.source === 'gps' ? precise : null);
  }, []);

  const setDietaryPreference = useCallback((next: DietaryPreference) => {
    setDietaryPreferenceState(next);
    writeJson(STORAGE_KEYS.dietaryPreference, next);
  }, []);

  const setAllowReportedHalal = useCallback((allow: boolean) => {
    setAllowReportedHalalState(allow);
    writeJson(STORAGE_KEYS.allowReportedHalal, allow);
  }, []);

  const completeOnboarding = useCallback((
    nextLocation: SavedLocation | null,
    preference: DietaryPreference,
    allowReported: boolean,
    precise: PreciseCoords | null = null,
  ) => {
    writeJson(STORAGE_KEYS.onboarding, { completed: true, version: 2, completedAt: Date.now() });
    setLocation(nextLocation, precise);
    setDietaryPreference(preference);
    setAllowReportedHalal(allowReported);
    setOnboardingComplete(true);
  }, [setAllowReportedHalal, setDietaryPreference, setLocation]);

  const toggleSavedPlace = useCallback((place: SavedEstablishment) => {
    const exists = savedPlaces.some((item) => item.id === place.id);
    const next = exists ? savedPlaces.filter((item) => item.id !== place.id) : [...savedPlaces, place];
    setSavedPlaces(next);
    writeJson(STORAGE_KEYS.savedPlaces, next);
    showToast(exists ? `${place.name} dibuang.` : `${place.name} disimpan.`);
    return !exists;
  }, [savedPlaces, showToast]);

  const resetOnboarding = useCallback(() => {
    writeJson(STORAGE_KEYS.onboarding, null);
    writeJson(STORAGE_KEYS.dietaryPreference, 'all');
    writeJson(STORAGE_KEYS.allowReportedHalal, false);
    writeSavedLocation(null);
    setOnboardingComplete(false);
    setLocationState(null);
    setPreciseCoordsState(null);
    setDietaryPreferenceState('all');
    setAllowReportedHalalState(false);
  }, []);

  const clearSavedFoods = useCallback(() => {
    setFavourites([]);
    setPassport([]);
    writeJson(STORAGE_KEYS.favourites, []);
    writeJson(STORAGE_KEYS.passport, []);
  }, []);

  const clearSavedPlaces = useCallback(() => {
    setSavedPlaces([]);
    writeJson(STORAGE_KEYS.savedPlaces, []);
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({
      lang, setLang, toggleLang, t, theme, toggleTheme,
      favourites, isFavourite, toggleFavourite,
      passport, hasTried, toggleTried, showToast,
      onboardingComplete, location, preciseCoords, dietaryPreference, allowReportedHalal, savedPlaces,
      completeOnboarding, setLocation, setDietaryPreference, setAllowReportedHalal, toggleSavedPlace,
      resetOnboarding, clearSavedFoods, clearSavedPlaces,
    }),
    [
      lang, setLang, toggleLang, t, theme, toggleTheme, favourites, isFavourite, toggleFavourite,
      passport, hasTried, toggleTried, showToast, onboardingComplete, location, preciseCoords, dietaryPreference,
      allowReportedHalal, savedPlaces, completeOnboarding, setLocation, setDietaryPreference,
      setAllowReportedHalal, toggleSavedPlace, resetOnboarding, clearSavedFoods, clearSavedPlaces,
    ],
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
