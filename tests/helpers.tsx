import type { ReactElement } from 'react';
import { render, type RenderResult } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AppProvider } from '@/context/AppContext';
import { STORAGE_KEYS, storageKey } from '@/lib/storage';

export interface MockResponseInit {
  ok?: boolean;
  status?: number;
}

/** Minimal Response-like object for fetch stubs. */
export function mockResponse(data: unknown, init: MockResponseInit = {}): Response {
  const ok = init.ok ?? true;
  return {
    ok,
    status: init.status ?? (ok ? 200 : 500),
    json: async () => data,
    text: async () => JSON.stringify(data),
  } as unknown as Response;
}

/** A live Open-Meteo payload. Default: rain at 27°C (kind "hujan"). */
export function openMeteoPayload(overrides: { temperature?: number; code?: number; humidity?: number } = {}) {
  return {
    current: {
      temperature_2m: overrides.temperature ?? 27,
      apparent_temperature: (overrides.temperature ?? 27) + 1,
      relative_humidity_2m: overrides.humidity ?? 88,
      weather_code: overrides.code ?? 63,
      precipitation: 2.4,
      wind_speed_10m: 6,
    },
  };
}

/** A small Overpass payload with two food places around Kuala Lumpur. */
export function overpassPayload() {
  return {
    elements: [
      {
        type: 'node',
        id: 101,
        lat: 3.14,
        lon: 101.687,
        tags: { name: 'Warung Nasi Lemak Ali', amenity: 'restaurant', cuisine: 'malaysian', 'addr:street': 'Jalan Contoh' },
      },
      {
        type: 'node',
        id: 102,
        lat: 3.142,
        lon: 101.69,
        tags: { name: 'Kopi Corner', amenity: 'cafe', opening_hours: 'Mo-Su 08:00-22:00' },
      },
    ],
  };
}

export function seedStorage(values: Record<string, unknown>): void {
  for (const [key, value] of Object.entries(values)) {
    localStorage.setItem(storageKey(key), JSON.stringify(value));
  }
}

export function readStored<T>(key: string): T | null {
  const raw = localStorage.getItem(storageKey(key));
  return raw == null ? null : (JSON.parse(raw) as T);
}

/** Render one page inside the real AppProvider and a MemoryRouter at `route`. */
export function renderPage(ui: ReactElement, options: { route?: string; path?: string } = {}): RenderResult {
  const route = options.route ?? '/';
  const path = options.path ?? '*';
  return render(
    <AppProvider>
      <MemoryRouter initialEntries={[route]}>
        <Routes>
          <Route path={path} element={ui} />
        </Routes>
      </MemoryRouter>
    </AppProvider>,
  );
}

/** Render a component that only needs providers and a router, no route table. */
export function renderWithProviders(ui: ReactElement, options: { route?: string } = {}): RenderResult {
  return render(
    <AppProvider>
      <MemoryRouter initialEntries={[options.route ?? '/']}>{ui}</MemoryRouter>
    </AppProvider>,
  );
}

export function seedLanguage(lang: 'ms' | 'en'): void {
  seedStorage({ [STORAGE_KEYS.lang]: lang });
}

export const SAMPLE_LOCATION = {
  source: 'manual' as const,
  label: 'Kuala Lumpur',
  lat: 3.14,
  lon: 101.69,
  state: 'kuala_lumpur' as const,
  locationId: 'kuala-lumpur',
  savedAt: 1_700_000_000_000,
};

/** Seed a completed v0.2 onboarding so full-app tests bypass the first-visit flow. */
export function seedOnboarding(options: {
  location?: typeof SAMPLE_LOCATION | null;
  preference?: 'halal' | 'non_halal' | 'all';
  allowReportedHalal?: boolean;
} = {}): void {
  seedStorage({
    [STORAGE_KEYS.onboarding]: { completed: true, version: 2, completedAt: 1_700_000_000_000 },
    [STORAGE_KEYS.dietaryPreference]: options.preference ?? 'all',
    [STORAGE_KEYS.allowReportedHalal]: options.allowReportedHalal ?? false,
    ...(options.location ? { [STORAGE_KEYS.location]: options.location } : {}),
  });
}
