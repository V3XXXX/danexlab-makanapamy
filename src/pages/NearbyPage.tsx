import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronDown, ExternalLink, LoaderCircle, LocateFixed, MapPin, RefreshCw, Search, ShieldCheck, UtensilsCrossed,
} from 'lucide-react';
import type { PlaceKind } from '@/lib/places';
import {
  fetchNearbyPlaces, PlacesUnavailableError, PLACE_RADIUS_OPTIONS, type PlacesErrorCode, type PlacesResult,
} from '@/lib/places';
import {
  eligibleEstablishments, sortEstablishments, withPreciseDistances, type EstablishmentFilters, type PlaceSort,
} from '@/lib/placeRecommend';
import { buildGoogleMapsSearchUrl } from '@/lib/mapsLinks';
import { OFFICIAL_HALAL_URL, halalEmptyExplanation } from '@/lib/halal';
import { useApp } from '@/context/AppContext';
import type { CopyKey } from '@/lib/i18n';
import { LocationControls } from '@/components/LocationControls';
import { EstablishmentCard } from '@/components/EstablishmentCard';

type KindFilter = 'all' | PlaceKind;

/** Nearby results are revealed progressively so a 60-place response is not an endless card wall. */
const PAGE_SIZE = 12;

const KIND_OPTIONS: Array<{ value: KindFilter; key: CopyKey }> = [
  { value: 'all', key: 'near.filterAll' },
  { value: 'restaurant', key: 'near.kindRestaurant' },
  { value: 'fast_food', key: 'near.kindFastFood' },
  { value: 'cafe', key: 'near.kindCafe' },
  { value: 'food_court', key: 'near.kindFoodCourt' },
  { value: 'hawker_stall', key: 'near.kindHawker' },
  { value: 'bakery', key: 'near.kindBakery' },
  { value: 'ice_cream', key: 'near.kindIceCream' },
];

const ERROR_KEYS: Record<PlacesErrorCode, CopyKey> = {
  offline: 'near.offline',
  timeout: 'map.timeoutBody',
  http: 'map.errorBody',
  parse: 'map.errorBody',
  network: 'map.errorBody',
};

