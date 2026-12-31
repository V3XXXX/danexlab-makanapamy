import { Bookmark, BookmarkCheck, Check, Eye, Heart, Stamp } from 'lucide-react';
import type { Food } from '@/types';
import { useApp } from '@/context/AppContext';
import { CATEGORY_LABELS, MOOD_LABELS, foodDesc, foodName, stateLabel } from '@/lib/i18n';
import { formatMYR, truncate } from '@/lib/format';
import { isFallbackImage } from '@/data/foods';

interface FoodCardProps {
  food: Food;
  onOpen: (food: Food) => void;
  onRemove?: () => void;
  showPassportToggle?: boolean;
}

export function FoodCard({ food, onOpen, onRemove, showPassportToggle = false }: FoodCardProps) {
  const { t, lang, isFavourite, toggleFavourite, hasTried, toggleTried } = useApp();
  const name = foodName(food, lang);
  const saved = isFavourite(food.id);
  const tried = hasTried(food.id);
  const fallback = isFallbackImage(food);

  return (
    <article className="card group flex h-full flex-col overflow-hidden" data-testid={`food-card-${food.id}`}>
      <div className="relative overflow-hidden border-b-2 border-ink bg-paper">
        <img
          src={food.image}
          alt={food.imageAlt}
          width={960}
          height={720}
          loading="lazy"
          decoding="async"
          className="aspect-[4/3] h-auto w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
        />
        <span className="absolute left-2.5 top-2.5 tag tag-lime">{CATEGORY_LABELS[food.category][lang]}</span>
        <span className="absolute right-2.5 top-2.5 rounded-md border-2 border-ink bg-chilli px-2 py-1 font-display text-sm font-bold leading-none text-ink shadow-[2px_2px_0_#141613]">
          {formatMYR(food.priceMin, food.priceMax)}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <h3 className="font-display text-xl font-bold leading-[1.02] tracking-[-0.025em]">
          <button
            type="button"
            onClick={() => onOpen(food)}
            className="text-left underline-offset-4 hover:underline"
          >
            {name}
          </button>
        </h3>
        <p className="mt-1 font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-[var(--c-muted)]">
          {stateLabel(food.state, lang)}
        </p>
        <p className="mt-2 text-sm leading-relaxed text-[var(--c-muted)]">{truncate(foodDesc(food, lang), 104)}</p>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {food.moods.slice(0, 3).map((mood) => (
            <span key={mood} className="tag">
              {MOOD_LABELS[mood][lang]}
            </span>
          ))}
        </div>

        <p className="mt-3 font-mono text-[10px] leading-relaxed text-[var(--c-muted)]">
          {fallback ? t('catalog.fallbackCredit') : t('catalog.photoCredit', { author: food.imageCredit.author, license: food.imageCredit.license })}
        </p>

        <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-4">
          <button type="button" className="btn btn-lime btn-sm" onClick={() => onOpen(food)}>
            <Eye size={15} aria-hidden="true" />
            {t('catalog.view')}
          </button>
          {onRemove ? (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={onRemove}
              aria-label={`${t('fav.remove')}: ${name}`}
            >
              <Heart size={15} aria-hidden="true" />
              {t('fav.remove')}
            </button>
          ) : showPassportToggle ? (
            <button
              type="button"
              className={`btn btn-sm ${tried ? 'btn-lime' : 'btn-ghost'}`}
              aria-pressed={tried}
              onClick={() => toggleTried(food.id)}
            >
              {tried ? <Check size={15} aria-hidden="true" /> : <Stamp size={15} aria-hidden="true" />}
              {tried ? t('passport.markUntried') : t('passport.markTried')}
            </button>
          ) : (
            <button
              type="button"
              className={`btn btn-sm ${saved ? 'btn-ink' : 'btn-ghost'}`}
              aria-pressed={saved}
              onClick={() => toggleFavourite(food.id)}
              aria-label={`${saved ? t('result.favouriteRemove') : t('result.favouriteAdd')}: ${name}`}
            >
              {saved ? <BookmarkCheck size={15} aria-hidden="true" /> : <Bookmark size={15} aria-hidden="true" />}
              {saved ? t('result.favouriteRemove') : t('result.favouriteAdd')}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
