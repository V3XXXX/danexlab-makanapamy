import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { LayerGroup, Map as LeafletMap, Marker } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Clock, ExternalLink, Globe, Info, LoaderCircle, LocateFixed, MapPin, Phone, RefreshCw, Search, UtensilsCrossed,
} from 'lucide-react';
import type { Food, StateKey } from '@/types';
import { useApp } from '@/context/AppContext';
import type { CopyKey } from '@/lib/i18n';
import { foodName, stateLabel } from '@/lib/i18n';
import { STORAGE_KEYS, readJson, writeJson } from '@/lib/storage';
import { CITY_PRESETS, getCityPreset } from '@/data/places-presets';
import { FOODS } from '@/data/foods';
import {
  fetchNearbyPlaces, PlacesUnavailableError, type NearbyPlace, type PlaceKind, type PlacesErrorCode, type PlacesResult,
} from '@/lib/places';
import { geolocationErrorCode, requestGeolocation, roundCoord } from '@/lib/weather';
import { formatDistance, formatMYR } from '@/lib/format';

const RADIUS_OPTIONS = [500, 1000, 2000, 3000, 5000];
const DEFAULT_RADIUS = 2000;
const PRESET_STATE: Record<string, StateKey> = {
  'kuala-lumpur': 'kuala_lumpur',
  penang: 'pulau_pinang',
  'johor-bahru': 'johor',
  kuching: 'sarawak',
  'kota-kinabalu': 'sabah',
  ipoh: 'perak',
  kuantan: 'pahang',
  'kota-bharu': 'kelantan',
  'alor-setar': 'kedah',
  melaka: 'melaka',
};

type KindFilter = 'all' | 'restaurant' | 'cafe' | 'fast_food' | 'hawker';
type GeoError = 'denied' | 'timeout' | 'unavailable';

const KIND_FILTERS: Array<{ id: KindFilter; key: CopyKey }> = [
  { id: 'all', key: 'map.filterAll' },
  { id: 'restaurant', key: 'map.filterRestaurant' },
  { id: 'cafe', key: 'map.filterCafe' },
  { id: 'fast_food', key: 'map.filterFastFood' },
  { id: 'hawker', key: 'map.filterHawker' },
];

const PLACE_TYPE_KEYS: Record<PlaceKind, CopyKey> = {
  restaurant: 'map.typeRestaurant',
  fast_food: 'map.typeFastFood',
  cafe: 'map.typeCafe',
  food_court: 'map.typeFoodCourt',
  hawker_stall: 'map.typeHawker',
  bakery: 'map.typeBakery',
  ice_cream: 'map.typeIceCream',
  other: 'map.typeOther',
};

function matchesKind(kind: PlaceKind, filter: KindFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'hawker') return kind === 'hawker_stall' || kind === 'food_court';
  return kind === filter;
}

function zoomForRadius(radiusM: number): number {
  if (radiusM <= 500) return 15;
  if (radiusM <= 1000) return 14;
  if (radiusM <= 3000) return 13;
  return 12;
}

function initialArea(): string {
  const stored = readJson<string>(STORAGE_KEYS.mapLastArea, 'kuala-lumpur');
  return CITY_PRESETS.some((city) => city.id === stored) ? stored : 'kuala-lumpur';
}

function buildPopupContent(place: NearbyPlace, typeLabel: string, distanceLabel: string, osmLabel: string): HTMLElement {
  const wrap = document.createElement('div');
  wrap.style.minWidth = '160px';
  const title = document.createElement('strong');
  title.textContent = place.name;
  title.style.display = 'block';
  title.style.fontSize = '14px';
  title.style.marginBottom = '2px';
  const meta = document.createElement('span');
  meta.textContent = `${typeLabel} · ${distanceLabel}`;
  meta.style.display = 'block';
  meta.style.fontSize = '12px';
  meta.style.color = '#555a52';
  wrap.append(title, meta);
  if (place.cuisine) {
    const cuisine = document.createElement('span');
    cuisine.textContent = place.cuisine;
    cuisine.style.display = 'block';
    cuisine.style.fontSize = '12px';
    wrap.append(cuisine);
  }
  const link = document.createElement('a');
  link.href = place.osmUrl;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.textContent = osmLabel;
  link.style.display = 'inline-block';
  link.style.marginTop = '6px';
  link.style.fontSize = '12px';
  link.style.textDecoration = 'underline';
  wrap.append(link);
  return wrap;
}

