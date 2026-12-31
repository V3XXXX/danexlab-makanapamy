import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Check, ChevronRight, Dices, RotateCcw, Stamp, Trash2 } from 'lucide-react';
import type { Food, StateKey } from '@/types';
import { FOODS, FOOD_COUNT, FOOD_BY_ID } from '@/data/foods';
import { STATE_KEYS } from '@/data/meta';
import { useApp } from '@/context/AppContext';
import { stateLabel } from '@/lib/i18n';
import { formatPercent } from '@/lib/format';
import { FoodCard } from '@/components/FoodCard';
import { FoodDetailModal } from '@/components/FoodDetailModal';

type PassportFilter = 'all' | 'untried' | 'tried';
type PassportRegion = StateKey | 'nationwide';

// Passport lists use a state's own dishes. Federal territories without a primary dish yet
// (currently Putrajaya) fall back to non-nationwide dishes explicitly associated with that territory.
const PRIMARY_BY_STATE: Record<StateKey, Food[]> = STATE_KEYS.reduce(
  (acc, state) => {
    const primary = FOODS.filter((food) => food.state === state);
    acc[state] = primary.length > 0
      ? primary
      : FOODS.filter((food) => food.state !== 'nationwide' && food.states.includes(state));
    return acc;
  },
  {} as Record<StateKey, Food[]>,
);

const NATIONWIDE_DISHES = FOODS.filter((food) => food.state === 'nationwide');

