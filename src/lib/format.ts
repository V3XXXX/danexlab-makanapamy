import type { Lang } from '@/types';

/** Formats a rough MYR price estimate. Whole ringgit only; never implies verified pricing. */
export function formatMYR(min: number, max: number): string {
  const lo = Math.round(min);
  const hi = Math.round(max);
  return lo === hi ? `RM${lo}` : `RM${lo}–${hi}`;
}

export function formatDistance(meters: number, lang: Lang): string {
  if (!Number.isFinite(meters) || meters < 0) return lang === 'ms' ? 'Jarak tidak diketahui' : 'Distance unknown';
  if (meters < 1000) return `${Math.round(meters / 10) * 10} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

export function formatRelativeMinutes(timestamp: number, now: number, lang: Lang): string {
  const mins = Math.max(0, Math.round((now - timestamp) / 60000));
  if (mins < 1) return lang === 'ms' ? 'baru sahaja' : 'just now';
  if (mins < 60) return lang === 'ms' ? `${mins} min lalu` : `${mins} min ago`;
  const hours = Math.round(mins / 60);
  return lang === 'ms' ? `${hours} jam lalu` : `${hours} h ago`;
}

export function formatPercent(value: number, total: number): number {
  if (total <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((value / total) * 100)));
}

/** Deterministic pretty date for share cards, e.g. “31 Dis 2026”. */
export function formatCardDate(date: Date, lang: Lang): string {
  const monthsMs = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogo', 'Sep', 'Okt', 'Nov', 'Dis'];
  const monthsEn = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const months = lang === 'ms' ? monthsMs : monthsEn;
  return `${date.getDate()} ${months[date.getMonth()] ?? ''} ${date.getFullYear()}`;
}

export function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  return `${text.slice(0, Math.max(0, max - 1)).trimEnd()}…`;
}