export function MapPage() {
  const { t, lang } = useApp();
  const initialId = useMemo(() => initialArea(), []);
  const [areaId, setAreaId] = useState(initialId);
  const [center, setCenter] = useState(() => {
    const preset = getCityPreset(initialId);
    return { lat: preset.lat, lon: preset.lon };
  });
  const [radius, setRadius] = useState(DEFAULT_RADIUS);
  const [kindFilter, setKindFilter] = useState<KindFilter>('all');
  const [result, setResult] = useState<PlacesResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState<PlacesErrorCode | null>(null);
  const [geoError, setGeoError] = useState<GeoError | null>(null);
  const [locating, setLocating] = useState(false);
  const [tileError, setTileError] = useState(false);
  const [mapReady, setMapReady] = useState(false);

  const mapElRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const layerRef = useRef<LayerGroup | null>(null);
  const centerMarkerRef = useRef<Marker | null>(null);
  const runIdRef = useRef(0);
  const initialCenterRef = useRef(center);

  const places = useMemo(
    () => (result ? result.places.filter((place) => matchesKind(place.kind, kindFilter)) : []),
    [result, kindFilter],
  );

  const areaLabel = areaId === 'geo' ? t('map.currentLocation') : t(getCityPreset(areaId).nameKey);
  const activePreset = getCityPreset(areaId);
  const stateKey = areaId === 'geo' ? null : (PRESET_STATE[activePreset.id] ?? null);

  const localDishes: Food[] = useMemo(() => {
    if (!stateKey) return [];
    return FOODS.filter((food) => food.state === stateKey).slice(0, 4);
  }, [stateKey]);

  // ── Leaflet init (lazy loaded so the map chunk stays out of the landing page) ──
  useEffect(() => {
    let cancelled = false;
    const init = async () => {
      try {
        const L = await import('leaflet');
        if (cancelled || mapRef.current || !mapElRef.current) return;
        const start = initialCenterRef.current;
        const map = L.map(mapElRef.current, {
          scrollWheelZoom: false,
          zoomControl: true,
          attributionControl: true,
        }).setView([start.lat, start.lon], zoomForRadius(DEFAULT_RADIUS));
        const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        });
        tiles.on('tileerror', () => setTileError(true));
        tiles.addTo(map);
        layerRef.current = L.layerGroup().addTo(map);
        mapRef.current = map;
        setMapReady(true);
        window.setTimeout(() => map.invalidateSize(), 80);
      } catch {
        setMapReady(false);
      }
    };
    void init();
    return () => {
      cancelled = true;
      runIdRef.current += 1;
      mapRef.current?.remove();
      mapRef.current = null;
      layerRef.current = null;
      centerMarkerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.setView([center.lat, center.lon], zoomForRadius(radius), { animate: false });
  }, [center, radius, mapReady]);

  // Center marker is drawn separately from result markers.
  useEffect(() => {
    if (!mapReady) return;
    let cancelled = false;
    const run = async () => {
      const L = await import('leaflet');
      if (cancelled || !mapRef.current) return;
      centerMarkerRef.current?.remove();
      const icon = L.divIcon({
        className: '',
        html: '<div class="map-pin map-pin-center"><span>+</span></div>',
        iconSize: [32, 40],
        iconAnchor: [16, 38],
        popupAnchor: [0, -34],
      });
      const marker = L.marker([center.lat, center.lon], { icon, keyboard: false, alt: '' });
      marker.bindTooltip(areaLabel, { direction: 'top', offset: [0, -30] });
      marker.addTo(mapRef.current);
      centerMarkerRef.current = marker;
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [center, areaLabel, mapReady]);

  // Result markers, numbered to match the list.
  useEffect(() => {
    if (!mapReady) return;
    let cancelled = false;
    const run = async () => {
      const L = await import('leaflet');
      if (cancelled || !layerRef.current) return;
      const layer = layerRef.current;
      layer.clearLayers();
      places.forEach((place, index) => {
        const icon = L.divIcon({
          className: '',
          html: `<div class="map-pin"><span>${index + 1}</span></div>`,
          iconSize: [32, 40],
          iconAnchor: [16, 38],
          popupAnchor: [0, -34],
        });
        const marker = L.marker([place.lat, place.lon], { icon, title: place.name, alt: `${index + 1}. ${place.name}` });
        marker.bindPopup(
          buildPopupContent(
            place,
            t(PLACE_TYPE_KEYS[place.kind]),
            formatDistance(place.distanceM, lang),
            t('map.openOsm'),
          ),
        );
        marker.addTo(layer);
      });
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [places, lang, t, mapReady]);

  const runSearch = useCallback(async (lat: number, lon: number, nextRadius: number, force = false) => {
    const runId = ++runIdRef.current;
    setLoading(true);
    setSearched(true);
    setError(null);
    setTileError(false);
    try {
      const next = await fetchNearbyPlaces(lat, lon, nextRadius, force ? { force: true } : {});
      if (runIdRef.current !== runId) return;
      setResult(next);
    } catch (err) {
      if (runIdRef.current !== runId) return;
      setResult(null);
      setError(err instanceof PlacesUnavailableError ? err.code : 'network');
    } finally {
      if (runIdRef.current === runId) setLoading(false);
    }
  }, []);

  const selectPreset = (id: string) => {
    const preset = getCityPreset(id);
    runIdRef.current += 1;
    setAreaId(preset.id);
    writeJson(STORAGE_KEYS.mapLastArea, preset.id);
    setCenter({ lat: preset.lat, lon: preset.lon });
    setResult(null);
    setError(null);
    setGeoError(null);
    setSearched(false);
    setLoading(false);
  };

  const searchSelectedArea = () => {
    setGeoError(null);
    void runSearch(center.lat, center.lon, radius);
  };

  const retry = () => {
    if (searched) void runSearch(center.lat, center.lon, radius, true);
  };

  const changeRadius = (value: number) => {
    setRadius(value);
    if (searched && (result || error)) {
      void runSearch(center.lat, center.lon, value);
    }
  };

  const locateMe = async () => {
    setLocating(true);
    setGeoError(null);
    try {
      const position = await requestGeolocation();
      const lat = roundCoord(position.coords.latitude);
      const lon = roundCoord(position.coords.longitude);
      setAreaId('geo');
      setCenter({ lat, lon });
      setResult(null);
      setError(null);
      void runSearch(lat, lon, radius, true);
    } catch (err) {
      const code = geolocationErrorCode(err);
      setGeoError(code === 1 ? 'denied' : code === 3 ? 'timeout' : 'unavailable');
    } finally {
      setLocating(false);
    }
  };

  const geoErrorCopy: Record<GeoError, { title: CopyKey; body: CopyKey }> = {
    denied: { title: 'map.deniedTitle', body: 'map.deniedBody' },
    timeout: { title: 'map.timeoutTitle', body: 'map.timeoutBody' },
    unavailable: { title: 'map.unavailableTitle', body: 'map.unavailableBody' },
  };

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 md:py-12">
      <header className="max-w-3xl">
        <p className="eyebrow">{t('map.eyebrow')}</p>
        <h1 className="mt-3 font-display text-4xl font-bold leading-[0.9] tracking-[-0.04em] sm:text-5xl md:text-6xl">
          {t('map.title')}
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-[var(--c-muted)] sm:text-lg">{t('map.lead')}</p>
      </header>

      <section className="card mt-8 overflow-hidden" aria-label={t('map.eyebrow')} data-testid="map-controls">
        <div className="grid gap-5 p-5 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] md:p-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto] lg:items-end">
          <div>
            <button
              type="button"
              className="btn btn-lime w-full sm:w-auto"
              onClick={() => void locateMe()}
              disabled={locating}
              data-testid="use-my-location"
            >
              {locating ? (
                <LoaderCircle size={18} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
              ) : (
                <LocateFixed size={18} aria-hidden="true" />
              )}
              {locating ? t('map.geoLocating') : t('map.geoButton')}
            </button>
            <p className="mt-2 max-w-md text-xs leading-relaxed text-[var(--c-muted)]">{t('map.geoPrivacy')}</p>
          </div>

          <div>
            <label htmlFor="map-radius" className="label-mono mb-1.5 block">{t('map.radius')}</label>
            <select
              id="map-radius"
              className="field"
              value={radius}
              onChange={(event) => changeRadius(Number(event.target.value))}
            >
              {RADIUS_OPTIONS.map((option) => (
                <option key={option} value={option}>{t('map.radiusKm', { km: option / 1000 })}</option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap gap-2 lg:flex-col">
            <button
              type="button"
              className="btn w-full"
              onClick={searchSelectedArea}
              disabled={loading}
              data-testid="search-area"
            >
              {loading ? (
                <LoaderCircle size={17} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
              ) : (
                <Search size={17} aria-hidden="true" />
              )}
              {t('map.searchArea')}
            </button>
          </div>
        </div>

        <div className="border-t-2 border-[var(--c-line)] bg-[var(--c-surface-2)] px-5 py-4 md:px-6">
          <p className="label-mono">{t('map.areaLabel')}</p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {CITY_PRESETS.map((city) => (
              <button
                key={city.id}
                type="button"
                className="chip"
                aria-pressed={areaId === city.id}
                onClick={() => selectPreset(city.id)}
              >
                <MapPin size={13} aria-hidden="true" />
                {t(city.nameKey)}
              </button>
            ))}
          </div>
        </div>
      </section>

      {geoError ? (
        <div role="alert" className="mt-4 flex items-start gap-3 rounded-lg border-2 border-[var(--c-line)] bg-[var(--c-surface)] p-4 shadow-[4px_4px_0_var(--c-shadow)]" data-testid="geo-error">
          <Info size={18} className="mt-0.5 shrink-0 text-[var(--c-hot-text)]" aria-hidden="true" />
          <div>
            <p className="font-display text-lg font-bold leading-tight">{t(geoErrorCopy[geoError].title)}</p>
            <p className="mt-1 text-sm leading-relaxed text-[var(--c-muted)]">{t(geoErrorCopy[geoError].body)}</p>
          </div>
        </div>
      ) : null}

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:items-start">
        {/* Map panel */}
        <div className="card overflow-hidden">
          <div className="relative">
            <div
              ref={mapElRef}
              className="h-[340px] w-full sm:h-[420px] lg:h-[540px]"
              role="application"
              aria-label={t('map.title')}
              data-testid="map-canvas"
            />
            {!mapReady ? (
              <div className="absolute inset-0 flex items-center justify-center bg-[var(--c-surface-2)] p-6 text-center">
                <div>
                  <p className="font-display text-xl font-bold leading-tight">{t('map.emptyMapTitle')}</p>
                  <p className="mt-1.5 text-sm text-[var(--c-muted)]">{t('map.emptyMapBody')}</p>
                </div>
              </div>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t-2 border-[var(--c-line)] bg-[var(--c-surface-2)] px-4 py-3">
            <p className="font-mono text-[11px] leading-relaxed text-[var(--c-muted)]">{t('map.currentArea', { place: areaLabel })}</p>
            <a
              href={`https://www.openstreetmap.org/?mlat=${center.lat}&mlon=${center.lon}#map=${zoomForRadius(radius)}/${center.lat}/${center.lon}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-mono text-[11px] font-medium underline underline-offset-2 hover:text-[var(--c-hot-text)]"
            >
              {t('map.openOsmList')}
              <ExternalLink size={11} aria-hidden="true" />
            </a>
          </div>
          {tileError ? (
            <p role="status" className="border-t-2 border-[var(--c-line)] bg-[var(--c-surface-2)] px-4 py-2.5 text-xs font-medium leading-relaxed text-[var(--c-hot-text)]">
              {t('map.tileError')}
            </p>
          ) : null}
        </div>

        {/* Results panel */}
        <div className="min-w-0 space-y-4" aria-live="polite">
          {loading ? (
            <div className="card flex items-center gap-3 p-5" data-testid="map-loading" role="status">
              <LoaderCircle size={20} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
              <p className="font-display text-lg font-bold leading-tight">{t('map.searching')}</p>
            </div>
          ) : null}

          {!loading && error ? (
            <div className="card overflow-hidden" role="alert" data-testid="map-error">
              <div className="border-b-2 border-[var(--c-line)] bg-[var(--c-hot)] px-5 py-4 text-ink">
                <p className="font-display text-2xl font-bold leading-none tracking-[-0.02em]">{t('map.errorTitle')}</p>
              </div>
              <div className="p-5">
                <p className="text-sm leading-relaxed text-[var(--c-muted)]">
                  {error === 'offline' ? t('map.offlineBody') : t('map.errorBody')}
                </p>
                <button type="button" className="btn btn-ghost btn-sm mt-4" onClick={retry}>
                  <RefreshCw size={15} aria-hidden="true" />
                  {t('map.retry')}
                </button>
              </div>
            </div>
          ) : null}

          {!loading && !error && !searched ? (
            <div className="card p-5" data-testid="map-prompt">
              <p className="font-display text-2xl font-bold leading-[1.02] tracking-[-0.02em]">{t('map.emptyOverlay')}</p>
              <div className="mt-4 rounded-lg border-2 border-[var(--c-line)] bg-[var(--c-surface-2)] p-4">
                <p className="label-mono">{t('map.fallbackNote')}</p>
                <p className="mt-1.5 text-sm leading-relaxed">{lang === 'ms' ? activePreset.noteMs : activePreset.noteEn}</p>
              </div>
            </div>
          ) : null}

          {!loading && !error && searched && result ? (
            <>
              <div className="card p-5" data-testid="map-results">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="font-display text-2xl font-bold leading-none tracking-[-0.025em]">
                      {t('map.resultsTitle', { count: places.length })}
                    </h2>
                    <p className="mt-1.5 text-sm leading-relaxed text-[var(--c-muted)]">
                      {t('map.resultsFor', { km: result.radiusM / 1000, place: areaLabel })}
                    </p>
                  </div>
                  <span className={`tag ${result.stale || result.source === 'cache' ? '' : 'tag-lime'}`}>
                    {result.source === 'live' ? t('map.sourceLive') : t('map.sourceCache')}
                    {result.stale ? ` · ${lang === 'ms' ? 'cache lama' : 'stale'}` : ''}
                  </span>
                </div>
                <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label={t('map.filterAll')}>
                  {KIND_FILTERS.map((filter) => (
                    <button
                      key={filter.id}
                      type="button"
                      className="chip"
                      aria-pressed={kindFilter === filter.id}
                      onClick={() => setKindFilter(filter.id)}
                    >
                      {t(filter.key)}
                    </button>
                  ))}
                </div>
              </div>

              {places.length === 0 ? (
                <div className="card p-5" data-testid="map-no-results">
                  <p className="text-sm leading-relaxed text-[var(--c-muted)]">{t('map.noResults')}</p>
                </div>
              ) : (
                <ol className="space-y-3" data-testid="map-place-list">
                  {places.map((place, index) => (
                    <li key={place.id} className="card p-4">
                      <div className="flex items-start gap-3">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-lime font-mono text-xs font-bold text-ink">
                          {index + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <h3 className="font-display text-lg font-bold leading-tight tracking-[-0.015em]">{place.name}</h3>
                          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] text-[var(--c-muted)]">
                            <span className="tag">{t(PLACE_TYPE_KEYS[place.kind])}</span>
                            <span>{formatDistance(place.distanceM, lang)}</span>
                            {place.cuisine ? <span>· {place.cuisine}</span> : null}
                          </p>
                          {place.address ? (
                            <p className="mt-1.5 flex items-start gap-1.5 text-sm leading-snug text-[var(--c-muted)]">
                              <MapPin size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
                              {place.address}
                            </p>
                          ) : null}
                          {place.openingHours ? (
                            <p className="mt-1 flex items-start gap-1.5 text-sm leading-snug text-[var(--c-muted)]">
                              <Clock size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
                              {place.openingHours}
                            </p>
                          ) : null}
                          <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5 text-xs font-semibold">
                            <a
                              href={place.osmUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 underline underline-offset-2 hover:text-[var(--c-hot-text)]"
                            >
                              <MapPin size={12} aria-hidden="true" />
                              {t('map.openOsm')}
                            </a>
                            {place.website ? (
                              <a
                                href={place.website}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 underline underline-offset-2 hover:text-[var(--c-hot-text)]"
                              >
                                <Globe size={12} aria-hidden="true" />
                                {t('map.website')}
                              </a>
                            ) : null}
                            {place.phone ? (
                              <a
                                href={`tel:${place.phone.replace(/[^\d+]/g, '')}`}
                                className="inline-flex items-center gap-1 underline underline-offset-2 hover:text-[var(--c-hot-text)]"
                              >
                                <Phone size={12} aria-hidden="true" />
                                {place.phone}
                              </a>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </>
          ) : null}

          {/* Local dish starting points: always honest about what they are. */}
          {!loading && localDishes.length > 0 ? (
            <div className="card overflow-hidden" data-testid="map-local-dishes">
              <div className="border-b-2 border-[var(--c-line)] bg-[var(--c-surface-2)] px-5 py-4">
                <h2 className="flex items-center gap-2 font-display text-xl font-bold leading-tight tracking-[-0.02em]">
                  <UtensilsCrossed size={18} aria-hidden="true" />
                  {t('map.localTitle')} {areaId !== 'geo' ? areaLabel : ''}
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--c-muted)]">{t('map.localNote')}</p>
              </div>
              <ul className="divide-y-2 divide-[var(--c-line)]">
                {localDishes.map((food) => (
                  <li key={food.id} className="flex items-center gap-3 px-4 py-3">
                    <img
                      src={food.image}
                      alt={food.imageAlt}
                      width={960}
                      height={720}
                      loading="lazy"
                      className="h-12 w-16 shrink-0 rounded border-2 border-ink object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold">{foodName(food, lang)}</p>
                      <p className="font-mono text-[11px] text-[var(--c-muted)]">
                        {stateLabel(stateKey ?? food.state, lang)} · {formatMYR(food.priceMin, food.priceMax)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
              <p className="border-t-2 border-[var(--c-line)] px-4 py-2.5 font-mono text-[10px] text-[var(--c-muted)]">
                {t('map.fallbackNote')}
              </p>
            </div>
          ) : null}
        </div>
      </div>

      <p className="mt-8 rounded-lg border-2 border-dashed border-[var(--c-line)] px-4 py-3 text-xs leading-relaxed text-[var(--c-muted)]">
        {t('map.attribution')} · {t('map.fallbackNote')}
      </p>
    </div>
  );
}

export default MapPage;
