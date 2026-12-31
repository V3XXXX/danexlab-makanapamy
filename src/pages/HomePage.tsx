import { useCallback, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, Check, Dices, RotateCcw, ShieldCheck, Sparkles, UtensilsCrossed, Wallet, WifiOff,
} from 'lucide-react';
import type { Food, ModeId, RecommendationFilters } from '@/types';
import { FOODS, FOOD_COUNT } from '@/data/foods';
import { MODE_KEYS, STATE_KEYS } from '@/data/meta';
import { useApp } from '@/context/AppContext';
import {
  buildRouletteReel, countActiveFilters, DEFAULT_FILTERS, getRelaxations, pickRecommendation,
  type PickResult, type Relaxation,
} from '@/lib/recommend';
import { foodName, type CopyKey } from '@/lib/i18n';
import { BrandMark } from '@/components/Brand';
import { WeatherWidget } from '@/components/WeatherWidget';
import { ModeSelector } from '@/components/ModeSelector';
import { FilterPanel, resetBaseFilters } from '@/components/FilterPanel';
import { Roulette } from '@/components/Roulette';
import { RecommendationCard } from '@/components/RecommendationCard';
import { FoodDetailModal } from '@/components/FoodDetailModal';

const TICKER_IDS = [
  'nasi-lemak', 'laksa-penang', 'roti-canai', 'nasi-kerabu', 'laksa-sarawak', 'char-kway-teow',
  'rendang-daging', 'satay', 'laksa-johor', 'mee-rebus', 'nasi-dagang', 'cendol-melaka',
  'teh-tarik', 'kolo-mee', 'bak-kut-teh', 'hinava',
];

