import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { RotateCcw, Search, X } from 'lucide-react';
import type { Category, DietFilters, Food, StateKey } from '@/types';
import { FOODS, FOOD_COUNT, DATASET_STATS } from '@/data/foods';
import { CATEGORY_KEYS, STATE_KEYS } from '@/data/meta';
import { useApp } from '@/context/AppContext';
import { CATEGORY_LABELS, foodName, stateLabel } from '@/lib/i18n';
import { passesDiet } from '@/lib/recommend';
import { FoodCard } from '@/components/FoodCard';
import { FoodDetailModal } from '@/components/FoodDetailModal';

type DietChoice = 'any' | 'veg' | 'noPork' | 'noBeef' | 'noSeafood';
type SortKey = 'name' | 'priceLow' | 'priceHigh' | 'state';

const PAGE_SIZE = 24;

const DIET_CHOICES: Record<DietChoice, Partial<DietFilters>> = {
  any: {},
  veg: { vegetarian: true },
  noPork: { noPork: true },
  noBeef: { noBeef: true },
  noSeafood: { noSeafood: true },
};

function dietFiltersFor(choice: DietChoice): DietFilters {
  return {
    vegetarian: false,
    vegan: false,
    noPork: false,
    noBeef: false,
    noSeafood: false,
    ...DIET_CHOICES[choice],
  };
}

function matchesQuery(food: Food, needle: string, lang: 'ms' | 'en'): boolean {
  if (!needle) return true;
  const haystack = [
    food.nameMs, food.nameEn, food.descMs, food.descEn, food.id,
    stateLabel(food.state, 'ms'), stateLabel(food.state, 'en'),
    CATEGORY_LABELS[food.category].ms, CATEGORY_LABELS[food.category].en,
    ...food.community,
  ].join(' ').toLowerCase();
  const terms = needle.toLowerCase().split(/\s+/).filter(Boolean);
  void lang;
  return terms.every((term) => haystack.includes(term));
}

