export const STORAGE_PREFIX = 'danex.makanapamy.v1.';

export const STORAGE_KEYS = {
  lang: 'lang',
  theme: 'theme',
  favourites: 'favourites',
  passport: 'passport',
  lastExcluded: 'lastExcluded',
  weatherLastCity: 'weather.lastCity',
  mapLastArea: 'map.lastArea',
  installDismissed: 'install.dismissed',
  onboarding: 'onboarding.v2',
  location: 'location.v2',
  dietaryPreference: 'dietaryPreference.v2',
  allowReportedHalal: 'allowReportedHalal.v2',
  savedPlaces: 'savedPlaces.v2',
  reverseGeocode: 'geocode.reverse',
} as const;

export function storageKey(key: string): string {
  return `${STORAGE_PREFIX}${key}`;
}

function getStorage(): Storage | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readJson<T>(key: string, fallback: T): T {
  const store = getStorage();
  if (!store) return fallback;
  try {
    const raw = store.getItem(storageKey(key));
    if (raw == null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeJson(key: string, value: unknown): boolean {
  const store = getStorage();
  if (!store) return false;
  try {
    store.setItem(storageKey(key), JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function removeKey(key: string): void {
  const store = getStorage();
  if (!store) return;
  try {
    store.removeItem(storageKey(key));
  } catch {
    // Storage can be unavailable in private modes; preferences simply won't persist.
  }
}

/** Reads a string array of IDs defensively (drops non-strings and duplicates). */
export function readStringSet(key: string): string[] {
  const raw = readJson<unknown>(key, []);
  if (!Array.isArray(raw)) return [];
  return [...new Set(raw.filter((item): item is string => typeof item === 'string'))];
}

export function toggleInSet(key: string, id: string): string[] {
  const current = readStringSet(key);
  const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
  writeJson(key, next);
  return next;
}

export function clearKey(key: string): void {
  removeKey(key);
}
