import { describe, expect, it, vi } from 'vitest';
import {
  clearKey,
  readJson,
  readStringSet,
  removeKey,
  STORAGE_KEYS,
  STORAGE_PREFIX,
  storageKey,
  toggleInSet,
  writeJson,
} from '@/lib/storage';
import {
  formatCardDate,
  formatDistance,
  formatMYR,
  formatPercent,
  formatRelativeMinutes,
  truncate,
} from '@/lib/format';
import {
  CATEGORY_LABELS,
  COPY,
  DIETARY_LABELS,
  foodDesc,
  foodName,
  MEAL_LABELS,
  MODE_COPY,
  MOOD_LABELS,
  otherLang,
  reasonKey,
  STATE_LABELS,
  stateLabel,
  t,
  WEATHER_LABELS,
} from '@/lib/i18n';
import { CATEGORY_KEYS, DIETARY_TAGS, MEAL_KEYS, MODE_KEYS, MOOD_KEYS, STATE_KEYS, WEATHER_KEYS } from '@/data/meta';
import { FOODS, FOOD_BY_ID, FOOD_COUNT, getFood, isFallbackImage } from '@/data/foods';
import {
  buildShareText,
  canvasToBlob,
  renderShareCard,
  SHARE_CARD_HEIGHT,
  SHARE_CARD_WIDTH,
  triggerDownload,
  wrapText,
} from '@/lib/share';
import { isPwaSupported, registerAppServiceWorker } from '@/lib/pwa';

describe('versioned local storage', () => {
  it('prefixes keys and round-trips JSON', () => {
    expect(storageKey('favourites')).toBe(`${STORAGE_PREFIX}favourites`);
    expect(STORAGE_PREFIX).toBe('danex.makanapamy.v1.');
    expect(readJson('missing', { fallback: true })).toEqual({ fallback: true });
    expect(writeJson('favourites', ['nasi-lemak'])).toBe(true);
    expect(readJson<string[]>('favourites', [])).toEqual(['nasi-lemak']);
    expect(localStorage.getItem(`${STORAGE_PREFIX}favourites`)).toBe('["nasi-lemak"]');
    removeKey('favourites');
    expect(localStorage.getItem(`${STORAGE_PREFIX}favourites`)).toBeNull();
  });

  it('returns the fallback for corrupted JSON and tolerates blocked storage', () => {
    localStorage.setItem(storageKey('lang'), '{broken');
    expect(readJson('lang', 'ms')).toBe('ms');
    expect(clearKey('lang')).toBeUndefined();
    const getSpy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('storage blocked');
    });
    expect(readJson('favourites', ['safe'])).toEqual(['safe']);
    getSpy.mockRestore();
    const setSpy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    expect(writeJson('favourites', ['x'])).toBe(false);
    setSpy.mockRestore();
  });

  it('reads string sets defensively and toggles ids', () => {
    localStorage.setItem(storageKey('favourites'), JSON.stringify(['a', 'b', 'a', 3, null, 'c']));
    expect(readStringSet('favourites')).toEqual(['a', 'b', 'c']);
    localStorage.setItem(storageKey('passport'), JSON.stringify({ not: 'an array' }));
    expect(readStringSet('passport')).toEqual([]);
    expect(toggleInSet('passport', 'nasi-lemak')).toEqual(['nasi-lemak']);
    expect(toggleInSet('passport', 'teh-tarik')).toEqual(['nasi-lemak', 'teh-tarik']);
    expect(toggleInSet('passport', 'nasi-lemak')).toEqual(['teh-tarik']);
    expect(readStringSet('passport')).toEqual(['teh-tarik']);
  });

  it('declares every expected key', () => {
    for (const key of ['lang', 'theme', 'favourites', 'passport', 'weatherLastCity', 'mapLastArea', 'installDismissed']) {
      expect(STORAGE_KEYS).toHaveProperty(key);
    }
  });
});