export function CataloguePage() {
  const { t, lang } = useApp();
  const [searchParams] = useSearchParams();
  const initialCategory = searchParams.get('category');
  const initialState = searchParams.get('state');
  const initialQuery = searchParams.get('q') ?? '';

  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState<Category | 'all'>(
    initialCategory && (CATEGORY_KEYS as string[]).includes(initialCategory) ? (initialCategory as Category) : 'all',
  );
  const [state, setState] = useState<StateKey | 'all'>(
    initialState && (STATE_KEYS as string[]).includes(initialState) ? (initialState as StateKey) : 'all',
  );
  const [diet, setDiet] = useState<DietChoice>('any');
  const [sort, setSort] = useState<SortKey>('name');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [selected, setSelected] = useState<Food | null>(null);

  const filtered = useMemo(() => {
    const dietFilters = dietFiltersFor(diet);
    const trimmed = query.trim();
    const list = FOODS.filter((food) => {
      if (category !== 'all' && food.category !== category) return false;
      if (state !== 'all' && food.state !== state && !food.states.includes(state)) return false;
      if (!passesDiet(food, dietFilters)) return false;
      return matchesQuery(food, trimmed, lang);
    });
    const byName = (a: Food, b: Food) => foodName(a, lang).localeCompare(foodName(b, lang), lang);
    const sorted = [...list];
    if (sort === 'name') sorted.sort(byName);
    else if (sort === 'priceLow') sorted.sort((a, b) => a.priceMin - b.priceMin || a.priceMax - b.priceMax || byName(a, b));
    else if (sort === 'priceHigh') sorted.sort((a, b) => b.priceMax - a.priceMax || b.priceMin - a.priceMin || byName(a, b));
    else sorted.sort((a, b) => stateLabel(a.state, lang).localeCompare(stateLabel(b.state, lang), lang) || byName(a, b));
    return sorted;
  }, [category, state, diet, query, sort, lang]);

  const visible = filtered.slice(0, visibleCount);
  const hasFilters = query.trim() !== '' || category !== 'all' || state !== 'all' || diet !== 'any';

  const resetPaging = () => setVisibleCount(PAGE_SIZE);

  const clearAll = () => {
    setQuery('');
    setCategory('all');
    setState('all');
    setDiet('any');
    setSort('name');
    resetPaging();
  };

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 md:py-12">
      <header className="max-w-3xl">
        <p className="eyebrow">{t('catalog.eyebrow')}</p>
        <h1 className="mt-3 font-display text-4xl font-bold leading-[0.9] tracking-[-0.04em] sm:text-5xl md:text-6xl">
          {t('catalog.title')}
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-[var(--c-muted)] sm:text-lg">
          {t('catalog.lead', { count: FOOD_COUNT })}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <span className="tag tag-lime">{DATASET_STATS.withPhotos} {lang === 'ms' ? 'foto' : 'photos'}</span>
          <span className="tag">{DATASET_STATS.fallback} {lang === 'ms' ? 'ilustrasi' : 'illustrations'}</span>
          <span className="tag">{CATEGORY_KEYS.length} {lang === 'ms' ? 'kategori' : 'categories'}</span>
          <span className="tag">{STATE_KEYS.length} {lang === 'ms' ? 'negeri & wilayah' : 'states & FTs'}</span>
        </div>
      </header>

      <section className="card mt-8 overflow-hidden" aria-label={t('catalog.searchLabel')} data-testid="catalog-controls">
        <div className="grid gap-4 p-5 md:grid-cols-12 md:p-6">
          <div className="md:col-span-5">
            <label htmlFor="catalog-search" className="label-mono mb-1.5 block">
              {t('catalog.searchLabel')}
            </label>
            <div className="relative">
              <Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--c-muted)]" aria-hidden="true" />
              <input
                id="catalog-search"
                type="search"
                className="field pl-10"
                placeholder={t('catalog.searchPlaceholder')}
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  resetPaging();
                }}
                autoComplete="off"
              />
            </div>
          </div>

          <div className="md:col-span-3">
            <label htmlFor="catalog-state" className="label-mono mb-1.5 block">{t('filters.state')}</label>
            <select
              id="catalog-state"
              className="field"
              value={state}
              onChange={(event) => {
                setState(event.target.value === 'all' ? 'all' : (event.target.value as StateKey));
                resetPaging();
              }}
            >
              <option value="all">{t('filters.anyState')}</option>
              {STATE_KEYS.map((key) => (
                <option key={key} value={key}>{stateLabel(key, lang)}</option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="catalog-diet" className="label-mono mb-1.5 block">{t('catalog.dietFilter')}</label>
            <select
              id="catalog-diet"
              className="field"
              value={diet}
              onChange={(event) => {
                setDiet(event.target.value as DietChoice);
                resetPaging();
              }}
            >
              <option value="any">{t('catalog.anyDiet')}</option>
              <option value="veg">{t('catalog.veg')}</option>
              <option value="noPork">{t('catalog.avoidPork')}</option>
              <option value="noBeef">{t('catalog.avoidBeef')}</option>
              <option value="noSeafood">{t('catalog.avoidSeafood')}</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="catalog-sort" className="label-mono mb-1.5 block">{t('catalog.sortLabel')}</label>
            <select
              id="catalog-sort"
              className="field"
              value={sort}
              onChange={(event) => {
                setSort(event.target.value as SortKey);
                resetPaging();
              }}
            >
              <option value="name">{t('catalog.sortName')}</option>
              <option value="priceLow">{t('catalog.sortPriceLow')}</option>
              <option value="priceHigh">{t('catalog.sortPriceHigh')}</option>
              <option value="state">{t('catalog.sortState')}</option>
            </select>
          </div>
        </div>

        <div className="border-t-2 border-[var(--c-line)] bg-[var(--c-surface-2)] px-5 py-4 md:px-6">
          <div className="flex flex-wrap gap-2" role="group" aria-label={t('filters.category')}>
            <button
              type="button"
              className="chip"
              aria-pressed={category === 'all'}
              onClick={() => {
                setCategory('all');
                resetPaging();
              }}
            >
              {t('catalog.all')}
            </button>
            {CATEGORY_KEYS.map((key) => (
              <button
                key={key}
                type="button"
                className="chip"
                aria-pressed={category === key}
                onClick={() => {
                  setCategory(key);
                  resetPaging();
                }}
              >
                {CATEGORY_LABELS[key][lang]}
              </button>
            ))}
          </div>
        </div>
      </section>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <p className="font-mono text-xs text-[var(--c-muted)]" data-testid="catalog-results" role="status" aria-live="polite">
          {t('catalog.results', { shown: visible.length, total: filtered.length })}
        </p>
        {hasFilters ? (
          <button type="button" className="btn btn-ghost btn-sm" onClick={clearAll}>
            {query.trim() ? <X size={14} aria-hidden="true" /> : <RotateCcw size={14} aria-hidden="true" />}
            {t('catalog.clear')}
          </button>
        ) : null}
      </div>

      {visible.length > 0 ? (
        <>
          <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" data-testid="catalog-grid">
            {visible.map((food) => (
              <FoodCard key={food.id} food={food} onOpen={setSelected} />
            ))}
          </div>
          {visible.length < filtered.length ? (
            <div className="mt-8 flex flex-col items-center gap-2">
              <button
                type="button"
                className="btn btn-ink"
                onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
                data-testid="catalog-load-more"
              >
                {t('catalog.loadMore')}
              </button>
              <p className="font-mono text-[11px] text-[var(--c-muted)]">
                {t('catalog.results', { shown: visible.length, total: filtered.length })}
              </p>
            </div>
          ) : null}
        </>
      ) : (
        <div className="card mt-4 p-8 text-center" data-testid="catalog-empty">
          <p className="font-display text-2xl font-bold leading-tight tracking-[-0.02em]">{t('catalog.noResultsTitle')}</p>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[var(--c-muted)]">{t('catalog.noResultsBody')}</p>
          <button type="button" className="btn btn-lime mt-5" onClick={clearAll}>
            {t('catalog.clear')}
          </button>
        </div>
      )}

      <p className="mt-10 rounded-lg border-2 border-dashed border-[var(--c-line)] px-4 py-3 text-xs leading-relaxed text-[var(--c-muted)]">
        {t('detail.estimateNote')} {t('detail.dietNote')}
      </p>

      <FoodDetailModal food={selected} open={Boolean(selected)} onClose={() => setSelected(null)} />
    </div>
  );
}

export default CataloguePage;
