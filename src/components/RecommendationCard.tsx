import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Bookmark, BookmarkCheck, Check, ExternalLink, Info, RotateCcw, Share2, Sparkles, Stamp,
} from 'lucide-react';
import type { ModeId } from '@/types';
import type { PickResult } from '@/lib/recommend';
import { useApp } from '@/context/AppContext';
import {
  CATEGORY_LABELS, CUISINE_LABELS, DIETARY_LABELS, MODE_COPY, WEATHER_LABELS, foodDesc, foodName, reasonKey, stateLabel,
} from '@/lib/i18n';
import { HALAL_GUIDANCE_LABELS, dishHalalGuidance } from '@/lib/halal';
import { formatMYR } from '@/lib/format';
import { ShareCardModal } from '@/components/ShareCardModal';
import { WeatherIcon } from '@/components/WeatherWidget';

interface RecommendationCardProps {
  result: PickResult;
  mode: ModeId | null;
  onReroll: () => void;
  onDetails: () => void;
  /** Official Google Maps search URL for this dish, made location-aware when a location exists. */
  googleMapsUrl?: string;
}

export function RecommendationCard({ result, mode, onReroll, onDetails, googleMapsUrl }: RecommendationCardProps) {
  const { t, lang, isFavourite, toggleFavourite, hasTried, toggleTried } = useApp();
  const [shareOpen, setShareOpen] = useState(false);
  const reduce = useReducedMotion();
  const { food, reasons } = result.choice;
  const name = foodName(food, lang);
  const altName = lang === 'ms' ? food.nameEn : food.nameMs;
  const showAltName = altName.toLowerCase() !== name.toLowerCase();
  const saved = isFavourite(food.id);
  const tried = hasTried(food.id);
  const otherStates = food.state === 'nationwide' ? [] : food.states.filter((state) => state !== food.state);
  const modeCopy = mode ? MODE_COPY[lang][mode] : null;

  return (
    <>
      <motion.article
        key={food.id}
        initial={reduce ? false : { opacity: 0, y: 26, rotate: 0.5 }}
        animate={{ opacity: 1, y: 0, rotate: 0 }}
        transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 230, damping: 24 }}
        className="card overflow-hidden"
        data-testid="recommendation-card"
        aria-labelledby="recommendation-name"
      >
        <div className="grid md:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]">
          <div className="relative border-b-2 border-[var(--c-line)] bg-[var(--c-surface-2)] p-4 md:border-b-0 md:border-r-2 md:p-5">
            <div className="relative">
              <div className="absolute -bottom-2 -right-2 h-full w-full rounded-lg bg-lime" aria-hidden="true" />
              <div className="relative overflow-hidden rounded-lg border-2 border-ink bg-paper">
                <img
                  src={food.image}
                  alt={food.imageAlt}
                  width={960}
                  height={720}
                  loading="eager"
                  className="aspect-[4/3] h-auto w-full object-cover"
                />
                <span className="absolute left-3 top-3 tag tag-lime">
                  {CATEGORY_LABELS[food.category][lang]}
                </span>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <p className="max-w-[70%] truncate font-mono text-[10px] leading-relaxed text-[var(--c-muted)]" title={food.imageCredit.author}>
                {t('catalog.photoCredit', { author: food.imageCredit.author, license: food.imageCredit.license })}
              </p>
              <span className="tag tag-ink bg-ink text-paper">
                <WeatherIcon kind={food.weather[0] ?? 'panas'} size={11} />
                {WEATHER_LABELS[food.weather[0] ?? 'panas'][lang]}
              </span>
            </div>
          </div>

          <div className="flex min-w-0 flex-col p-5 md:p-7">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="eyebrow">{t('result.eyebrow')}</p>
                <h2
                  id="recommendation-name"
                  data-testid="dish-name"
                  className="mt-2 font-display text-[2.15rem] font-bold leading-[0.94] tracking-[-0.035em] sm:text-5xl"
                >
                  {name}
                </h2>
                {showAltName ? (
                  <p className="mt-2 font-mono text-xs font-medium uppercase tracking-[0.08em] text-[var(--c-muted)]">{altName}</p>
                ) : null}
              </div>
              <div className="shrink-0 -rotate-2 rounded-md border-2 border-ink bg-chilli px-3 py-2 text-ink shadow-[3px_3px_0_#141613]">
                <p className="font-mono text-[9px] font-semibold uppercase tracking-[0.12em]">{t('result.price')}</p>
                <p className="font-display text-2xl font-bold leading-none tracking-[-0.02em]">{formatMYR(food.priceMin, food.priceMax)}</p>
              </div>
            </div>

            <p className="mt-4 text-[0.98rem] leading-relaxed">{foodDesc(food, lang)}</p>

            <div className="mt-4 flex flex-wrap items-center gap-1.5">
              <span className="tag tag-lime">{stateLabel(food.state, lang)}</span>
              <span className="tag">{CUISINE_LABELS[food.cuisine][lang]}</span>
              {otherStates.slice(0, 2).map((state) => (
                <span key={state} className="tag">{stateLabel(state, lang)}</span>
              ))}
              {modeCopy ? <span className="tag">{modeCopy.title}</span> : null}
            </div>

            <p className="mt-3 flex flex-wrap items-center gap-1.5 text-xs font-medium text-[var(--c-muted)]" data-testid="dish-halal-guidance">
              <span className="tag">{HALAL_GUIDANCE_LABELS[dishHalalGuidance(food)][lang]}</span>
              <span>{t('how.disclaimer')}</span>
            </p>

            <div className="mt-5 rounded-lg border-2 border-[var(--c-line)] bg-[var(--c-surface-2)] p-4">
              <h3 className="flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.12em]">
                <Sparkles size={14} aria-hidden="true" />
                {t('result.why')}
              </h3>
              <ul className="mt-2.5 grid gap-2 sm:grid-cols-2">
                {reasons.map((reason) => (
                  <li key={reason} className="flex items-start gap-2 text-sm font-medium leading-snug">
                    <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border border-ink bg-lime text-ink">
                      <Check size={11} strokeWidth={3} aria-hidden="true" />
                    </span>
                    {t(reasonKey(reason))}
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-4 flex flex-wrap gap-1.5">
              {food.dietary.slice(0, 6).map((tag) => (
                <span key={tag} className="tag">{DIETARY_LABELS[tag][lang]}</span>
              ))}
            </div>

            <p className="mt-3 font-mono text-[10px] leading-relaxed text-[var(--c-muted)]">
              {t('roulette.basedOn', { count: result.totalEligible })} · {t('result.priceNote')}
            </p>

            <div className="mt-auto flex flex-wrap gap-2 pt-5">
              <button type="button" className="btn btn-lime" onClick={onReroll} data-testid="reroll-button">
                <RotateCcw size={17} aria-hidden="true" />
                {t('result.another')}
              </button>
              <button
                type="button"
                className={`btn btn-sm ${saved ? 'btn-ink' : 'btn-ghost'}`}
                aria-pressed={saved}
                onClick={() => toggleFavourite(food.id)}
                data-testid="favourite-button"
              >
                {saved ? <BookmarkCheck size={16} aria-hidden="true" /> : <Bookmark size={16} aria-hidden="true" />}
                {t(saved ? 'result.favouriteRemove' : 'result.favouriteAdd')}
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShareOpen(true)} data-testid="share-button">
                <Share2 size={16} aria-hidden="true" />
                {t('result.share')}
              </button>
              {googleMapsUrl ? (
                <a
                  href={googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-ghost btn-sm"
                  data-testid="dish-gmaps-search"
                >
                  <ExternalLink size={15} aria-hidden="true" />
                  {t('h2.ctaGmaps')}
                </a>
              ) : null}
              <button
                type="button"
                className={`btn btn-sm ${tried ? 'btn-lime' : 'btn-ghost'}`}
                aria-pressed={tried}
                onClick={() => toggleTried(food.id)}
                data-testid="passport-button"
              >
                <Stamp size={16} aria-hidden="true" />
                {tried ? t('result.passportAdded') : t('result.passportAdd')}
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={onDetails} data-testid="details-button">
                <Info size={16} aria-hidden="true" />
                {t('result.details')}
              </button>
            </div>
          </div>
        </div>
      </motion.article>

      <ShareCardModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        food={food}
        mode={mode}
        reasons={reasons}
      />
    </>
  );
}