describe('format helpers', () => {
  it('formats rough MYR price estimates without false precision', () => {
    expect(formatMYR(5, 5)).toBe('RM5');
    expect(formatMYR(5.4, 5.4)).toBe('RM5');
    expect(formatMYR(6, 12)).toBe('RM6–12');
    expect(formatMYR(2.6, 4.2)).toBe('RM3–4');
  });

  it('formats distances in metres and kilometres', () => {
    expect(formatDistance(0, 'ms')).toBe('0 m');
    expect(formatDistance(123, 'ms')).toBe('120 m');
    expect(formatDistance(999, 'en')).toBe('1000 m');
    expect(formatDistance(1000, 'ms')).toBe('1.0 km');
    expect(formatDistance(2540, 'en')).toBe('2.5 km');
    expect(formatDistance(Number.NaN, 'ms')).toBe('Jarak tidak diketahui');
    expect(formatDistance(-3, 'en')).toBe('Distance unknown');
  });

  it('formats relative minutes and clamps future timestamps', () => {
    const now = 1_000_000_000;
    expect(formatRelativeMinutes(now + 5_000, now, 'ms')).toBe('baru sahaja');
    expect(formatRelativeMinutes(now, now, 'en')).toBe('just now');
    expect(formatRelativeMinutes(now - 12 * 60_000, now, 'ms')).toBe('12 min lalu');
    expect(formatRelativeMinutes(now - 59 * 60_000, now, 'en')).toBe('59 min ago');
    expect(formatRelativeMinutes(now - 90 * 60_000, now, 'ms')).toBe('2 jam lalu');
    expect(formatRelativeMinutes(now - 3 * 3_600_000, now, 'en')).toBe('3 h ago');
  });

  it('formats percentages safely', () => {
    expect(formatPercent(0, 0)).toBe(0);
    expect(formatPercent(1, 3)).toBe(33);
    expect(formatPercent(2, 3)).toBe(67);
    expect(formatPercent(5, 4)).toBe(100);
    expect(formatPercent(-1, 4)).toBe(0);
  });

  it('formats share-card dates in Malay and English', () => {
    const date = new Date(2026, 11, 31);
    expect(formatCardDate(date, 'ms')).toBe('31 Dis 2026');
    expect(formatCardDate(date, 'en')).toBe('31 Dec 2026');
    expect(formatCardDate(new Date(2026, 7, 15), 'ms')).toBe('15 Ogo 2026');
    expect(formatCardDate(new Date(2026, 7, 15), 'en')).toBe('15 Aug 2026');
  });

  it('truncates with an ellipsis and trims trailing spaces', () => {
    expect(truncate('short', 10)).toBe('short');
    expect(truncate('abcdefghij', 10)).toBe('abcdefghij');
    expect(truncate('abcdefghijk', 10)).toBe('abcdefghi…');
    expect(truncate('hello world', 7)).toBe('hello…');
    expect(truncate('hello world again', 8)).toBe('hello w…');
    expect(truncate('abc', 1)).toBe('…');
  });
});

