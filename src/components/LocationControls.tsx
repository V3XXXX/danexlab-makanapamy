import { useId, useMemo, useState } from 'react';
import { Info, LoaderCircle, LocateFixed, MapPin, X } from 'lucide-react';
import type { StateKey } from '@/types';
import { useApp } from '@/context/AppContext';
import { STATE_KEYS } from '@/data/meta';
import { MANUAL_LOCATIONS, findManualLocation } from '@/data/locations';
import { STATE_LABELS } from '@/lib/i18n';
import {
  locateCoarsely, locationErrorCopyKey, manualToSaved, nearestManualLocation, reverseGeocode,
  type LocationErrorCode, type PreciseCoords, type SavedLocation,
} from '@/lib/location';

interface LocationControlsProps {
  current: SavedLocation | null;
  /** `precise` is provided only for a fresh GPS fix and must stay in memory, never in storage. */
  onLocation: (next: SavedLocation | null, precise?: PreciseCoords | null) => void;
  /** Prefix for data-testid attributes. */
  testIdPrefix?: string;
  /** Show the "continue without location" clear action. */
  allowClear?: boolean;
}

/**
 * Shared location picker. Browser geolocation is requested ONLY inside the button click handler;
 * manual selection uses a local town list; reverse geocoding runs only after a successful GPS fix.
 */
export function LocationControls({ current, onLocation, testIdPrefix = 'location', allowClear = true }: LocationControlsProps) {
  const { t, lang } = useApp();
  const selectId = useId();
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<LocationErrorCode | null>(null);
  const [manualId, setManualId] = useState(current?.locationId ?? '');

  const grouped = useMemo(() => {
    return STATE_KEYS.map((state) => ({
      state,
      label: STATE_LABELS[state][lang],
      towns: MANUAL_LOCATIONS.filter((location) => location.state === state).sort((a, b) => a.name.localeCompare(b.name)),
    })).filter((group) => group.towns.length > 0);
  }, [lang]);

  const requestGps = async () => {
    setLocating(true);
    setError(null);
    try {
      const fix = await locateCoarsely();
      // Reverse geocoding is an explicit follow-up to the user's locate action; failure falls back locally.
      const geo = await reverseGeocode(fix.lat, fix.lon);
      const nearest = nearestManualLocation(fix.lat, fix.lon);
      const nearTown = nearest.distanceM <= 30_000 ? nearest.location : null;
      const label = geo?.label ?? nearTown?.name ?? t('ob.gpsFallback');
      const state: StateKey | undefined = geo?.state ?? nearTown?.state;
      onLocation({
        source: 'gps',
        label,
        lat: fix.lat,
        lon: fix.lon,
        ...(state ? { state } : {}),
        accuracyM: fix.accuracyM,
        savedAt: Date.now(),
      }, fix.precise);
      setManualId('');
    } catch (err) {
      const code = (err && typeof err === 'object' && 'code' in err ? (err as { code?: LocationErrorCode }).code : undefined) ?? 'unavailable';
      setError(code);
    } finally {
      setLocating(false);
    }
  };

  const chooseManual = (id: string) => {
    setManualId(id);
    setError(null);
    const found = findManualLocation(id);
    if (found) onLocation(manualToSaved(found), null);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <button
          type="button"
          className="btn btn-lime justify-center"
          onClick={() => void requestGps()}
          disabled={locating}
          data-testid={`${testIdPrefix}-gps`}
        >
          {locating ? (
            <LoaderCircle size={18} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
          ) : (
            <LocateFixed size={18} aria-hidden="true" />
          )}
          {locating ? t('ob.locating') : t('ob.useGps')}
        </button>
        {allowClear ? (
          <button
            type="button"
            className="btn btn-ghost justify-center"
            onClick={() => {
              setManualId('');
              setError(null);
              onLocation(null, null);
            }}
            data-testid={`${testIdPrefix}-clear`}
          >
            <X size={16} aria-hidden="true" />
            {t('ob.skipLocation')}
          </button>
        ) : null}
      </div>
      <p className="text-xs leading-relaxed text-[var(--c-muted)]">{t('ob.gpsHint')}</p>

      {error ? (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-lg border-2 border-[var(--c-line)] bg-[var(--c-surface-2)] px-3 py-2.5 text-sm font-medium leading-snug"
          data-testid={`${testIdPrefix}-error`}
          data-error={error}
        >
          <Info size={16} className="mt-0.5 shrink-0 text-[var(--c-hot-text)]" aria-hidden="true" />
          {t(locationErrorCopyKey(error))}
        </p>
      ) : null}

      <div>
        <label htmlFor={selectId} className="label-mono mb-1.5 block">{t('ob.manualLabel')}</label>
        <select
          id={selectId}
          className="field"
          value={manualId}
          onChange={(event) => chooseManual(event.target.value)}
          data-testid={`${testIdPrefix}-manual`}
        >
          <option value="">{t('h2.chooseArea')}</option>
          {grouped.map((group) => (
            <optgroup key={group.state} label={group.label}>
              {group.towns.map((town) => (
                <option key={town.id} value={town.id}>{town.name}</option>
              ))}
            </optgroup>
          ))}
        </select>
        <p className="mt-1.5 flex items-start gap-1.5 text-xs leading-relaxed text-[var(--c-muted)]">
          <MapPin size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
          {t('ob.manualNote')}
        </p>
      </div>

      {current ? (
        <p className="rounded-lg border-2 border-[var(--c-line)] bg-[var(--c-surface-2)] px-3 py-2 text-sm" data-testid={`${testIdPrefix}-current`}>
          <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--c-muted)]">
            {current.source === 'gps' ? t('ob.gpsFallback') : t('ob.manualTitle')}
          </span>
          <br />
          <strong>{current.label}</strong>
        </p>
      ) : null}
    </div>
  );
}
