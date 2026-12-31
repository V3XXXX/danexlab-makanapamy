import { useState } from 'react';
import { Bookmark, BookmarkCheck, Check, ExternalLink, Heart, Share2, Stamp } from 'lucide-react';
import type { Food, ModeId } from '@/types';
import { useApp } from '@/context/AppContext';
import { Modal } from '@/components/Modal';
import { ShareCardModal } from '@/components/ShareCardModal';
import {
  CATEGORY_LABELS, DIETARY_LABELS, MEAL_LABELS, WEATHER_LABELS, foodDesc, foodName, stateLabel,
} from '@/lib/i18n';
import { isFallbackImage } from '@/data/foods';
import { formatMYR } from '@/lib/format';
import { WeatherIcon } from '@/components/WeatherWidget';

interface FoodDetailModalProps {
  food: Food | null;
  open: boolean;
  onClose: () => void;
  shareMode?: ModeId | null;
  shareReasons?: string[];
}

export function FoodDetailModal({ food, open, onClose, shareMode = null, shareReasons = [] }: FoodDetailModalProps) {
  const { lang, t, isFavourite, toggleFavourite, hasTried, toggleTried } = useApp();
  const [shareOpen, setShareOpen] = useState(false);

  if (!food) return null;

  const name = foodName(food, lang);
  const saved = isFavourite(food.id);
  const tried = hasTried(food.id);
  const fallback = isFallbackImage(food);
  const otherStates = food.state === 'nationwide' ? [] : food.states.filter((state) => state !== food.state);

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title={name}
        eyebrow={t('detail.eyebrow')}
        closeLabel={t('detail.close')}
        size="xl"
        testId="food-detail-modal"
      >
        <div className="grid gap-6 md:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] md:gap-8">
          <div>
            <div className="relative">
              <div className="absolute -bottom-2.5 -right-2.5 h-full w-full rounded-lg bg-chilli" aria-hidden="true" />
              <div className="relative overflow-hidden rounded-lg border-2 border-ink bg-paper">
                <img
                  src={food.image}
                  alt={food.imageAlt}
                  width={960}
                  height={720}
                  className="aspect-[4/3] h-auto w-full object-cover"
                />
                <span className="absolute left-3 top-3 tag tag-lime">{CATEGORY_LABELS[food.category][lang]}</span>
              </div>
            </div>

            <div className="mt-5 rounded-lg border-2 border-[var(--c-line)] bg-[var(--c-surface-2)] p-4">
              <h3 className="label-mono">{t('detail.credit')}</h3>
              {fallback ? (
                <p className="mt-2 text-sm leading-relaxed">{t('detail.fallback')}</p>
              ) : (
                <dl className="mt-2 space-y-1.5 text-sm">
                  <div className="flex flex-wrap gap-x-2">
                    <dt className="font-semibold">{t('detail.author')}:</dt>
                    <dd>{food.imageCredit.author}</dd>
                  </div>
                  <div className="flex flex-wrap gap-x-2">
                    <dt className="font-semibold">{t('detail.license')}:</dt>
                    <dd>
                      <a
                        href={food.imageCredit.licenseUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline underline-offset-2 hover:text-[var(--c-hot-text)]"
                      >
                        {food.imageCredit.license}
                      </a>
                    </dd>
                  </div>
                  <div className="flex flex-wrap gap-x-2">
                    <dt className="font-semibold">{t('detail.sourcePage')}:</dt>
                    <dd>
                      <a
                        href={food.imageCredit.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 underline underline-offset-2 hover:text-[var(--c-hot-text)]"
                      >
                        {food.imageCredit.via} <ExternalLink size={12} aria-hidden="true" />
                      </a>
                    </dd>
                  </div>
                </dl>
              )}
            </div>
          </div>

          <div className="min-w-0">
            <p className="text-base leading-relaxed md:text-lg">{foodDesc(food, lang)}</p>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border-2 border-ink bg-lime p-4 text-ink">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em]">{t('detail.estimate')}</p>
                <p className="mt-1 font-display text-3xl font-bold leading-none tracking-[-0.02em]">{formatMYR(food.priceMin, food.priceMax)}</p>
                <p className="mt-2 text-xs leading-snug">{t('detail.estimateNote')}</p>
              </div>
              <div className="rounded-lg border-2 border-[var(--c-line)] bg-[var(--c-surface-2)] p-4">
                <p className="label-mono">{t('detail.state')}</p>
                <p className="mt-1 font-display text-xl font-bold leading-tight">{stateLabel(food.state, lang)}</p>
                {otherStates.length > 0 ? (
                  <p className="mt-1.5 text-xs leading-snug text-[var(--c-muted)]">
                    {t('result.alsoIn')}: {otherStates.map((state) => stateLabel(state, lang)).join(', ')}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="mt-5 space-y-4">
              <div>
                <h3 className="label-mono">{t('detail.community')}</h3>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {food.community.map((community) => (
                    <span key={community} className="tag">{community}</span>
                  ))}
                </div>
              </div>
              <div>
                <h3 className="label-mono">{t('detail.meals')}</h3>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {food.meals.map((meal) => (
                    <span key={meal} className="tag">{MEAL_LABELS[meal][lang]}</span>
                  ))}
                </div>
              </div>
              <div>
                <h3 className="label-mono">{t('detail.weather')}</h3>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {food.weather.map((weather) => (
                    <span key={weather} className="tag">
                      <WeatherIcon kind={weather} size={12} />
                      {WEATHER_LABELS[weather][lang]}
                    </span>
                  ))}
                </div>
              </div>
              <div>
                <h3 className="label-mono">{t('detail.diet')}</h3>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {food.dietary.length > 0 ? (
                    food.dietary.map((tag) => (
                      <span
                        key={tag}
                        className={`tag ${tag === 'vegetarian-friendly' || tag === 'vegan-friendly' ? 'tag-lime' : ''}`}
                      >
                        {DIETARY_LABELS[tag][lang]}
                      </span>
                    ))
                  ) : (
                    <span className="tag">{lang === 'ms' ? 'Tiada tag khusus' : 'No specific tags'}</span>
                  )}
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[var(--c-muted)]">{t('detail.dietNote')}</p>
              </div>
              <div>
                <h3 className="label-mono">{t('detail.sources')}</h3>
                <ul className="mt-1.5 space-y-1.5 text-sm">
                  {food.sources.map((source) => (
                    <li key={source.url}>
                      <a
                        href={source.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-start gap-1.5 break-words underline underline-offset-2 hover:text-[var(--c-hot-text)]"
                      >
                        <ExternalLink size={13} className="mt-1 shrink-0" aria-hidden="true" />
                        {source.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-2 border-t-2 border-[var(--c-line)] pt-5">
          <button
            type="button"
            className={`btn ${saved ? 'btn-ink' : ''}`}
            aria-pressed={saved}
            onClick={() => toggleFavourite(food.id)}
          >
            {saved ? <BookmarkCheck size={17} aria-hidden="true" /> : <Bookmark size={17} aria-hidden="true" />}
            {t(saved ? 'detail.favouriteRemove' : 'detail.favouriteAdd')}
          </button>
          <button type="button" className="btn" onClick={() => setShareOpen(true)}>
            <Share2 size={17} aria-hidden="true" />
            {t('detail.share')}
          </button>
          <button
            type="button"
            className={`btn ${tried ? 'btn-lime' : 'btn-ghost'}`}
            aria-pressed={tried}
            onClick={() => toggleTried(food.id)}
          >
            {tried ? <Check size={17} aria-hidden="true" /> : <Stamp size={17} aria-hidden="true" />}
            {t(tried ? 'detail.passportAdded' : 'detail.passportAdd')}
          </button>
          <span className="ml-auto hidden items-center gap-1.5 font-mono text-[11px] text-[var(--c-muted)] sm:inline-flex">
            <Heart size={12} aria-hidden="true" /> MakanApaMY
          </span>
        </div>
      </Modal>

      <ShareCardModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        food={food}
        mode={shareMode}
        reasons={shareReasons}
      />
    </>
  );
}
