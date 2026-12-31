import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Dices, Heart, Trash2 } from 'lucide-react';
import type { Food } from '@/types';
import { getFood } from '@/data/foods';
import { useApp } from '@/context/AppContext';
import { FoodCard } from '@/components/FoodCard';
import { FoodDetailModal } from '@/components/FoodDetailModal';

export function FavouritesPage() {
  const { t, favourites, toggleFavourite } = useApp();
  const [selected, setSelected] = useState<Food | null>(null);
  const [confirming, setConfirming] = useState(false);

  const foods = useMemo(
    () => favourites.map((id) => getFood(id)).filter((food): food is Food => Boolean(food)),
    [favourites],
  );

  const clearAll = () => {
    for (const food of foods) toggleFavourite(food.id);
    setConfirming(false);
  };

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 md:py-12">
      <header className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div className="max-w-3xl">
          <p className="eyebrow">{t('fav.eyebrow')}</p>
          <h1 className="mt-3 font-display text-4xl font-bold leading-[0.9] tracking-[-0.04em] sm:text-5xl md:text-6xl">
            {t('fav.title')}
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-[var(--c-muted)] sm:text-lg">{t('fav.lead')}</p>
        </div>
        {foods.length > 0 ? (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <span className="tag tag-lime" data-testid="fav-count">{t('fav.count', { count: foods.length })}</span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirming(true)}>
              <Trash2 size={15} aria-hidden="true" />
              {t('fav.clear')}
            </button>
          </div>
        ) : null}
      </header>

      {confirming ? (
        <div role="alertdialog" aria-labelledby="fav-confirm-title" className="card mt-6 flex flex-col gap-4 border-[var(--c-hot)] p-5 sm:flex-row sm:items-center sm:justify-between">
          <p id="fav-confirm-title" className="font-semibold leading-snug">{t('fav.clearConfirm')}</p>
          <div className="flex shrink-0 gap-2">
            <button type="button" className="btn btn-hot btn-sm" onClick={clearAll} data-testid="fav-clear-confirm">
              {t('common.confirm')}
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirming(false)}>
              {t('common.cancel')}
            </button>
          </div>
        </div>
      ) : null}

      {foods.length === 0 ? (
        <div className="card mt-8 overflow-hidden" data-testid="fav-empty">
          <div className="grid md:grid-cols-[1fr_auto] md:items-center">
            <div className="p-6 md:p-10">
              <span className="flex h-14 w-14 items-center justify-center rounded-xl border-2 border-ink bg-lime text-ink" aria-hidden="true">
                <Heart size={26} />
              </span>
              <h2 className="mt-5 font-display text-3xl font-bold leading-[0.98] tracking-[-0.03em] md:text-4xl">
                {t('fav.emptyTitle')}
              </h2>
              <p className="mt-3 max-w-xl text-base leading-relaxed text-[var(--c-muted)]">{t('fav.emptyBody')}</p>
              <Link to="/" className="btn btn-lime mt-6">
                <Dices size={18} aria-hidden="true" />
                {t('fav.emptyCta')}
              </Link>
            </div>
            <div className="halftone-lime hidden h-full min-h-48 items-center justify-center border-t-2 border-ink p-8 md:flex md:border-l-2 md:border-t-0">
              <Heart size={88} strokeWidth={1.4} aria-hidden="true" />
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" data-testid="fav-grid">
          {foods.map((food) => (
            <FoodCard
              key={food.id}
              food={food}
              onOpen={setSelected}
              onRemove={() => toggleFavourite(food.id)}
            />
          ))}
        </div>
      )}

      <FoodDetailModal food={selected} open={Boolean(selected)} onClose={() => setSelected(null)} />
    </div>
  );
}

export default FavouritesPage;
