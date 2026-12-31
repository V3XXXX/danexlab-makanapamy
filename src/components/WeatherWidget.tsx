import { useCallback, useEffect, useRef, useState } from 'react';
import { CloudRain, LocateFixed, MapPin, RefreshCw, Snowflake, Sun, LoaderCircle } from 'lucide-react';
import type { WeatherKind } from '@/types';
import { useApp } from '@/context/AppContext';
import { STORAGE_KEYS, readJson, writeJson } from '@/lib/storage';
import { CITY_PRESETS, getCityPreset } from '@/data/places-presets';
import {
  fetchWeatherAt, fetchWeatherForCity, geolocationErrorCode, manualWeather, requestGeolocation,
  WeatherUnavailableError, type WeatherSnapshot,
} from '@/lib/weather';
import { WEATHER_LABELS } from '@/lib/i18n';

export function WeatherIcon({ kind, size = 24, className = '' }: { kind: WeatherKind; size?: number; className?: string }) {
  if (kind === 'hujan') return <CloudRain size={size} className={className} aria-hidden="true" />;
  if (kind === 'sejuk') return <Snowflake size={size} className={className} aria-hidden="true" />;
  return <Sun size={size} className={className} aria-hidden="true" />;
}

interface WeatherWidgetProps {
  /** Called whenever a live, cached, or manual weather kind becomes active (or null on failure). */
  onWeatherChange: (kind: WeatherKind | null) => void;
}

