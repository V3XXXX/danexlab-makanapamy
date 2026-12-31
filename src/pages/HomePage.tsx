import { useCallback, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, ChevronDown, Dices, ExternalLink, LoaderCircle, MapPin, RotateCcw, ShieldCheck,
  Sparkles, UtensilsCrossed, Wallet,
} from 'lucide-react';
import type {
  Cuisine, DietaryPreference, Food, ModeId, RecommendationFilters, RecommendationMode,
} from '@/types';
import { FOODS, FOOD_COUNT } from '@/data/foods';
import { useApp } from '@/context/AppContext';
import {
  buildRouletteReel, countActiveFilters, DEFAULT_FILTERS, getRelaxations, pickRecommendation,
  type PickResult, type Relaxation,
} from '@/lib/recommend';
import {
  fetchNearbyPlaces, PlacesUnavailableError, PLACE_RADIUS_OPTIONS,
  type PlacesErrorCode, type PlacesResult,
} from '@/lib/places';
import {
  pickEstablishment, withPreciseDistances, type EstablishmentFilters, type PlacePickResult,
} from '@/lib/placeRecommend';
import { buildGoogleMapsSearchUrl, dishGoogleMapsTerm } from '@/lib/mapsLinks';
import { OFFICIAL_HALAL_URL, halalEmptyExplanation } from '@/lib/halal';
import { CUISINE_LABELS, foodName, type CopyKey } from '@/lib/i18n';
import { WeatherWidget } from '@/components/WeatherWidget';
import { ModeSelector } from '@/components/ModeSelector';
import { FilterPanel } from '@/components/FilterPanel';
import { Roulette } from '@/components/Roulette';
import { RecommendationCard } from '@/components/RecommendationCard';
import { FoodDetailModal } from '@/components/FoodDetailModal';
import { EstablishmentCard } from '@/components/EstablishmentCard';
import { LocationControls } from '@/components/LocationControls';

type BudgetBand = 'free' | 'under5' | '5to10' | '10to20' | '20to40';

const BUDGET_BANDS: Array<{ id: BudgetBand; key: CopyKey; min: number | null; max: number | null }> = [
  { id: 'under5', key: 'h2.budgetUnder5', min: null, max: 5 },
  { id: '5to10', key: 'h2.budget5to10', min: 5, max: 10 },
  { id: '10to20', key: 'h2.budget10to20', min: 10, max: 20 },
  { id: '20to40', key: 'h2.budget20to40', min: 20, max: 40 },
  { id: 'free', key: 'h2.budgetFree', min: null, max: null },
];

const RELAX_KEYS: Record<string, CopyKey> = {
  mode: 'result.empty.relax.mode',
  budget: 'result.empty.relax.budget',
  meal: 'result.empty.relax.meal',
  state: 'result.empty.relax.state',
  mood: 'result.empty.relax.mood',
  category: 'result.empty.relax.category',
  diet: 'result.empty.relax.diet',
  cuisine: 'result.empty.relax.cuisine',
};

const DIET_OPTIONS: Array<{ id: DietaryPreference; key: CopyKey }> = [
  { id: 'halal', key: 'h2.dietHalal' },
  { id: 'non_halal', key: 'h2.dietNonHalal' },
  { id: 'all', key: 'h2.dietAll' },
];

const ALL_CUISINES = Object.keys(CUISINE_LABELS) as Cuisine[];

const PLACE_ERROR_KEYS: Record<PlacesErrorCode, CopyKey> = {
  offline: 'near.offline',
  timeout: 'map.timeoutBody',
  http: 'map.errorBody',
  parse: 'map.errorBody',
  network: 'map.errorBody',
};

function makeSeed(prefix = 'roll'): string {
  const random = new Uint32Array(2);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(random);
  } else {
    random[0] = Math.floor(Math.random() * 0xffffffff);
    random[1] = Math.floor(Math.random() * 0xffffffff);
  }
  return `${prefix}-${Date.now()}-${random[0]}-${random[1]}`;
}