describe('bilingual copy', () => {
  const msKeys = Object.keys(COPY.ms).sort();
  const enKeys = Object.keys(COPY.en).sort();

  it('has identical key sets in Malay and English', () => {
    expect(msKeys).toEqual(enKeys);
    expect(msKeys.length).toBeGreaterThan(300);
  });

  it('has no empty strings or untranslated keys', () => {
    for (const lang of ['ms', 'en'] as const) {
      for (const [key, value] of Object.entries(COPY[lang])) {
        expect(value.trim(), `${lang}:${key}`).not.toBe('');
        expect(value, `${lang}:${key}`).not.toBe(key);
      }
    }
  });

  it('keeps interpolation placeholders in sync between languages', () => {
    const placeholders = (value: string) => [...value.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
    for (const key of msKeys as Array<keyof typeof COPY.ms>) {
      expect(placeholders(COPY.en[key]), `placeholders for ${key}`).toEqual(placeholders(COPY.ms[key]));
    }
  });

  it('interpolates parameters and leaves unknown placeholders intact', () => {
    expect(t('ms', 'fav.count', { count: 3 })).toBe('3 hidangan disimpan');
    expect(t('en', 'fav.count', { count: 3 })).toBe('3 dishes saved');
    expect(t('en', 'fav.count', { count: 1 })).toContain('1');
    expect(t('en', 'result.empty.body')).toContain('{count}');
    expect(t('en', 'result.empty.body', {})).toContain('{count}');
    expect(t('en', 'fav.count')).toBe(COPY.en['fav.count']);
  });

  it('maps reason codes to localised keys and falls back safely', () => {
    expect(reasonKey('modeHujan')).toBe('result.reasons.modeHujan');
    expect(reasonKey('budgetFit')).toBe('result.reasons.budgetFit');
    expect(reasonKey('somethingUnknown')).toBe('result.reasons.balancedPick');
    for (const reason of ['modePokai', 'modeStudent', 'modeBaruGaji', 'modeHujan', 'modeDiet', 'modeCuaca', 'modeGeneric', 'budgetFit', 'mealMatch', 'stateMatch', 'moodMatch', 'categoryMatch', 'dietMatch', 'weatherMatch', 'balancedPick']) {
      expect(COPY.en[reasonKey(reason)]).toBeTruthy();
      expect(COPY.ms[reasonKey(reason)]).toBeTruthy();
    }
  });

  it('switches languages and labels every catalogue key', () => {
    expect(otherLang('ms')).toBe('en');
    expect(otherLang('en')).toBe('ms');
    for (const state of [...STATE_KEYS, 'nationwide' as const]) {
      expect(stateLabel(state, 'ms')).toBeTruthy();
      expect(stateLabel(state, 'en')).toBeTruthy();
      expect(STATE_LABELS[state].ms).toBeTruthy();
    }
    expect(stateLabel('pulau_pinang', 'en')).toBe('Penang');
    expect(stateLabel('pulau_pinang', 'ms')).toBe('Pulau Pinang');
    for (const key of CATEGORY_KEYS) expect(CATEGORY_LABELS[key].ms && CATEGORY_LABELS[key].en).toBeTruthy();
    for (const key of MEAL_KEYS) expect(MEAL_LABELS[key].ms && MEAL_LABELS[key].en).toBeTruthy();
    for (const key of MOOD_KEYS) expect(MOOD_LABELS[key].ms && MOOD_LABELS[key].en).toBeTruthy();
    for (const key of WEATHER_KEYS) expect(WEATHER_LABELS[key].ms && WEATHER_LABELS[key].en).toBeTruthy();
    for (const key of DIETARY_TAGS) expect(DIETARY_LABELS[key].ms && DIETARY_LABELS[key].en).toBeTruthy();
    for (const mode of MODE_KEYS) {
      for (const field of ['title', 'tagline', 'desc', 'rule'] as const) {
        expect(MODE_COPY.ms[mode][field]).toBeTruthy();
        expect(MODE_COPY.en[mode][field]).toBeTruthy();
      }
    }
  });

  it('picks the right language fields for a dish', () => {
    const food = FOODS[0]!;
    expect(foodName(food, 'ms')).toBe(food.nameMs);
    expect(foodName(food, 'en')).toBe(food.nameEn);
    expect(foodDesc(food, 'ms')).toBe(food.descMs);
    expect(foodDesc(food, 'en')).toBe(food.descEn);
    expect(otherLang('en')).toBe('ms');
  });
});

describe('catalogue accessors', () => {
  it('indexes every dish by id and detects fallbacks', () => {
    expect(FOOD_BY_ID.size).toBe(FOOD_COUNT);
    expect(getFood('nasi-lemak')).toBeDefined();
    expect(getFood('does-not-exist')).toBeUndefined();
    for (const food of FOODS) {
      expect(FOOD_BY_ID.get(food.id)).toBe(food);
      expect(isFallbackImage(food)).toBe(food.image === 'food/fallback.svg');
    }
  });
});

describe('share helpers', () => {
  const fakeCtx = { measureText: (text: string) => ({ width: text.length * 10 }) } as unknown as CanvasRenderingContext2D;

  it('wraps text into lines and ellipsizes overflow', () => {
    expect(wrapText(fakeCtx, 'one two', 100, 3)).toEqual(['one two']);
    expect(wrapText(fakeCtx, 'one two three four five', 70, 2)).toEqual(['one two', 'three…']);
    expect(wrapText(fakeCtx, 'one two three', 70, 3)).toEqual(['one two', 'three']);
    expect(wrapText(fakeCtx, '   ', 100, 2)).toEqual([]);
    expect(wrapText(fakeCtx, 'supercalifragilistic', 30, 2)).toEqual(['supercalifragilistic']);
  });

  it('fills share text templates without leaving known placeholders', () => {
    const text = buildShareText({
      foodName: 'Nasi Lemak',
      priceLabel: 'RM5–9',
      reason: 'Sebab hujan.',
      url: 'https://example.test/#/',
      template: '{name} ({price}) — {reason} {url} · {name}',
    });
    expect(text).toBe('Nasi Lemak (RM5–9) — Sebab hujan. https://example.test/#/ · Nasi Lemak');
    expect(text).not.toContain('{');
  });

  it('exposes 1080×1350 share card dimensions', () => {
    expect(SHARE_CARD_WIDTH).toBe(1080);
    expect(SHARE_CARD_HEIGHT).toBe(1350);
  });

  it('renders the complete card on a canvas and falls back when the photo fails', async () => {
    let mode: 'load' | 'fail' = 'load';
    class FakeImage {
      naturalWidth = 960;
      naturalHeight = 720;
      decoding = '';
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_value: string) {
        queueMicrotask(() => {
          if (mode === 'load') this.onload?.();
          else this.onerror?.();
        });
      }
    }
    vi.stubGlobal('Image', FakeImage as unknown as typeof Image);
    const options = {
      foodName: 'Nasi Lemak',
      priceLabel: 'RM5–9',
      stateLabel: 'Seluruh Malaysia',
      modeLabel: 'MakanApaMY',
      tagline: 'Solving Malaysia’s most unnecessary national crisis.',
      dateLabel: '31 Dis 2026',
      imageUrl: 'food/nasi-lemak.webp',
      fallbackUrl: 'food/fallback.svg',
      label: 'Cadangan hari ini',
      estimateLabel: 'Anggaran',
      footer: '@danexlab · #MakanApaMY',
    };
    const canvas = await renderShareCard(options);
    expect(canvas.width).toBe(1080);
    expect(canvas.height).toBe(1350);
    mode = 'fail';
    const fallbackCanvas = await renderShareCard({ ...options, foodName: 'Hidangan Tanpa Foto' });
    expect(fallbackCanvas.width).toBe(1080);
  });

  it('resolves canvas blobs and rejects when export fails', async () => {
    const blob = new Blob(['png'], { type: 'image/png' });
    const okCanvas = { toBlob: (callback: (value: Blob | null) => void, type?: string) => callback(type === 'image/png' ? blob : null) } as unknown as HTMLCanvasElement;
    await expect(canvasToBlob(okCanvas)).resolves.toBe(blob);
    const badCanvas = { toBlob: (callback: (value: Blob | null) => void) => callback(null) } as unknown as HTMLCanvasElement;
    await expect(canvasToBlob(badCanvas)).rejects.toThrow('Canvas export failed');
  });

  it('triggers a download link and revokes the object URL', () => {
    const originalCreate = URL.createObjectURL;
    const originalRevoke = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn(() => 'blob:mock');
    URL.revokeObjectURL = vi.fn();
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    try {
      triggerDownload(new Blob(['png'], { type: 'image/png' }), 'makanapamy-test.png');
      expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
      expect(clickSpy).toHaveBeenCalledTimes(1);
      expect(document.querySelector('a[download="makanapamy-test.png"]')).toBeNull();
    } finally {
      URL.createObjectURL = originalCreate;
      URL.revokeObjectURL = originalRevoke;
      clickSpy.mockRestore();
    }
  });
});

describe('PWA registration guards', () => {
  it('is a safe no-op in environments without a service worker or production build', async () => {
    expect(isPwaSupported()).toBe(false);
    await expect(registerAppServiceWorker({ onUpdateReady: vi.fn() })).resolves.toBeNull();
  });
});