export function WeatherWidget({ onWeatherChange }: WeatherWidgetProps) {
  const { t, lang } = useApp();
  const initialCity = readJson<string>(STORAGE_KEYS.weatherLastCity, 'kuala-lumpur');
  const [cityId, setCityId] = useState<string>(() => (CITY_PRESETS.some((c) => c.id === initialCity) ? initialCity : 'kuala-lumpur'));
  const [snapshot, setSnapshot] = useState<WeatherSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [locating, setLocating] = useState(false);
  const [geoMessage, setGeoMessage] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const requestId = useRef(0);

  useEffect(() => {
    let cancelled = false;
    const id = ++requestId.current;
    const run = async () => {
      setLoading(true);
      setError(false);
      try {
        const next = await fetchWeatherForCity(cityId);
        if (cancelled || requestId.current !== id) return;
        setSnapshot(next);
        setError(false);
        setLoading(false);
        writeJson(STORAGE_KEYS.weatherLastCity, cityId);
        onWeatherChange(next.kind);
      } catch {
        if (cancelled || requestId.current !== id) return;
        setSnapshot(null);
        setError(true);
        setLoading(false);
        onWeatherChange(null);
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [cityId, reloadToken, onWeatherChange]);

  const refresh = useCallback(() => {
    setReloadToken((n) => n + 1);
  }, []);

  const chooseManual = (kind: WeatherKind) => {
    requestId.current += 1;
    const snap = manualWeather(kind);
    setSnapshot(snap);
    setError(false);
    setLoading(false);
    setLocating(false);
    setGeoMessage(null);
    onWeatherChange(kind);
  };

  const onCityChange = (value: string) => {
    setGeoMessage(null);
    setCityId(value);
  };

  const locateMe = async () => {
    const id = requestId.current + 1;
    requestId.current = id;
    setLocating(true);
    setGeoMessage(null);
    try {
      const position = await requestGeolocation();
      if (requestId.current !== id) return;
      const next = await fetchWeatherAt(position.coords.latitude, position.coords.longitude, 'my-location', { force: true });
      if (requestId.current !== id) return;
      setSnapshot(next);
      setError(false);
      setLoading(false);
      onWeatherChange(next.kind);
    } catch (err) {
      if (requestId.current !== id) return;
      setLoading(false);
      setLocating(false);
      if (err instanceof WeatherUnavailableError) {
        setError(true);
        setSnapshot(null);
        onWeatherChange(null);
      } else {
        const code = geolocationErrorCode(err);
        setGeoMessage(t(code === 1 ? 'weather.locationDenied' : 'weather.locationUnavailable'));
      }
      return;
    }
    setLocating(false);
  };

  const isManual = snapshot?.source === 'manual';
  const placeName = snapshot
    ? snapshot.source === 'manual'
      ? t('weather.sourceManual')
      : snapshot.placeId === 'my-location'
        ? t('map.currentLocation')
        : t(getCityPreset(snapshot.placeId).nameKey)
    : '';
  const sourceLabel = snapshot
    ? snapshot.source === 'live'
      ? t('weather.sourceLive')
      : snapshot.source === 'cache'
        ? t('weather.sourceCache')
        : t('weather.sourceManual')
    : '';

  return (
    <section className="card overflow-hidden" aria-labelledby="weather-title" data-testid="weather-widget">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-[var(--c-line)] px-5 pb-4 pt-5 md:px-6">
        <div>
          <p className="eyebrow">{t('weather.eyebrow')}</p>
          <h2 id="weather-title" className="mt-1.5 font-display text-2xl font-bold leading-none tracking-[-0.02em]">
            {t('weather.title')}
          </h2>
        </div>
        <button
          type="button"
          onClick={refresh}
          className="btn btn-ghost btn-icon"
          aria-label={t('weather.refresh')}
          title={t('weather.refresh')}
        >
          <RefreshCw size={17} className={loading ? 'animate-spin motion-reduce:animate-none' : ''} aria-hidden="true" />
        </button>
      </div>

      <div className="grid gap-5 px-5 py-5 md:grid-cols-[1fr_auto] md:items-center md:px-6">
        <div className="min-w-0">
          {loading && !snapshot ? (
            <p className="flex items-center gap-2 font-mono text-sm text-[var(--c-muted)]" aria-live="polite">
              <LoaderCircle size={18} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
              {t('weather.loading')}
            </p>
          ) : null}

          {snapshot ? (
            <div aria-live="polite">
              <div className="flex items-center gap-3">
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border-2 border-ink bg-lime text-ink">
                  <WeatherIcon kind={snapshot.kind} size={30} />
                </span>
                <div className="min-w-0">
                  <p className="font-display text-4xl font-bold leading-none tracking-[-0.03em]" data-testid="weather-kind">
                    {WEATHER_LABELS[snapshot.kind][lang]}
                  </p>
                  <p className="mt-1.5 font-mono text-xs text-[var(--c-muted)]">
                    {t('weather.feels', { temp: snapshot.apparent })}
                    {!isManual ? ` · ${t('weather.humidity', { humidity: snapshot.humidity })}` : ''}
                  </p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="tag">
                  <MapPin size={11} aria-hidden="true" />
                  {placeName}
                </span>
                <span className={isManual ? 'tag tag-hot' : 'tag tag-lime'}>{sourceLabel}</span>
              </div>
            </div>
          ) : null}

          {error ? (
            <div role="alert" className="mt-3 rounded-md border-2 border-[var(--c-line)] bg-[var(--c-surface-2)] p-3">
              <p className="font-display text-lg font-bold leading-tight">{t('weather.errorTitle')}</p>
              <p className="mt-1 text-sm leading-relaxed text-[var(--c-muted)]">{t('weather.errorBody')}</p>
              <button type="button" className="btn btn-ghost btn-sm mt-3" onClick={refresh}>
                {t('weather.retry')}
              </button>
            </div>
          ) : null}

          {geoMessage ? (
            <p role="status" className="mt-3 rounded-md border-2 border-[var(--c-line)] bg-[var(--c-surface-2)] px-3 py-2 text-xs font-medium">
              {geoMessage}
            </p>
          ) : null}
        </div>

        <div className="flex flex-col gap-2 md:w-64">
          <label htmlFor="weather-city" className="label-mono">
            {t('weather.cityLabel')}
          </label>
          <select
            id="weather-city"
            className="field"
            value={cityId}
            onChange={(event) => onCityChange(event.target.value)}
          >
            {CITY_PRESETS.map((city) => (
              <option key={city.id} value={city.id}>
                {t(city.nameKey)}
              </option>
            ))}
          </select>
          <button type="button" className="btn btn-ghost btn-sm w-full" onClick={() => void locateMe()} disabled={locating}>
            <LocateFixed size={15} aria-hidden="true" />
            {locating ? t('weather.locating') : t('weather.useMyLocation')}
          </button>
        </div>
      </div>

      <div className="border-t-2 border-[var(--c-line)] bg-[var(--c-surface-2)] px-5 py-4 md:px-6">
        <p className="label-mono">{t('weather.manualLabel')}</p>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {(['hujan', 'panas', 'sejuk'] as WeatherKind[]).map((kind) => (
            <button
              key={kind}
              type="button"
              className="chip"
              aria-pressed={snapshot?.kind === kind && isManual}
              onClick={() => chooseManual(kind)}
            >
              <WeatherIcon kind={kind} size={15} />
              {WEATHER_LABELS[kind][lang]}
            </button>
          ))}
        </div>
        <div className="mt-4 flex flex-col gap-1.5 text-[11px] leading-relaxed text-[var(--c-muted)]">
          <p>{t('weather.privacy')}</p>
          <p>
            <a
              href="https://open-meteo.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2 hover:text-[var(--c-fg)]"
            >
              {t('weather.attribution')}
            </a>
          </p>
        </div>
      </div>
    </section>
  );
}