export function PassportPage() {
  const { t, lang, passport, toggleTried } = useApp();
  const [filter, setFilter] = useState<PassportFilter>('all');
  const [selected, setSelected] = useState<PassportRegion>('kuala_lumpur');
  const [confirming, setConfirming] = useState(false);
  const [detailFood, setDetailFood] = useState<Food | null>(null);

  const triedSet = useMemo(() => new Set(passport.filter((id) => FOOD_BY_ID.has(id))), [passport]);
  const triedCount = triedSet.size;
  const overallPercent = formatPercent(triedCount, FOOD_COUNT);

  const visitedStates = useMemo(
    () =>
      new Set(
        STATE_KEYS.filter((state) =>
          FOODS.some((food) => triedSet.has(food.id) && (food.state === state || food.states.includes(state))),
        ),
      ),
    [triedSet],
  );

  const regionDishes = selected === 'nationwide' ? NATIONWIDE_DISHES : PRIMARY_BY_STATE[selected];
  const regionTried = regionDishes.filter((food) => triedSet.has(food.id));
  const regionDone = regionDishes.length > 0 && regionTried.length === regionDishes.length;

  const filteredDishes = regionDishes.filter((food) => {
    if (filter === 'tried') return triedSet.has(food.id);
    if (filter === 'untried') return !triedSet.has(food.id);
    return true;
  });

  const resetPassport = () => {
    for (const id of triedSet) toggleTried(id);
    setConfirming(false);
  };

  const filterButtons: Array<{ id: PassportFilter; label: string }> = [
    { id: 'all', label: t('passport.filterAll') },
    { id: 'untried', label: t('passport.filterUntried') },
    { id: 'tried', label: t('passport.filterTried') },
  ];

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 md:py-12">
      <header className="max-w-3xl">
        <p className="eyebrow">{t('passport.eyebrow')}</p>
        <h1 className="mt-3 font-display text-4xl font-bold leading-[0.9] tracking-[-0.04em] sm:text-5xl md:text-6xl">
          {t('passport.title')}
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-[var(--c-muted)] sm:text-lg">{t('passport.lead')}</p>
      </header>

      {/* Overall progress */}
      <section className="card mt-8 overflow-hidden" aria-labelledby="passport-overall" data-testid="passport-summary">
        <div className="grid gap-0 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
          <div className="p-6 md:p-8">
            <p className="eyebrow">{t('passport.overall')}</p>
            <div className="mt-3 flex flex-wrap items-end gap-x-4 gap-y-1">
              <p className="font-display text-6xl font-bold leading-[0.82] tracking-[-0.05em] sm:text-7xl" data-testid="passport-tried-count">
                {triedCount}
                <span className="text-[var(--c-muted)]">/{FOOD_COUNT}</span>
              </p>
              <p className="pb-1 font-mono text-xs font-medium uppercase tracking-[0.08em] text-[var(--c-muted)]">
                {t('passport.ofDishes', { tried: triedCount, total: FOOD_COUNT })}
              </p>
            </div>
            <div
              className="mt-5 h-5 w-full overflow-hidden rounded-full border-2 border-[var(--c-line)] bg-[var(--c-surface-2)]"
              role="progressbar"
              aria-label={t('passport.progressAria')}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={overallPercent}
            >
              <div className="h-full rounded-full bg-lime transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${overallPercent}%` }} />
            </div>
            <p className="mt-2 font-mono text-[11px] text-[var(--c-muted)]">{overallPercent}% · {t('passport.ofDishes', { tried: triedCount, total: FOOD_COUNT })}</p>

            <div className="mt-5 flex flex-wrap gap-2">
              <span className="tag tag-lime">
                <Stamp size={12} aria-hidden="true" />
                {t('passport.statesVisited', { visited: visitedStates.size, total: STATE_KEYS.length })}
              </span>
              <Link to="/" className="btn btn-ghost btn-sm">
                <Dices size={15} aria-hidden="true" />
                {t('fav.emptyCta')}
              </Link>
            </div>
          </div>

          <div className="halftone-lime flex flex-col justify-between gap-4 border-t-2 border-ink p-6 text-ink md:border-l-2 md:border-t-0 md:p-8">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em]">DanexLab · MakanApaMY</p>
                <p className="mt-1 font-display text-3xl font-bold leading-[0.95] tracking-[-0.03em]">
                  {triedCount === FOOD_COUNT
                    ? lang === 'ms'
                      ? 'Wira Makanan Malaysia!'
                      : 'Malaysian Food Hero!'
                    : visitedStates.size === STATE_KEYS.length
                      ? lang === 'ms'
                        ? 'Semua negeri dah dicop!'
                        : 'Every state stamped!'
                      : t('passport.overall')}
                </p>
              </div>
              <Award size={34} className="shrink-0" aria-hidden="true" />
            </div>
            <div className="flex items-end justify-between gap-3">
              <p className="font-mono text-xs font-semibold uppercase leading-relaxed tracking-[0.1em]">
                {t('brand.tagline')}
              </p>
              <span className="stamp stamp-visited rotate-0 bg-paper text-lg">{triedCount}/{FOOD_COUNT}</span>
            </div>
          </div>
        </div>
      </section>

      {/* State grid */}
      <section className="mt-10" aria-labelledby="passport-states-title">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow">{t('passport.eyebrow')}</p>
            <h2 id="passport-states-title" className="mt-2 font-display text-3xl font-bold leading-none tracking-[-0.03em] sm:text-4xl">
              {t('passport.allStates')}
            </h2>
          </div>
          {triedCount > 0 ? (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirming(true)}>
              <Trash2 size={15} aria-hidden="true" />
              {t('passport.reset')}
            </button>
          ) : null}
        </div>

        {confirming ? (
          <div role="alertdialog" aria-labelledby="passport-confirm-title" className="card mt-4 flex flex-col gap-4 border-[var(--c-hot)] p-5 sm:flex-row sm:items-center sm:justify-between">
            <p id="passport-confirm-title" className="font-semibold leading-snug">{t('passport.resetConfirm')}</p>
            <div className="flex shrink-0 gap-2">
              <button type="button" className="btn btn-hot btn-sm" onClick={resetPassport} data-testid="passport-reset-confirm">
                {t('common.confirm')}
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirming(false)}>
                {t('common.cancel')}
              </button>
            </div>
          </div>
        ) : null}

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-testid="passport-states">
          {STATE_KEYS.map((state) => {
            const dishes = PRIMARY_BY_STATE[state];
            const tried = dishes.filter((food) => triedSet.has(food.id)).length;
            const percent = formatPercent(tried, dishes.length);
            const visited = visitedStates.has(state);
            const done = dishes.length > 0 && tried === dishes.length;
            const isSelected = selected === state;
            return (
              <button
                key={state}
                type="button"
                onClick={() => setSelected(state)}
                aria-pressed={isSelected}
                data-testid={`passport-state-${state}`}
                className={`group relative flex flex-col rounded-xl border-2 p-4 text-left transition-all duration-150 ${
                  isSelected
                    ? '-translate-y-0.5 border-[var(--c-active-line)] bg-[var(--c-active-bg)] text-[var(--c-active-fg)] shadow-[5px_5px_0_#FF6347]'
                    : 'border-[var(--c-line)] bg-[var(--c-surface)] text-[var(--c-fg)] shadow-[4px_4px_0_var(--c-shadow)] hover:-translate-y-0.5 hover:shadow-[6px_6px_0_var(--c-shadow)]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-display text-xl font-bold leading-none tracking-[-0.02em]">{stateLabel(state, lang)}</h3>
                  {done ? (
                    <span className="stamp stamp-visited rotate-0 shrink-0 !px-1.5 !py-0.5 !text-[9px]">{t('passport.visited')}</span>
                  ) : visited ? (
                    <span className={`stamp rotate-0 shrink-0 !px-1.5 !py-0.5 !text-[9px] ${isSelected ? '!border-lime !text-lime' : ''}`}>{t('passport.visited')}</span>
                  ) : (
                    <span className={`stamp rotate-0 shrink-0 !px-1.5 !py-0.5 !text-[9px] ${isSelected ? '!border-lime !text-lime' : '!border-[var(--c-muted)] !text-[var(--c-muted)]'}`}>
                      {t('passport.unvisited')}
                    </span>
                  )}
                </div>
                <p className={`mt-3 font-mono text-[11px] ${isSelected ? 'opacity-85' : 'text-[var(--c-muted)]'}`}>
                  {t('passport.stateProgress', { tried, total: dishes.length })}
                </p>
                <div
                  className={`mt-2 h-2 w-full overflow-hidden rounded-full border ${isSelected ? 'border-lime/60 bg-black/30' : 'border-[var(--c-line)] bg-[var(--c-surface-2)]'}`}
                  role="progressbar"
                  aria-label={`${stateLabel(state, lang)}: ${t('passport.stateProgress', { tried, total: dishes.length })}`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={percent}
                >
                  <div className="h-full bg-lime" style={{ width: `${percent}%` }} />
                </div>
                <p className={`mt-3 flex items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] ${isSelected ? 'text-lime' : 'text-[var(--c-hot-text)]'}`}>
                  {done ? t('passport.stateDone') : t('passport.viewState')}
                  <ChevronRight size={12} aria-hidden="true" />
                </p>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setSelected('nationwide')}
            aria-pressed={selected === 'nationwide'}
            data-testid="passport-state-nationwide"
            className={`group relative flex flex-col rounded-xl border-2 p-4 text-left transition-all duration-150 ${
              selected === 'nationwide'
                ? '-translate-y-0.5 border-[var(--c-active-line)] bg-[var(--c-active-bg)] text-[var(--c-active-fg)] shadow-[5px_5px_0_#FF6347]'
                : 'border-[var(--c-line)] bg-[var(--c-surface)] text-[var(--c-fg)] shadow-[4px_4px_0_var(--c-shadow)] hover:-translate-y-0.5 hover:shadow-[6px_6px_0_var(--c-shadow)]'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-display text-xl font-bold leading-none tracking-[-0.02em]">{t('passport.nationwideTitle')}</h3>
              <span className={`stamp rotate-0 shrink-0 !px-1.5 !py-0.5 !text-[9px] ${selected === 'nationwide' ? '!border-lime !text-lime' : ''}`}>
                {t('passport.visited')}: {NATIONWIDE_DISHES.filter((food) => triedSet.has(food.id)).length}
              </span>
            </div>
            <p className={`mt-3 text-xs leading-snug ${selected === 'nationwide' ? 'opacity-85' : 'text-[var(--c-muted)]'}`}>
              {t('passport.nationwideNote')}
            </p>
            <p className={`mt-3 font-mono text-[11px] ${selected === 'nationwide' ? 'opacity-85' : 'text-[var(--c-muted)]'}`}>
              {t('passport.stateProgress', {
                tried: NATIONWIDE_DISHES.filter((food) => triedSet.has(food.id)).length,
                total: NATIONWIDE_DISHES.length,
              })}
            </p>
            <p className={`mt-auto flex items-center gap-1 pt-3 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] ${selected === 'nationwide' ? 'text-lime' : 'text-[var(--c-hot-text)]'}`}>
              {t('passport.viewState')}
              <ChevronRight size={12} aria-hidden="true" />
            </p>
          </button>
        </div>
      </section>

      {/* Selected region dishes */}
      <section className="mt-10" aria-labelledby="passport-region-title" data-testid="passport-region">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="eyebrow">{selected === 'nationwide' ? t('passport.nationwideTitle') : t('passport.eyebrow')}</p>
            <h2 id="passport-region-title" className="mt-2 font-display text-3xl font-bold leading-none tracking-[-0.03em] sm:text-4xl">
              {selected === 'nationwide' ? t('passport.nationwideTitle') : stateLabel(selected, lang)}
            </h2>
            <p className="mt-2 text-sm text-[var(--c-muted)]">
              {selected === 'nationwide'
                ? t('passport.nationwideNote')
                : t('passport.stateProgress', { tried: regionTried.length, total: regionDishes.length })}
            </p>
            {regionDone ? (
              <p className="mt-2 inline-flex items-center gap-1.5 rounded-md border-2 border-ink bg-lime px-2.5 py-1 text-xs font-bold text-ink">
                <Check size={14} aria-hidden="true" />
                {t('passport.stateDone')}
              </p>
            ) : null}
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label={t('passport.filterAll')}>
            {filterButtons.map((button) => (
              <button
                key={button.id}
                type="button"
                className="chip"
                aria-pressed={filter === button.id}
                onClick={() => setFilter(button.id)}
              >
                {button.label}
              </button>
            ))}
          </div>
        </div>

        {filteredDishes.length === 0 ? (
          <div className="card mt-5 flex flex-col items-start gap-3 p-6">
            <p className="font-display text-xl font-bold leading-tight">{t('passport.noDishes')}</p>
            {filter !== 'all' ? (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setFilter('all')}>
                <RotateCcw size={14} aria-hidden="true" />
                {t('passport.filterAll')}
              </button>
            ) : null}
          </div>
        ) : (
          <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" data-testid="passport-grid">
            {filteredDishes.map((food) => (
              <FoodCard key={food.id} food={food} onOpen={setDetailFood} showPassportToggle />
            ))}
          </div>
        )}
      </section>

      <FoodDetailModal food={detailFood} open={Boolean(detailFood)} onClose={() => setDetailFood(null)} />
    </div>
  );
}

export default PassportPage;
