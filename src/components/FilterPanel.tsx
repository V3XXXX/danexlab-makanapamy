import { RotateCcw } from 'lucide-react';
import type { Category, Meal, Mood, RecommendationFilters, StateKey } from '@/types';
import {
  CATEGORY_KEYS, MEAL_KEYS, MOOD_KEYS, PRICE_BOUNDS, STATE_KEYS,
} from '@/data/meta';
import { useApp } from '@/context/AppContext';
import {
  CATEGORY_LABELS, MEAL_LABELS, MOOD_LABELS, STATE_LABELS,
} from '@/lib/i18n';
import { countActiveFilters, DEFAULT_FILTERS, EMPTY_DIET, hasDietFilters } from '@/lib/recommend';

const BUDGET_OPTIONS = [3, 5, 6, 8, 10, 15, 20, 30, 50];

interface FilterPanelProps {
  filters: RecommendationFilters;
  onChange: (next: RecommendationFilters) => void;
  onReset: () => void;
}

export function FilterPanel({ filters, onChange, onReset }: FilterPanelProps) {
  const { t, lang } = useApp();
  const activeCount = countActiveFilters(filters);

  const setDiet = (key: keyof typeof EMPTY_DIET) => {
    onChange({ ...filters, diet: { ...filters.diet, [key]: !filters.diet[key] } });
  };

  return (
    <section className="card overflow-hidden" aria-labelledby="filters-title" data-testid="filter-panel">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-[var(--c-line)] px-5 py-5 md:px-7 md:py-6">
        <div className="max-w-2xl">
          <p className="eyebrow">{t('filters.eyebrow')}</p>
          <h2 id="filters-title" className="mt-2 font-display text-3xl font-bold leading-[0.98] tracking-[-0.03em] md:text-4xl">
            {t('filters.title')}
          </h2>
          <p className="mt-2.5 text-sm leading-relaxed text-[var(--c-muted)]">{t('filters.lead')}</p>
        </div>
        <span className="tag" data-testid="active-filter-count">
          {t('filters.activeCount', { count: activeCount })}
        </span>
      </div>

      <div className="p-5 md:p-7">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label htmlFor="filter-budget" className="label-mono mb-1.5 block">{t('filters.budget')}</label>
            <select
              id="filter-budget"
              data-testid="filter-budget"
              className="field"
              value={filters.budgetMax == null ? 'any' : String(filters.budgetMax)}
              onChange={(event) => {
                const value = event.target.value;
                const parsed = value === 'any' ? null : Math.min(PRICE_BOUNDS.max, Math.max(PRICE_BOUNDS.min, Number(value)));
                onChange({ ...filters, budgetMax: parsed == null || Number.isNaN(parsed) ? null : parsed });
              }}
            >
              <option value="any">{t('filters.anyBudget')}</option>
              {BUDGET_OPTIONS.map((amount) => (
                <option key={amount} value={amount}>RM{amount}</option>
              ))}
            </select>
            <p className="mt-1.5 text-[11px] leading-snug text-[var(--c-muted)]">{t('filters.budgetHint')}</p>
          </div>

          <div>
            <label htmlFor="filter-meal" className="label-mono mb-1.5 block">{t('filters.meal')}</label>
            <select
              id="filter-meal"
              data-testid="filter-meal"
              className="field"
              value={filters.meal ?? 'any'}
              onChange={(event) => onChange({ ...filters, meal: event.target.value === 'any' ? null : (event.target.value as Meal) })}
            >
              <option value="any">{t('filters.anyMeal')}</option>
              {MEAL_KEYS.map((meal) => (
                <option key={meal} value={meal}>{MEAL_LABELS[meal][lang]}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-state" className="label-mono mb-1.5 block">{t('filters.state')}</label>
            <select
              id="filter-state"
              data-testid="filter-state"
              className="field"
              value={filters.state ?? 'any'}
              onChange={(event) => onChange({ ...filters, state: event.target.value === 'any' ? null : (event.target.value as StateKey) })}
            >
              <option value="any">{t('filters.anyState')}</option>
              {STATE_KEYS.map((state) => (
                <option key={state} value={state}>{STATE_LABELS[state][lang]}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-mood" className="label-mono mb-1.5 block">{t('filters.mood')}</label>
            <select
              id="filter-mood"
              data-testid="filter-mood"
              className="field"
              value={filters.mood ?? 'any'}
              onChange={(event) => onChange({ ...filters, mood: event.target.value === 'any' ? null : (event.target.value as Mood) })}
            >
              <option value="any">{t('filters.anyMood')}</option>
              {MOOD_KEYS.map((mood) => (
                <option key={mood} value={mood}>{MOOD_LABELS[mood][lang]}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-category" className="label-mono mb-1.5 block">{t('filters.category')}</label>
            <select
              id="filter-category"
              data-testid="filter-category"
              className="field"
              value={filters.category ?? 'any'}
              onChange={(event) => onChange({ ...filters, category: event.target.value === 'any' ? null : (event.target.value as Category) })}
            >
              <option value="any">{t('filters.anyCategory')}</option>
              {CATEGORY_KEYS.map((category) => (
                <option key={category} value={category}>{CATEGORY_LABELS[category][lang]}</option>
              ))}
            </select>
          </div>

          <div className="flex items-end">
            <button
              type="button"
              className="btn btn-ghost w-full"
              onClick={onReset}
              disabled={activeCount === 0}
              data-testid="clear-filters"
            >
              <RotateCcw size={16} aria-hidden="true" />
              {t('filters.clear')}
            </button>
          </div>
        </div>

        <fieldset className="mt-6 border-t-2 border-[var(--c-line)] pt-5">
          <legend className="sr-only">{t('filters.dietTitle')}</legend>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="font-display text-lg font-bold leading-none">{t('filters.dietTitle')}</p>
            <p className="text-xs font-medium text-[var(--c-muted)]">{t('filters.dietNote')}</p>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="chip" aria-pressed={filters.diet.vegetarian} onClick={() => setDiet('vegetarian')} data-testid="diet-vegetarian">
              {t('filters.vegetarian')}
            </button>
            <button type="button" className="chip" aria-pressed={filters.diet.vegan} onClick={() => setDiet('vegan')} data-testid="diet-vegan">
              {t('filters.vegan')}
            </button>
            <button type="button" className="chip" aria-pressed={filters.diet.noPork} onClick={() => setDiet('noPork')} data-testid="diet-noPork">
              {t('filters.noPork')}
            </button>
            <button type="button" className="chip" aria-pressed={filters.diet.noBeef} onClick={() => setDiet('noBeef')} data-testid="diet-noBeef">
              {t('filters.noBeef')}
            </button>
            <button type="button" className="chip" aria-pressed={filters.diet.noSeafood} onClick={() => setDiet('noSeafood')} data-testid="diet-noSeafood">
              {t('filters.noSeafood')}
            </button>
          </div>
        </fieldset>
      </div>
    </section>
  );
}

export function resetBaseFilters(filters: RecommendationFilters): RecommendationFilters {
  return { ...DEFAULT_FILTERS, weather: filters.weather };
}

export { hasDietFilters };