export function HomePage() {
  const {
    t, lang, location, preciseCoords, setLocation, dietaryPreference, setDietaryPreference, allowReportedHalal, setAllowReportedHalal,
    showToast,
  } = useApp();

  const [mode, setMode] = useState<RecommendationMode>('dish');
  const [base, setBase] = useState<RecommendationFilters>(DEFAULT_FILTERS);
  const [budgetBand, setBudgetBand] = useState<BudgetBand>('free');
  const [radiusM, setRadiusM] = useState<number>(3000);
  const [seed, setSeed] = useState('makanapamy');
  const [lastExcluded, setLastExcluded] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [reel, setReel] = useState<Food[]>([]);
  const [reelRun, setReelRun] = useState(0);
  const [detailOpen, setDetailOpen] = useState(false);
  const [locationOpen, setLocationOpen] = useState(false);
  const [placePick, setPlacePick] = useState<PlacePickResult | null>(null);
  const [placesResult, setPlacesResult] = useState<PlacesResult | null>(null);
  const [placeLoading, setPlaceLoading] = useState(false);
  const [placeError, setPlaceError] = useState<PlacesErrorCode | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const placeRunRef = useRef(0);
  const lastPlaceIdRef = useRef<string | null>(null);

  const band = BUDGET_BANDS.find((item) => item.id === budgetBand) ?? BUDGET_BANDS[BUDGET_BANDS.length - 1]!;

  const effectiveFilters = useMemo<RecommendationFilters>(() => ({
    ...base,
    budgetMin: base.mode && base.mode in { pokai: 1, student: 1 } ? null : band.min,
    budgetMax: base.budgetMax != null && base.mode && base.mode in { pokai: 1, student: 1 }
      ? base.budgetMax
      : band.max,
    dietaryPreference,
    allowReportedHalal: dietaryPreference === 'halal' ? allowReportedHalal : false,
  }), [base, band, dietaryPreference, allowReportedHalal]);

  const pick: PickResult | null = useMemo(
    () => pickRecommendation(FOODS, effectiveFilters, seed, lastExcluded),
    [effectiveFilters, seed, lastExcluded],
  );

  const resetResults = useCallback(() => {
    placeRunRef.current += 1;
    setRevealed(false);
    setSpinning(false);
    setReel([]);
    setDetailOpen(false);
    setPlacePick(null);
    setPlacesResult(null);
    setPlaceError(null);
    setPlaceLoading(false);
    placeRunRef.current += 1;
  }, []);

  const updateBase = useCallback((next: RecommendationFilters) => {
    setBase(next);
    resetResults();
  }, [resetResults]);

  // Stable callback: WeatherWidget re-runs its effect when this prop identity changes.
  const handleWeatherChange = useCallback((kind: RecommendationFilters['weather']) => {
    setBase((prev) => (prev.weather === kind ? prev : { ...prev, weather: kind }));
  }, []);

  const changeMode = (next: RecommendationMode) => {
    if (next === mode) return;
    setMode(next);
    resetResults();
  };

  const changeDiet = (next: DietaryPreference) => {
    setDietaryPreference(next);
    if (next !== 'halal') setAllowReportedHalal(false);
    resetResults();
  };

  const scrollToStage = useCallback(() => {
    window.setTimeout(() => {
      stageRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
    }, 60);
  }, []);

  const rollDish = useCallback(
    (excludeCurrent: boolean) => {
      const exclude = excludeCurrent ? (pick ? pick.choice.food.id : lastExcluded) : null;
      const nextSeed = makeSeed();
      const nextPick = pickRecommendation(FOODS, effectiveFilters, nextSeed, exclude);
      const nextReel = nextPick
        ? buildRouletteReel(FOODS, effectiveFilters, nextSeed, nextPick.choice.food, 12)
        : [];
      setPlacePick(null);
      setPlacesResult(null);
      setPlaceError(null);
      setLastExcluded(exclude);
      setSeed(nextSeed);
      setReel(nextReel);
      setReelRun((n) => n + 1);
      setRevealed(true);
      setSpinning(Boolean(nextPick));
      setDetailOpen(false);
      scrollToStage();
    },
    [effectiveFilters, lastExcluded, pick, scrollToStage],
  );

  const rollPlace = useCallback(
    async (excludeCurrent: boolean) => {
      if (!location) return;
      const runId = ++placeRunRef.current;
      setPlaceLoading(true);
      setPlaceError(null);
      setPlacePick(null);
      setRevealed(true);
      setSpinning(false);
      setDetailOpen(false);
      scrollToStage();
      const filters: EstablishmentFilters = {
        preference: dietaryPreference,
        allowReportedHalal: dietaryPreference === 'halal' ? allowReportedHalal : false,
        cuisine: null,
        kind: null,
        weather: base.weather,
      };
      try {
        const result = await fetchNearbyPlaces(location.lat, location.lon, radiusM);
        if (placeRunRef.current !== runId) return;
        setPlacesResult(result);
        const exclude = excludeCurrent ? lastPlaceIdRef.current : null;
        const withDistances = withPreciseDistances(result.places, preciseCoords);
        const next = pickEstablishment(withDistances, filters, makeSeed('place'), exclude);
        lastPlaceIdRef.current = next?.choice.id ?? null;
        setPlacePick(next);
      } catch (err) {
        if (placeRunRef.current !== runId) return;
        setPlacesResult(null);
        setPlacePick(null);
        setPlaceError(err instanceof PlacesUnavailableError ? err.code : 'network');
      } finally {
        if (placeRunRef.current === runId) setPlaceLoading(false);
      }
    },
    [allowReportedHalal, base.weather, dietaryPreference, location, preciseCoords, radiusM, scrollToStage],
  );

  const handleCta = () => {
    if (mode === 'place') {
      if (!location) {
        setLocationOpen(true);
        showToast(t('h2.placeNeedsLocation'));
        return;
      }
      if (placeLoading) return;
      void rollPlace(Boolean(placePick));
      return;
    }
    rollDish(revealed && !spinning && pick != null);
  };

  const handleSettled = useCallback(() => setSpinning(false), []);
  const relaxations = useMemo(() => getRelaxations(effectiveFilters), [effectiveFilters]);
  const activeCount = countActiveFilters(effectiveFilters);
  const detailFood = pick?.choice.food ?? null;
  const showResultCard = mode === 'dish' && revealed && !spinning && pick != null;
  const showEmpty = mode === 'dish' && revealed && !spinning && pick == null;

  const dish = pick?.choice.food ?? null;
  const gmapsDishUrl = dish
    ? buildGoogleMapsSearchUrl(
      dishGoogleMapsTerm(foodName(dish, lang), CUISINE_LABELS[dish.cuisine][lang]),
      location ? { lat: location.lat, lon: location.lon, label: location.label } : null,
    )
    : undefined;
  const gmapsPlaceUrl = buildGoogleMapsSearchUrl(
    lang === 'ms' ? 'restoran' : 'restaurant',
    location ? { lat: location.lat, lon: location.lon, label: location.label } : null,
  );

  const placeEligible = placePick?.totalEligible ?? 0;
  const placeRawCount = placesResult?.places.length ?? 0;
  const showGmapsMore = placePick != null && placeEligible < 3;

  return (
    <>
      {/* ── Hero & decision controls ─────────────────────────── */}
      <section className="relative overflow-hidden border-b-2 border-[var(--c-line)]">
        <div className="grid-lines absolute inset-0 opacity-70" aria-hidden="true" />
        <div className="relative mx-auto max-w-[1120px] px-4 pb-10 pt-8 sm:px-6 md:pb-14 md:pt-12">
          <p className="eyebrow">{t('h2.eyebrow')}</p>
          <h1 className="mt-3 max-w-4xl font-display text-[2.7rem] font-bold leading-[0.9] tracking-[-0.045em] sm:text-6xl lg:text-7xl">
            {t('h2.title')}
          </h1>
          <p className="mt-4 text-lg font-semibold leading-snug sm:text-xl">
            {t('h2.lead')}
          </p>

          <div className="card mt-7 p-5 sm:p-6" data-testid="decision-controls">
            {/* Recommendation mode */}
            <div>
              <p className="label-mono" id="home-mode-label">{t('h2.modeLabel')}</p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2" role="group" aria-labelledby="home-mode-label">
                <button
                  type="button"
                  className={`flex items-center gap-3 rounded-lg border-2 px-4 py-3 text-left transition-colors ${
                    mode === 'dish' ? 'border-ink bg-lime text-ink' : 'border-[var(--c-line)] bg-[var(--c-surface)] hover:border-ink'
                  }`}
                  aria-pressed={mode === 'dish'}
                  onClick={() => changeMode('dish')}
                  data-testid="mode-dish"
                >
                  <UtensilsCrossed size={20} aria-hidden="true" />
                  <span className="font-display text-lg font-bold leading-tight">{t('h2.modeDish')}</span>
                </button>
                <button
                  type="button"
                  className={`flex items-center gap-3 rounded-lg border-2 px-4 py-3 text-left transition-colors ${
                    mode === 'place' ? 'border-ink bg-lime text-ink' : 'border-[var(--c-line)] bg-[var(--c-surface)] hover:border-ink'
                  }`}
                  aria-pressed={mode === 'place'}
                  onClick={() => changeMode('place')}
                  data-testid="mode-place"
                >
                  <MapPin size={20} aria-hidden="true" />
                  <span className="font-display text-lg font-bold leading-tight">{t('h2.modePlace')}</span>
                </button>
              </div>
            </div>

            {/* Dietary preference */}
            <div className="mt-5 border-t-2 border-[var(--c-line)] pt-5">
              <p className="label-mono" id="home-diet-label">{t('h2.dietLabel')}</p>
              <div className="mt-2 flex flex-wrap gap-2" role="group" aria-labelledby="home-diet-label">
                {DIET_OPTIONS.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    className="chip"
                    aria-pressed={dietaryPreference === option.id}
                    onClick={() => changeDiet(option.id)}
                    data-testid={`home-diet-${option.id}`}
                  >
                    {t(option.key)}
                  </button>
                ))}
              </div>
              {dietaryPreference === 'halal' ? (
                <div className="mt-3 space-y-2">
                  <label htmlFor="home-allow-reported" className="flex items-start gap-2.5 rounded-lg border-2 border-[var(--c-line)] bg-[var(--c-surface-2)] p-3 text-sm leading-snug">
                    <input
                      id="home-allow-reported"
                      type="checkbox"
                      checked={allowReportedHalal}
                      onChange={(event) => {
                        setAllowReportedHalal(event.target.checked);
                        resetResults();
                      }}
                      className="mt-0.5 h-4 w-4 accent-[#141613]"
                      data-testid="home-allow-reported"
                    />
                    <span className="sr-only">{t('h2.allowReported')}</span>
                    <span aria-hidden="true">
                      <strong className="block font-semibold">{t('h2.allowReported')}</strong>
                      <span className="mt-1 block text-xs leading-relaxed text-[var(--c-muted)]">{t('ob.allowReportedNote')}</span>
                    </span>
                  </label>
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs leading-relaxed text-[var(--c-muted)]">
                    <ShieldCheck size={14} className="shrink-0" aria-hidden="true" />
                    <span>{lang === 'ms' ? 'Tiada pensijilan rasmi disimpan. Semak portal rasmi JAKIM.' : 'No official certification is stored. Check the official JAKIM portal.'}</span>
                    <a href={OFFICIAL_HALAL_URL} target="_blank" rel="noopener noreferrer" className="font-semibold underline underline-offset-2 hover:text-[var(--c-hot-text)]">
                      halal.gov.my
                    </a>
                  </p>
                </div>
              ) : null}
              <p className="mt-2 text-xs leading-relaxed text-[var(--c-muted)]">{t('h2.preferenceNote')}</p>
            </div>

            {/* Dish-mode budget bands */}
            {mode === 'dish' ? (
              <div className="mt-5 border-t-2 border-[var(--c-line)] pt-5">
                <p className="label-mono" id="home-budget-label">{t('h2.budgetLabel')}</p>
                <div className="mt-2 flex flex-wrap gap-2" role="group" aria-labelledby="home-budget-label">
                  {BUDGET_BANDS.map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      className="chip"
                      aria-pressed={budgetBand === option.id}
                      onClick={() => {
                        setBudgetBand(option.id);
                        resetResults();
                      }}
                      data-testid={`budget-${option.id}`}
                    >
                      <Wallet size={13} aria-hidden="true" />
                      {t(option.key)}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[var(--c-muted)]">{t('h2.budgetNote')}</p>
              </div>
            ) : (
              <div className="mt-5 border-t-2 border-[var(--c-line)] pt-5">
                <p className="label-mono" id="home-radius-label">{t('h2.radiusLabel')}</p>
                <div className="mt-2 flex flex-wrap gap-2" role="group" aria-labelledby="home-radius-label">
                  {PLACE_RADIUS_OPTIONS.map((option) => (
                    <button
                      key={option}
                      type="button"
                      className="chip"
                      aria-pressed={radiusM === option}
                      onClick={() => {
                        setRadiusM(option);
                        resetResults();
                      }}
                      data-testid={`radius-${option}`}
                    >
                      {t('h2.radiusKm', { km: option / 1000 })}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[var(--c-muted)]">{t('near.budgetUnknown')} {t('near.autoNote')}</p>
                {!location ? (
                  <div className="mt-3 rounded-lg border-2 border-dashed border-[var(--c-line)] p-3">
                    <p className="text-sm leading-relaxed">{t('h2.placeNeedsLocation')}</p>
                    <button
                      type="button"
                      className="btn btn-ink btn-sm mt-2"
                      onClick={() => setLocationOpen((open) => !open)}
                      aria-expanded={locationOpen}
                      aria-controls="home-location-panel"
                      data-testid="home-location-toggle"
                    >
                      <MapPin size={15} aria-hidden="true" />
                      {t('h2.useLocation')}
                    </button>
                    {locationOpen ? (
                      <div id="home-location-panel" className="mt-4">
                        <LocationControls
                          current={location}
                          onLocation={(next, precise) => {
                            setLocation(next, precise ?? null);
                            if (next) setLocationOpen(false);
                          }}
                          testIdPrefix="home-location"
                        />
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            )}

            {/* Single primary CTA */}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                className="btn btn-lime min-h-[3.4rem] w-full px-7 text-base sm:w-auto sm:text-lg"
                onClick={handleCta}
                disabled={mode === 'place' && placeLoading}
                data-testid="hero-roll"
              >
                {mode === 'place' && placeLoading ? (
                  <LoaderCircle size={21} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
                ) : mode === 'place' ? (
                  <MapPin size={21} aria-hidden="true" />
                ) : (
                  <Dices size={21} aria-hidden="true" />
                )}
                {mode === 'place' && placeLoading ? t('near.searching') : t('h2.cta')}
              </button>
              <Link to="/berdekatan" className="btn btn-ghost min-h-[3.4rem] px-5" data-testid="explore-nearby">
                {t('nav2.nearby')}
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* Optional cuisine discovery (dish mode) */}
          {mode === 'dish' ? (
            <div className="mt-5" data-testid="cuisine-discovery">
              <p className="font-display text-base font-bold leading-tight">{t('h2.discover')}</p>
              <p className="mt-0.5 text-xs leading-relaxed text-[var(--c-muted)]">{t('h2.discoverNote')}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {ALL_CUISINES.map((cuisine) => (
                  <button
                    key={cuisine}
                    type="button"
                    className="chip chip-sm"
                    aria-pressed={effectiveFilters.cuisine === cuisine}
                    onClick={() => {
                      updateBase({ ...base, cuisine: base.cuisine === cuisine ? null : cuisine });
                    }}
                    data-testid={`cuisine-${cuisine}`}
                  >
                    {CUISINE_LABELS[cuisine][lang]}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </section>

      {/* ── Result stage ─────────────────────────────────────── */}
      <div className="mx-auto max-w-[1120px] px-4 py-8 sm:px-6 md:py-12">
        <div ref={stageRef} className="scroll-mt-24 space-y-5" aria-live="off">
          <div className="sr-only" role="status" aria-live="polite">
            {mode === 'dish'
              ? spinning
                ? t('roulette.spinning')
                : showResultCard && pick
                  ? `${t('roulette.ready')} ${foodName(pick.choice.food, lang)}`
                  : showEmpty
                    ? t('result.empty.title')
                    : ''
              : placeLoading
                ? t('near.searching')
                : placePick
                  ? `${t('near.recommendation')}: ${placePick.choice.name}`
                  : ''}
          </div>

          {/* Dish mode */}
          {mode === 'dish' && revealed && spinning && reel.length > 0 ? (
            <Roulette key={reelRun} reel={reel} onSettled={handleSettled} />
          ) : null}

          {showResultCard && pick ? (
            <>
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="eyebrow">{t('roulette.eyebrow')}</p>
                  <h2 className="mt-1.5 font-display text-3xl font-bold leading-none tracking-[-0.03em] md:text-4xl">
                    {t('roulette.ready')}
                  </h2>
                </div>
                <p className="font-mono text-[11px] text-[var(--c-muted)]">
                  {t('brand.experiment')} · {FOOD_COUNT} {lang === 'ms' ? 'hidangan' : 'dishes'}
                </p>
              </div>
              <RecommendationCard
                result={pick}
                mode={effectiveFilters.mode}
                onReroll={() => rollDish(true)}
                onDetails={() => setDetailOpen(true)}
                googleMapsUrl={gmapsDishUrl}
              />
              <div className="flex flex-col gap-3 rounded-lg border-2 border-[var(--c-line)] bg-[var(--c-surface)] p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-display text-base font-bold leading-tight">{t('h2.nearbySuggestions')}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-[var(--c-muted)]">{t('h2.nearbySuggestionsNote')}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link to="/berdekatan" className="btn btn-ink btn-sm" data-testid="dish-nearby-link">
                    <MapPin size={15} aria-hidden="true" />
                    {t('nav2.nearby')}
                  </Link>
                  {gmapsDishUrl ? (
                    <a href={gmapsDishUrl} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm" data-testid="dish-gmaps-nearby">
                      <ExternalLink size={15} aria-hidden="true" />
                      {t('h2.tryGmaps')}
                    </a>
                  ) : null}
                </div>
              </div>
              <p className="text-xs leading-relaxed text-[var(--c-muted)]">{t('h2.gmapsNote')}</p>
              {dietaryPreference === 'halal' ? (
                <p className="text-xs leading-relaxed text-[var(--c-muted)]" data-testid="halal-gmaps-note">{t('near.halalGmapsNote')}</p>
              ) : null}
            </>
          ) : null}

          {showEmpty ? (
            <div className="card overflow-hidden" data-testid="empty-state" role="status">
              <div className="grid md:grid-cols-[1fr_auto] md:items-center">
                <div className="p-6 md:p-8">
                  <p className="eyebrow">{t('result.eyebrow')}</p>
                  <h2 className="mt-2 max-w-2xl font-display text-3xl font-bold leading-[0.98] tracking-[-0.03em] md:text-4xl">
                    {t('h2.noResultsDish')}
                  </h2>
                  <p className="mt-3 max-w-2xl text-[0.98rem] leading-relaxed text-[var(--c-muted)]">
                    {t('result.empty.body', { count: FOOD_COUNT })}
                  </p>
                  {dietaryPreference === 'halal' ? (
                    <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[var(--c-muted)]" data-testid="halal-empty-explanation">
                      {lang === 'ms'
                        ? 'Dalam mod Halal, hidangan yang mengandungi babi/alkohol atau resipi berbeza-beza dikecualikan. Tiada pensijilan rasmi disimpan dalam apl ini; sila semak '
                        : 'In Halal mode, dishes with pork/alcohol or variable recipes are excluded. No official certification is stored in this app; please check '}
                      <a href={OFFICIAL_HALAL_URL} target="_blank" rel="noopener noreferrer" className="font-semibold underline underline-offset-2 hover:text-[var(--c-hot-text)]">
                        halal.gov.my
                      </a>
                      {lang === 'ms' ? '.' : '.'}
                    </p>
                  ) : null}
                  {dietaryPreference === 'non_halal' ? (
                    <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[var(--c-muted)]">
                      {lang === 'ms'
                        ? 'Dalam mod Non-Halal, hanya hidangan yang direkodkan mengandungi bahan non-halal dipaparkan. Tiada hidangan lain dikelaskan sebagai non-halal.'
                        : 'In Non-Halal mode, only dishes recorded as containing non-halal ingredients are shown. Nothing else is classified as non-halal.'}
                    </p>
                  ) : null}
                  {relaxations.length > 0 ? (
                    <div className="mt-5">
                      <p className="label-mono">{t('result.empty.relaxTitle')}</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {relaxations.map((relax: Relaxation) => (
                          <button
                            key={relax.key}
                            type="button"
                            className="chip"
                            onClick={() => {
                              setBase(relax.filters);
                              if (relax.key === 'budget') setBudgetBand('free');
                              // Result stays revealed and re-derives immediately from the relaxed filters.
                            }}
                            data-testid={`relax-${relax.key}`}
                          >
                            <RotateCcw size={13} aria-hidden="true" />
                            {t(RELAX_KEYS[relax.key] ?? 'result.empty.relax.mode')}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
                <div className="flex h-full flex-col justify-center gap-3 border-t-2 border-[var(--c-line)] bg-[var(--c-surface-2)] p-6 md:w-64 md:border-l-2 md:border-t-0">
                  <Link to="/tetapan" className="btn btn-ghost w-full">{t('nav2.settings')}</Link>
                  <Link to="/katalog" className="btn btn-ghost w-full">{t('nav2.explore')}</Link>
                </div>
              </div>
            </div>
          ) : null}

          {/* Place mode */}
          {mode === 'place' && revealed && placeLoading ? (
            <div className="card flex items-center gap-3 p-5" role="status" data-testid="place-loading">
              <LoaderCircle size={20} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
              <p className="font-display text-lg font-bold">{t('near.searching')}</p>
            </div>
          ) : null}

          {mode === 'place' && revealed && !placeLoading && placeError ? (
            <div className="card p-5" role="alert" data-testid="place-error">
              <h2 className="font-display text-2xl font-bold leading-tight">{t('near.errorTitle')}</h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--c-muted)]">{t(PLACE_ERROR_KEYS[placeError])}</p>
              <p className="mt-2 text-sm leading-relaxed text-[var(--c-muted)]">{t('near.gmapsFallbackNote')}</p>
              {dietaryPreference === 'halal' ? (
                <p className="mt-2 text-xs leading-relaxed text-[var(--c-muted)]" data-testid="halal-gmaps-note">{t('near.halalGmapsNote')}</p>
              ) : null}
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" className="btn btn-lime btn-sm" onClick={() => void rollPlace(false)} data-testid="place-retry">
                  <RotateCcw size={15} aria-hidden="true" />
                  {t('near.retry')}
                </button>
                <a href={gmapsPlaceUrl} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm" data-testid="place-gmaps-fallback">
                  <ExternalLink size={15} aria-hidden="true" />
                  {t('h2.ctaGmaps')}
                </a>
              </div>
            </div>
          ) : null}

          {mode === 'place' && revealed && !placeLoading && !placeError && placePick ? (
            <>
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="eyebrow">{t('near.recommendation')}</p>
                  <h2 className="mt-1.5 font-display text-3xl font-bold leading-none tracking-[-0.03em] md:text-4xl">
                    {t('near.recommendation')}
                  </h2>
                  <p className="mt-2 text-sm text-[var(--c-muted)]">
                    {t('near.results', { count: placeEligible, km: radiusM / 1000 })} · {location?.label ?? ''}
                  </p>
                </div>
                <Link to="/berdekatan" className="btn btn-ghost btn-sm">
                  <MapPin size={15} aria-hidden="true" />
                  {t('near.openMap')}
                </Link>
              </div>
              <EstablishmentCard
                place={placePick.choice}
                variant="result"
                reasonKeys={placePick.reasons}
                onAnother={() => void rollPlace(true)}
              />
              {showGmapsMore ? (
                <div className="flex flex-col gap-3 rounded-lg border-2 border-[var(--c-line)] bg-[var(--c-surface)] p-4 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-sm leading-relaxed text-[var(--c-muted)]">{t('near.gmapsFallbackNote')}</p>
                  <a href={gmapsPlaceUrl} target="_blank" rel="noopener noreferrer" className="btn btn-ink btn-sm shrink-0" data-testid="place-gmaps-more">
                    <ExternalLink size={15} aria-hidden="true" />
                    {t('h2.tryGmaps')}
                  </a>
                </div>
              ) : null}
              {dietaryPreference === 'halal' ? (
                <p className="text-xs leading-relaxed text-[var(--c-muted)]" data-testid="halal-gmaps-note">{t('near.halalGmapsNote')}</p>
              ) : null}
              <p className="text-xs leading-relaxed text-[var(--c-muted)]">
                {t('near.autoNote')} · {t('map.attribution')}
              </p>
            </>
          ) : null}

          {mode === 'place' && revealed && !placeLoading && !placeError && !placePick ? (
            <div className="card p-5" data-testid="place-empty">
              <h2 className="font-display text-2xl font-bold leading-tight">{t('h2.noResultsPlace')}</h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--c-muted)]">
                {dietaryPreference === 'halal'
                  ? halalEmptyExplanation(lang, allowReportedHalal)
                  : placeRawCount === 0
                    ? t('near.gmapsEmptyNote')
                    : t('near.emptyBody')}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {dietaryPreference === 'halal' && !allowReportedHalal ? (
                  <button type="button" className="btn btn-ink btn-sm" onClick={() => {
                    setAllowReportedHalal(true);
                    resetResults();
                  }} data-testid="place-allow-reported">
                    {t('near.halalEmptyToggle')}
                  </button>
                ) : null}
                <a href={gmapsPlaceUrl} target="_blank" rel="noopener noreferrer" className="btn btn-lime btn-sm" data-testid="place-gmaps-fallback">
                  <ExternalLink size={15} aria-hidden="true" />
                  {t('h2.ctaGmaps')}
                </a>
                <Link to="/berdekatan" className="btn btn-ghost btn-sm">{t('nav2.nearby')}</Link>
              </div>
              {dietaryPreference === 'halal' ? (
                <p className="mt-3 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs leading-relaxed text-[var(--c-muted)]">
                  <ShieldCheck size={14} className="shrink-0" aria-hidden="true" />
                  <span>{t('near.jakimNote')}</span>
                  <a href={OFFICIAL_HALAL_URL} target="_blank" rel="noopener noreferrer" className="font-semibold underline underline-offset-2 hover:text-[var(--c-hot-text)]" data-testid="place-jakim-link">
                    halal.gov.my
                  </a>
                </p>
              ) : null}
              {dietaryPreference === 'halal' ? (
                <p className="mt-3 text-xs leading-relaxed text-[var(--c-muted)]" data-testid="halal-gmaps-note">{t('near.halalGmapsNote')}</p>
              ) : null}
              <p className="mt-3 text-xs leading-relaxed text-[var(--c-muted)]">{t('h2.gmapsNote')}</p>
            </div>
          ) : null}

          {!revealed ? (
            <div className="flex flex-col items-start justify-between gap-4 rounded-xl border-2 border-dashed border-[var(--c-line)] bg-[var(--c-surface)]/60 px-5 py-6 sm:flex-row sm:items-center md:px-7">
              <div className="flex items-start gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border-2 border-ink bg-ink text-lime" aria-hidden="true">
                  <Sparkles size={20} />
                </span>
                <div>
                  <p className="font-display text-xl font-bold leading-tight">{t('home.posterNote')}</p>
                  <p className="mt-1 text-sm text-[var(--c-muted)]">{t('how.step3Body')}</p>
                </div>
              </div>
              <Link to="/katalog" className="btn btn-ghost shrink-0" data-testid="explore-catalog">
                {t('nav2.explore')}
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
          ) : null}

          {activeCount > 0 || revealed ? (
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] text-[var(--c-muted)]">
              <ShieldCheck size={14} aria-hidden="true" />
              {t('how.disclaimer')}
            </p>
          ) : null}
        </div>

        {/* Advanced filters, secondary and collapsed by default */}
        <details className="card group mt-8 overflow-hidden" data-testid="advanced-filters">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 marker:hidden [&::-webkit-details-marker]:hidden">
            <span>
              <span className="block font-display text-xl font-bold leading-tight">{t('h2.advanced')}</span>
              <span className="mt-0.5 block text-xs leading-relaxed text-[var(--c-muted)]">{t('h2.advancedNote')}</span>
            </span>
            <ChevronDown size={20} className="shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <div className="space-y-6 border-t-2 border-[var(--c-line)] p-4 sm:p-5">
            <WeatherWidget onWeatherChange={handleWeatherChange} />
            {mode === 'dish' ? (
              <>
                <ModeSelector
                  active={base.mode}
                  onSelect={(nextMode: ModeId | null) => updateBase({ ...base, mode: nextMode })}
                />
                <FilterPanel
                  filters={effectiveFilters}
                  onChange={(next) => updateBase(next)}
                  onReset={() => {
                    setBase({ ...DEFAULT_FILTERS, weather: base.weather });
                    setBudgetBand('free');
                    resetResults();
                  }}
                />
              </>
            ) : (
              <p className="text-sm leading-relaxed text-[var(--c-muted)]">
                {lang === 'ms'
                  ? 'Dalam mod tempat, hanya pilihan diet, radius dan cuaca mempengaruhi cadangan. Penapis hidangan digunakan dalam mod "Nak makan apa?".'
                  : 'In place mode, only dietary preference, radius and weather affect suggestions. Dish filters apply in "What to eat?" mode.'}
              </p>
            )}
          </div>
        </details>
      </div>

      <FoodDetailModal
        food={detailFood}
        open={detailOpen && Boolean(detailFood)}
        onClose={() => setDetailOpen(false)}
        shareMode={effectiveFilters.mode}
        shareReasons={pick?.choice.reasons ?? []}
      />
    </>
  );
}

export default HomePage;