export function NearbyPage() {
  const {
    t, lang, location, preciseCoords, setLocation, dietaryPreference, allowReportedHalal, setAllowReportedHalal, showToast,
  } = useApp();
  const [radius, setRadius] = useState<number>(3000);
  const [kind, setKind] = useState<KindFilter>('all');
  const [cuisine, setCuisine] = useState('');
  const [sort, setSort] = useState<PlaceSort>('recommended');
  const [result, setResult] = useState<PlacesResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<PlacesErrorCode | null>(null);
  const [searched, setSearched] = useState(false);
  const [locationOpen, setLocationOpen] = useState(false);
  const [visibleState, setVisibleState] = useState<{ signature: string; count: number }>({ signature: '', count: PAGE_SIZE });
  const runIdRef = useRef(0);

  const filters = useMemo<EstablishmentFilters>(() => ({
    preference: dietaryPreference,
    allowReportedHalal,
    cuisine: cuisine.trim() || null,
    kind: kind === 'all' ? null : kind,
  }), [dietaryPreference, allowReportedHalal, cuisine, kind]);

  const places = useMemo(() => {
    if (!result) return [];
    // Distance uses the in-memory precise origin when available; query/cache stay coarse (2 d.p.).
    const withDistances = withPreciseDistances(result.places, preciseCoords);
    const eligible = eligibleEstablishments(withDistances, filters);
    return sortEstablishments(eligible, filters, sort);
  }, [result, filters, sort, preciseCoords]);
  // Reset progressive reveal whenever the result, location or filters change without an effect.
  const listSignature = result
    ? `${result.fetchedAt}|${result.center.lat}|${result.center.lon}|${result.radiusM}|${dietaryPreference}|${allowReportedHalal}|${cuisine}|${kind}|${sort}`
    : '';
  const visibleCount = visibleState.signature === listSignature ? visibleState.count : PAGE_SIZE;
  const visiblePlaces = places.slice(0, visibleCount);
  const hiddenCount = places.length - visiblePlaces.length;

  const runSearch = useCallback(async (force = false) => {
    if (!location) return;
    const runId = ++runIdRef.current;
    setLoading(true);
    setSearched(true);
    setError(null);
    try {
      const next = await fetchNearbyPlaces(location.lat, location.lon, radius, force ? { force: true } : {});
      if (runIdRef.current !== runId) return;
      setResult(next);
    } catch (err) {
      if (runIdRef.current !== runId) return;
      setResult(null);
      setError(err instanceof PlacesUnavailableError ? err.code : 'network');
    } finally {
      if (runIdRef.current === runId) setLoading(false);
    }
  }, [location, radius]);

  const invalidate = useCallback(() => {
    // A different location or radius invalidates previous results; never show stale data as current.
    runIdRef.current += 1;
    setResult(null);
    setError(null);
    setSearched(false);
    setLoading(false);
  }, []);

  useEffect(() => () => { runIdRef.current += 1; }, []);

  const gmapsTerm = cuisine.trim() ? `${cuisine.trim()} restaurant` : 'restaurant';
  const gmapsUrl = buildGoogleMapsSearchUrl(
    gmapsTerm,
    location ? { lat: location.lat, lon: location.lon, label: location.label } : null,
  );
  const usedFilters = dietaryPreference !== 'all' || Boolean(cuisine.trim()) || kind !== 'all';
  const nextRadius = PLACE_RADIUS_OPTIONS.find((option) => option > radius) ?? null;

  return (
    <div className="mx-auto max-w-[1080px] px-4 py-7 sm:px-6 md:py-10">
      <header className="max-w-2xl">
        <p className="eyebrow">{t('nav2.nearby')}</p>
        <h1 className="mt-2.5 font-display text-4xl font-bold leading-[0.95] tracking-[-0.04em] sm:text-5xl">
          {t('near.title')}
        </h1>
        <p className="mt-3 text-base leading-relaxed text-[var(--c-muted)]">{t('near.lead')}</p>
      </header>

      <section className="card mt-6 p-4 sm:p-5" aria-label={t('near.search')} data-testid="nearby-controls">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <MapPin size={17} className="shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <p className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[var(--c-muted)]">{t('nav2.locationAria')}</p>
              <p className="truncate text-sm font-bold" data-testid="nearby-location">{location ? location.label : t('nav2.noLocation')}</p>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setLocationOpen((open) => !open)}
            aria-expanded={locationOpen}
            aria-controls="nearby-location-panel"
            data-testid="nearby-change-location"
          >
            <LocateFixed size={15} aria-hidden="true" />
            {t('nav2.changeLocation')}
            <ChevronDown size={15} className={locationOpen ? 'rotate-180 transition-transform' : 'transition-transform'} aria-hidden="true" />
          </button>
        </div>

        {locationOpen ? (
          <div id="nearby-location-panel" className="mt-4 border-t-2 border-[var(--c-line)] pt-4">
            <LocationControls
              current={location}
              onLocation={(next, precise) => {
                setLocation(next, precise ?? null);
                invalidate();
                if (next) setLocationOpen(false);
              }}
              testIdPrefix="nearby-location"
            />
          </div>
        ) : null}

        <div className="mt-4 grid gap-4 border-t-2 border-[var(--c-line)] pt-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2 lg:col-span-1">
            <p className="label-mono mb-1.5" id="nearby-radius-label">{t('near.radiusLabel')}</p>
            <div className="flex flex-wrap gap-1.5" role="group" aria-labelledby="nearby-radius-label">
              {PLACE_RADIUS_OPTIONS.map((option) => (
                <button
                  key={option}
                  type="button"
                  className="chip"
                  aria-pressed={radius === option}
                  onClick={() => {
                    if (option !== radius) {
                      setRadius(option);
                      invalidate();
                    }
                  }}
                  data-testid={`nearby-radius-${option}`}
                >
                  {option / 1000} km
                </button>
              ))}
            </div>
          </div>
          <div>
            <label htmlFor="nearby-kind" className="label-mono mb-1.5 block">{t('near.kindLabel')}</label>
            <select id="nearby-kind" className="field" value={kind} onChange={(event) => setKind(event.target.value as KindFilter)} data-testid="nearby-kind">
              {KIND_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>{t(option.key)}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="nearby-sort" className="label-mono mb-1.5 block">{t('near.sortLabel')}</label>
            <select id="nearby-sort" className="field" value={sort} onChange={(event) => setSort(event.target.value as PlaceSort)} data-testid="nearby-sort">
              <option value="recommended">{t('near.sortRecommended')}</option>
              <option value="nearest">{t('near.sortNearest')}</option>
              <option value="cuisine">{t('near.sortCuisine')}</option>
              <option value="dietary">{t('near.sortDietary')}</option>
            </select>
          </div>
          <div>
            <label htmlFor="nearby-cuisine" className="label-mono mb-1.5 block">{t('filters.category')}</label>
            <input
              id="nearby-cuisine"
              className="field"
              type="search"
              inputMode="search"
              placeholder={lang === 'ms' ? 'cth. korean, kafe' : 'e.g. korean, cafe'}
              value={cuisine}
              onChange={(event) => setCuisine(event.target.value)}
              data-testid="nearby-cuisine"
            />
          </div>
        </div>

        {dietaryPreference === 'halal' ? (
          <label className="mt-4 flex items-start gap-2.5 rounded-lg border-2 border-[var(--c-line)] bg-[var(--c-surface-2)] p-3 text-xs leading-relaxed">
            <input
              type="checkbox"
              checked={allowReportedHalal}
              onChange={(event) => setAllowReportedHalal(event.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#141613]"
              data-testid="nearby-allow-reported"
            />
            <span>{t('near.allowReportedNote')}</span>
          </label>
        ) : null}

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="btn btn-lime min-h-[3rem] px-5"
            onClick={() => {
              if (!location) {
                setLocationOpen(true);
                showToast(t('near.needLocation'));
                return;
              }
              void runSearch();
            }}
            disabled={loading || !location}
            data-testid="nearby-search"
          >
            {loading ? <LoaderCircle size={18} className="animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Search size={18} aria-hidden="true" />}
            {loading ? t('near.searching') : t('near.search')}
          </button>
          {searched && result ? (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => void runSearch(true)} disabled={loading} data-testid="nearby-refresh">
              <RefreshCw size={15} aria-hidden="true" />
              {t('near.refresh')}
            </button>
          ) : null}
          <Link to="/peta" className="btn btn-ghost btn-sm">
            <MapPin size={15} aria-hidden="true" />
            {t('near.openMap')}
          </Link>
          {!location ? <p className="text-xs leading-relaxed text-[var(--c-muted)]">{t('near.needLocation')}</p> : null}
        </div>
      </section>

      {!location && !locationOpen ? (
        <div className="mt-5 flex flex-wrap items-center gap-3 rounded-lg border-2 border-dashed border-[var(--c-line)] p-4 text-sm">
          <p className="flex-1 min-w-[14rem] text-[var(--c-muted)]">{t('near.needLocation')}</p>
          <button type="button" className="btn btn-ink btn-sm" onClick={() => setLocationOpen(true)}>
            <MapPin size={15} aria-hidden="true" />
            {t('h2.chooseArea')}
          </button>
        </div>
      ) : null}

      <div className="mt-6 space-y-4" aria-live="polite">
        {loading ? (
          <div className="card flex items-center gap-3 p-5" role="status" data-testid="nearby-loading">
            <LoaderCircle size={20} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
            <p className="font-display text-lg font-bold">{t('near.searching')}</p>
          </div>
        ) : null}

        {!loading && error ? (
          <div className="card p-5" role="alert" data-testid="nearby-error">
            <h2 className="font-display text-2xl font-bold leading-tight">{t('near.errorTitle')}</h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--c-muted)]">{t(ERROR_KEYS[error])}</p>
            <p className="mt-2 text-sm leading-relaxed text-[var(--c-muted)]">{t('near.gmapsFallbackNote')}</p>
            {dietaryPreference === 'halal' ? (
              <p className="mt-2 text-xs leading-relaxed text-[var(--c-muted)]" data-testid="nearby-halal-gmaps-note">{t('near.halalGmapsNote')}</p>
            ) : null}
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" className="btn btn-lime btn-sm" onClick={() => void runSearch(true)} data-testid="nearby-retry">
                <RefreshCw size={15} aria-hidden="true" />
                {t('near.retry')}
              </button>
              <a href={gmapsUrl} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm" data-testid="nearby-gmaps-fallback">
                <ExternalLink size={15} aria-hidden="true" />
                {t('near.tryGmaps')}
              </a>
              <Link to="/" className="btn btn-ghost btn-sm">
                <UtensilsCrossed size={15} aria-hidden="true" />
                {t('nav2.home')}
              </Link>
            </div>
          </div>
        ) : null}

        {!loading && !error && searched && result ? (
          <>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="font-display text-2xl font-bold leading-tight" data-testid="nearby-count">
                  {t('near.results', { count: places.length, km: result.radiusM / 1000 })}
                </h2>
                <p className="mt-1 text-sm text-[var(--c-muted)]">
                  {t('near.resultsFor', { place: location?.label ?? '' })} · {t('near.autoNote')}
                </p>
              </div>
              <span className={`tag ${result.source === 'live' && !result.stale ? 'tag-lime' : ''}`} data-testid="nearby-source">
                {result.source === 'live' ? t('near.sourceLive') : t('near.sourceCache')}
                {result.stale ? ` · ${t('near.stale')}` : ''}
              </span>
            </div>

            {places.length > 0 && dietaryPreference === 'halal' ? (
              <p className="text-xs leading-relaxed text-[var(--c-muted)]" data-testid="nearby-halal-gmaps-note">{t('near.halalGmapsNote')}</p>
            ) : null}

            {result.stale ? (
              <p className="rounded-lg border-2 border-[var(--c-line)] bg-[var(--c-surface-2)] px-3 py-2 text-xs leading-relaxed" role="status">
                {lang === 'ms' ? 'Hasil ini daripada cache lama, bukan data langsung.' : 'These results are from a stale cache, not live data.'}
              </p>
            ) : null}

            {places.length === 0 ? (
              <div className="card p-5" data-testid="nearby-empty">
                <h2 className="font-display text-2xl font-bold leading-tight">{t('near.emptyTitle')}</h2>
                <p className="mt-2 text-sm leading-relaxed text-[var(--c-muted)]">
                  {dietaryPreference === 'halal' && !allowReportedHalal
                    ? halalEmptyExplanation(lang, false)
                    : result.places.length === 0
                      ? t('near.gmapsEmptyNote')
                      : t('near.emptyBody')}
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {nextRadius ? (
                    <button type="button" className="btn btn-lime btn-sm" onClick={() => setRadius(nextRadius)} data-testid="nearby-expand">
                      {t('near.expandRadius')} ({nextRadius / 1000} km)
                    </button>
                  ) : null}
                  {dietaryPreference === 'halal' && !allowReportedHalal ? (
                    <button type="button" className="btn btn-ink btn-sm" onClick={() => setAllowReportedHalal(true)} data-testid="nearby-allow-reported-empty">
                      {t('near.halalEmptyToggle')}
                    </button>
                  ) : null}
                  <a href={gmapsUrl} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm" data-testid="nearby-gmaps-fallback">
                    <ExternalLink size={15} aria-hidden="true" />
                    {t('near.tryGmaps')}
                  </a>
                </div>
                {dietaryPreference === 'halal' ? (
                  <>
                    <p className="mt-3 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs leading-relaxed text-[var(--c-muted)]">
                      <ShieldCheck size={14} className="shrink-0" aria-hidden="true" />
                      <span>{t('near.jakimNote')}</span>
                      <a href={OFFICIAL_HALAL_URL} target="_blank" rel="noopener noreferrer" className="font-semibold underline underline-offset-2 hover:text-[var(--c-hot-text)]" data-testid="nearby-jakim-link">
                        halal.gov.my
                      </a>
                    </p>
                    <p className="mt-2 text-xs leading-relaxed text-[var(--c-muted)]" data-testid="nearby-halal-gmaps-note">{t('near.halalGmapsNote')}</p>
                  </>
                ) : null}
                {usedFilters ? (
                  <p className="mt-3 font-mono text-[11px] text-[var(--c-muted)]">
                    {lang === 'ms'
                      ? 'Tapisan diet dan carian kekal aktif; longgarkan sendiri jika perlu.'
                      : 'Dietary preference and search stay enforced; adjust them yourself if needed.'}
                  </p>
                ) : null}
              </div>
            ) : (
              <>
                <ol className="space-y-3" data-testid="nearby-list">
                  {visiblePlaces.map((place, index) => (
                    <li key={place.id}>
                      <EstablishmentCard place={place} index={index} variant="list" />
                    </li>
                  ))}
                </ol>
                {hiddenCount > 0 ? (
                  <div className="mt-4 flex flex-col items-center gap-2">
                    <p className="font-mono text-[11px] text-[var(--c-muted)]" data-testid="nearby-showing">
                      {t('near.showingCount', { shown: visiblePlaces.length, total: places.length })}
                    </p>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={() => setVisibleState({ signature: listSignature, count: visibleCount + PAGE_SIZE })}
                      data-testid="nearby-show-more"
                    >
                      {t('near.showMore')}
                    </button>
                  </div>
                ) : null}
              </>
            )}

            <p className="flex flex-wrap items-center gap-x-2 text-xs leading-relaxed text-[var(--c-muted)]">
              <span>{t('map.attribution')}</span>
              <span>·</span>
              <span>{t('near.autoNote')}</span>
              <span>·</span>
              <span>{t('near.budgetUnknown')}</span>
            </p>
          </>
        ) : null}

        {!loading && !error && !searched ? (
          <div className="rounded-lg border-2 border-dashed border-[var(--c-line)] p-5 text-sm leading-relaxed text-[var(--c-muted)]">
            {t('near.gmapsFallbackNote')}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default NearbyPage;