const RELAX_KEYS: Record<string, CopyKey> = {
  mode: 'result.empty.relax.mode',
  budget: 'result.empty.relax.budget',
  meal: 'result.empty.relax.meal',
  state: 'result.empty.relax.state',
  mood: 'result.empty.relax.mood',
  category: 'result.empty.relax.category',
  diet: 'result.empty.relax.diet',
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

function Ticker() {
  const { lang } = useApp();
  const items = TICKER_IDS.map((id) => FOODS.find((food) => food.id === id))
    .filter((food): food is Food => Boolean(food))
    .map((food) => foodName(food, lang).toUpperCase());
  const group = (
    <div className="marquee-group">
      {items.map((item, index) => (
        <span key={`${item}-${index}`} className="flex items-center gap-4 px-4 py-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] md:text-xs">
          {item}
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-ink" aria-hidden="true" />
        </span>
      ))}
    </div>
  );
  return (
    <div className="marquee" aria-hidden="true">
      <div className="marquee-track">
        {group}
        {group}
      </div>
    </div>
  );
}

function HeroPoster() {
  const { t } = useApp();
  return (
    <div className="relative mx-auto w-full max-w-[420px] lg:max-w-none">
      <span className="tape -top-3 left-5 z-10">Edisi 001 · {t('brand.experiment')}</span>
      <div className="rotate-[1.2deg] overflow-hidden rounded-lg border-2 border-ink bg-ink text-paper shadow-[10px_10px_0_#D4FA45]">
        <div className="flex items-center justify-between gap-2 border-b border-paper/25 px-4 py-3 font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-lime">
          <span>DanexLab · Experiment 001</span>
          <span>Malaysia</span>
        </div>
        <div className="relative overflow-hidden px-5 pb-5 pt-5 sm:px-6 sm:pt-6">
          <div className="halftone-lime absolute -right-12 -top-10 h-44 w-44 rounded-full opacity-90" aria-hidden="true" />
          <div className="absolute -bottom-8 -left-10 h-36 w-36 rounded-full bg-chilli/90" aria-hidden="true" />
          <p className="relative font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-lime">
            {t('home.posterNote')}
          </p>
          <p className="relative mt-3 font-display text-[4.3rem] font-bold leading-[0.8] tracking-[-0.055em] text-paper sm:text-[5.3rem]">
            MAKAN
            <br />
            <span className="text-lime">APA</span>
            <br />
            MY<span className="text-chilli">?</span>
          </p>
          <div className="relative mt-5 flex items-end justify-between gap-3">
            <BrandMark size={94} className="-rotate-6" />
            <p className="pb-1 text-right font-mono text-[10px] font-medium uppercase leading-relaxed tracking-[0.12em] text-paper/75">
              Nasi lemak · Laksa
              <br />
              Roti canai · Dan lain-lain
            </p>
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 border-t-2 border-ink bg-lime px-4 py-3 text-ink">
          <p className="font-display text-sm font-bold leading-tight">Solving Malaysia&apos;s most unnecessary national crisis.</p>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-chilli" aria-hidden="true">
            <Sparkles size={15} />
          </span>
        </div>
      </div>
      <p className="mt-5 text-center font-mono text-[11px] leading-relaxed text-[var(--c-muted)] lg:text-left">
        {t('home.posterCaption')}
      </p>
    </div>
  );
}

function EmptyState({
  relaxations, onRelax, onReset, onRelaxAll,
}: {
  relaxations: Relaxation[];
  onRelax: (relax: Relaxation) => void;
  onReset: () => void;
  onRelaxAll: () => void;
}) {
  const { t } = useApp();
  return (
    <div className="card overflow-hidden" data-testid="empty-state" role="status">
      <div className="grid md:grid-cols-[1fr_auto] md:items-center">
        <div className="p-6 md:p-8">
          <p className="eyebrow">{t('result.eyebrow')}</p>
          <h2 className="mt-2 max-w-2xl font-display text-3xl font-bold leading-[0.98] tracking-[-0.03em] md:text-4xl">
            {t('result.empty.title')}
          </h2>
          <p className="mt-3 max-w-2xl text-[0.98rem] leading-relaxed text-[var(--c-muted)]">
            {t('result.empty.body', { count: FOOD_COUNT })}
          </p>
          {relaxations.length > 0 ? (
            <div className="mt-5">
              <p className="label-mono">{t('result.empty.relaxTitle')}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {relaxations.map((relax) => (
                  <button key={relax.key} type="button" className="chip" onClick={() => onRelax(relax)} data-testid={`relax-${relax.key}`}>
                    <RotateCcw size={13} aria-hidden="true" />
                    {t(RELAX_KEYS[relax.key] ?? 'result.empty.relax.mode')}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>
        <div className="flex h-full flex-col justify-center gap-3 border-t-2 border-[var(--c-line)] bg-[var(--c-surface-2)] p-6 md:w-64 md:border-l-2 md:border-t-0">
          <button type="button" className="btn btn-lime w-full" onClick={onRelaxAll}>
            {t('result.empty.resetAll')}
          </button>
          <button type="button" className="btn btn-ghost w-full" onClick={onReset}>
            {t('filters.clear')}
          </button>
        </div>
      </div>
    </div>
  );
}

export function HomePage() {
  const { t, lang } = useApp();
  const [filters, setFilters] = useState<RecommendationFilters>(DEFAULT_FILTERS);
  const [seed, setSeed] = useState('makanapamy');
  const [lastExcluded, setLastExcluded] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [reel, setReel] = useState<Food[]>([]);
  const [reelRun, setReelRun] = useState(0);
  const [detailOpen, setDetailOpen] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);

  const pick: PickResult | null = useMemo(
    () => pickRecommendation(FOODS, filters, seed, lastExcluded),
    [filters, seed, lastExcluded],
  );

  const updateFilters = useCallback((next: RecommendationFilters) => {
    setFilters(next);
    setSpinning(false);
  }, []);

  const handleWeatherChange = useCallback((kind: RecommendationFilters['weather']) => {
    setFilters((prev) => (prev.weather === kind ? prev : { ...prev, weather: kind }));
  }, []);

  const scrollToStage = useCallback(() => {
    window.setTimeout(() => {
      stageRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
    }, 60);
  }, []);

  const roll = useCallback(
    (excludeCurrent: boolean) => {
      const exclude = excludeCurrent && pick ? pick.choice.food.id : excludeCurrent ? lastExcluded : null;
      const nextSeed = makeSeed();
      const nextPick = pickRecommendation(FOODS, filters, nextSeed, exclude);
      const nextReel = nextPick ? buildRouletteReel(FOODS, filters, nextSeed, nextPick.choice.food, 12) : [];
      setLastExcluded(exclude);
      setSeed(nextSeed);
      setReel(nextReel);
      setReelRun((n) => n + 1);
      setRevealed(true);
      setSpinning(Boolean(nextPick));
      setDetailOpen(false);
      scrollToStage();
    },
    [filters, lastExcluded, pick, scrollToStage],
  );

  const handleSettled = useCallback(() => setSpinning(false), []);

  const handleModeSelect = useCallback(
    (mode: ModeId | null) => {
      updateFilters({ ...filters, mode });
    },
    [filters, updateFilters],
  );

  const resetAll = useCallback(() => {
    updateFilters(resetBaseFilters(filters));
  }, [filters, updateFilters]);

  const relaxations = useMemo(() => getRelaxations(filters), [filters]);
  const activeCount = countActiveFilters(filters);
  const relaxAll = () => {
    updateFilters({ ...DEFAULT_FILTERS, weather: filters.weather });
  };

  const detailFood = pick?.choice.food ?? null;
  const showResultCard = revealed && !spinning && pick != null;
  const showEmpty = revealed && !spinning && pick == null;

  return (
    <>
      {/* ── Hero ─────────────────────────────────────────────── */}
      <section className="relative overflow-hidden border-b-2 border-[var(--c-line)]">
        <div className="grid-lines absolute inset-0 opacity-70" aria-hidden="true" />
        <div className="relative mx-auto grid max-w-[1280px] gap-10 px-4 pb-12 pt-10 sm:px-6 md:pb-16 md:pt-14 lg:grid-cols-12 lg:items-center lg:gap-8 lg:pb-20 lg:pt-16">
          <div className="lg:col-span-7">
            <p className="eyebrow">{t('home.eyebrow')}</p>
            <h1 className="mt-4 font-display text-[3.15rem] font-bold leading-[0.86] tracking-[-0.05em] sm:text-7xl lg:text-[5.7rem] xl:text-[6.4rem]">
              {t('home.titleTop')}
              <br />
              <span className="relative inline-block">
                <span className="relative z-10">{t('home.titleAccent')}</span>
                <span className="absolute inset-x-[-0.04em] bottom-[0.04em] z-0 h-[0.34em] -rotate-1 bg-lime" aria-hidden="true" />
              </span>
              <br />
              <span className="text-[var(--c-hot-text)]">{t('home.titleSlab')}</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-[var(--c-muted)] sm:text-lg">{t('home.lead')}</p>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              <button
                type="button"
                className="btn btn-lime min-h-[3.35rem] px-6 text-base sm:text-lg"
                onClick={() => roll(revealed)}
                data-testid="hero-roll"
              >
                <Dices size={21} aria-hidden="true" />
                {t(revealed ? 'home.ctaReroll' : 'home.ctaRandom')}
              </button>
              <Link to="/katalog" className="btn btn-ghost min-h-[3.35rem] px-5" data-testid="explore-catalog">
                {t('home.ctaExplore')}
                <ArrowRight size={18} aria-hidden="true" />
              </Link>
            </div>

            <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold">
              {[t('home.trustFree'), t('home.trustNoSignup'), t('home.trustOffline')].map((item) => (
                <li key={item} className="flex items-center gap-1.5">
                  <span className="flex h-4 w-4 items-center justify-center rounded-sm border border-ink bg-lime text-ink">
                    <Check size={11} strokeWidth={3} aria-hidden="true" />
                  </span>
                  {item}
                </li>
              ))}
            </ul>

            <dl className="mt-8 grid grid-cols-2 gap-0 border-y-2 border-[var(--c-line)] sm:grid-cols-4" data-testid="hero-stats">
              <div className="border-b-2 border-r-2 border-[var(--c-line)] px-3 py-3.5 sm:border-b-0">
                <dt className="font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-[var(--c-muted)]">{t('home.statDishes')}</dt>
                <dd className="mt-1 font-display text-3xl font-bold leading-none tracking-[-0.03em]">{FOOD_COUNT}</dd>
              </div>
              <div className="border-b-2 border-[var(--c-line)] px-3 py-3.5 sm:border-b-0 sm:border-r-2">
                <dt className="font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-[var(--c-muted)]">{t('home.statStates')}</dt>
                <dd className="mt-1 font-display text-3xl font-bold leading-none tracking-[-0.03em]">{STATE_KEYS.length}</dd>
              </div>
              <div className="border-r-2 border-[var(--c-line)] px-3 py-3.5">
                <dt className="font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-[var(--c-muted)]">{t('home.statModes')}</dt>
                <dd className="mt-1 font-display text-3xl font-bold leading-none tracking-[-0.03em]">{MODE_KEYS.length}</dd>
              </div>
              <div className="px-3 py-3.5">
                <dt className="font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-[var(--c-muted)]">{t('home.statBudgetLabel')}</dt>
                <dd className="mt-1 font-display text-3xl font-bold leading-none tracking-[-0.03em]">{t('home.statBudgetValue')}</dd>
              </div>
            </dl>
          </div>

          <div className="lg:col-span-5">
            <HeroPoster />
          </div>
        </div>
      </section>

      <Ticker />

      {/* ── Interactive decision engine ──────────────────────── */}
      <div className="mx-auto max-w-[1280px] space-y-10 px-4 py-10 sm:px-6 md:space-y-14 md:py-16">
        <WeatherWidget onWeatherChange={handleWeatherChange} />
        <ModeSelector active={filters.mode} onSelect={handleModeSelect} />
        <FilterPanel filters={filters} onChange={updateFilters} onReset={resetAll} />

        <div ref={stageRef} className="scroll-mt-24 space-y-5" aria-live="off">
          <div className="sr-only" role="status" aria-live="polite">
            {spinning
              ? t('roulette.spinning')
              : showResultCard && pick
                ? `${t('roulette.ready')} ${foodName(pick.choice.food, lang)}`
                : showEmpty
                  ? t('result.empty.title')
                  : ''}
          </div>

          {revealed && spinning && reel.length > 0 ? (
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
                  {t('brand.experiment')} · {t('home.posterCaption')}
                </p>
              </div>
              <RecommendationCard
                result={pick}
                mode={filters.mode}
                onReroll={() => roll(true)}
                onDetails={() => setDetailOpen(true)}
              />
            </>
          ) : null}

          {showEmpty ? (
            <EmptyState
              relaxations={relaxations}
              onRelax={(relax) => updateFilters(relax.filters)}
              onReset={() => updateFilters({ ...DEFAULT_FILTERS, weather: filters.weather })}
              onRelaxAll={relaxAll}
            />
          ) : null}

          {!revealed ? (
            <div className="flex flex-col items-start justify-between gap-4 rounded-xl border-2 border-dashed border-[var(--c-line)] bg-[var(--c-surface)]/60 px-5 py-6 sm:flex-row sm:items-center md:px-7">
              <div className="flex items-start gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border-2 border-ink bg-ink text-lime" aria-hidden="true">
                  <UtensilsCrossed size={21} />
                </span>
                <div>
                  <p className="font-display text-xl font-bold leading-tight">{t('home.posterNote')}</p>
                  <p className="mt-1 text-sm text-[var(--c-muted)]">{t('how.step3Body')}</p>
                </div>
              </div>
              <button type="button" className="btn btn-lime shrink-0" onClick={() => roll(false)}>
                <Dices size={18} aria-hidden="true" />
                {t('home.ctaRandom')}
              </button>
            </div>
          ) : null}

          {activeCount > 0 || revealed ? (
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] text-[var(--c-muted)]">
              <ShieldCheck size={14} aria-hidden="true" />
              {t('how.disclaimer')}
            </p>
          ) : null}
        </div>
      </div>

      {/* ── How it works ─────────────────────────────────────── */}
      <section className="border-y-2 border-ink bg-ink text-paper" aria-labelledby="how-title">
        <div className="mx-auto max-w-[1280px] px-4 py-12 sm:px-6 md:py-16">
          <div className="grid gap-8 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <p className="eyebrow eyebrow-light">{t('how.eyebrow')}</p>
              <h2 id="how-title" className="mt-3 font-display text-4xl font-bold leading-[0.92] tracking-[-0.035em] md:text-5xl">
                {t('how.title')}
              </h2>
              <p className="mt-4 max-w-sm text-sm leading-relaxed text-paper/75">{t('how.disclaimer')}</p>
              <div className="mt-6 flex flex-wrap gap-2">
                <span className="tag tag-lime">Open-Meteo</span>
                <span className="tag border-paper/40 bg-transparent text-paper">OpenStreetMap</span>
                <span className="tag border-paper/40 bg-transparent text-paper">Wikimedia Commons</span>
                <span className="tag border-paper/40 bg-transparent text-paper">Tiada AI</span>
              </div>
            </div>
            <ol className="grid gap-4 sm:grid-cols-3 lg:col-span-8">
              {([
                ['01', 'how.step1Title', 'how.step1Body', Wallet],
                ['02', 'how.step2Title', 'how.step2Body', Dices],
                ['03', 'how.step3Title', 'how.step3Body', UtensilsCrossed],
              ] as const).map(([num, titleKey, bodyKey, Icon]) => (
                <li key={num} className="flex flex-col rounded-xl border-2 border-paper/30 bg-paper/[0.04] p-5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold tracking-[0.12em] text-lime">{num}</span>
                    <Icon size={22} className="text-lime" aria-hidden="true" />
                  </div>
                  <h3 className="mt-6 font-display text-2xl font-bold leading-none tracking-[-0.02em]">{t(titleKey)}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-paper/75">{t(bodyKey)}</p>
                </li>
              ))}
            </ol>
          </div>
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-paper/20 pt-5">
            <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-paper/60">
              {t('home.statBudgetValue')} · {t('home.trustNoSignup')} · {t('home.trustOffline')} <WifiOff size={12} className="ml-1 inline" aria-hidden="true" />
            </p>
            <Link to="/katalog" className="btn btn-lime btn-sm">
              {t('home.ctaExplore')}
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      <FoodDetailModal
        food={detailFood}
        open={detailOpen && Boolean(detailFood)}
        onClose={() => setDetailOpen(false)}
        shareMode={filters.mode}
        shareReasons={pick?.choice.reasons ?? []}
      />
    </>
  );
}
