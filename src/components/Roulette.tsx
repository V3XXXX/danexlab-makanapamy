import { useEffect, useRef } from 'react';
import { animate, useReducedMotion } from 'motion/react';
import { SkipForward } from 'lucide-react';
import type { Food } from '@/types';
import { useApp } from '@/context/AppContext';
import { foodName } from '@/lib/i18n';
import { formatMYR } from '@/lib/format';

interface RouletteProps {
  reel: Food[];
  onSettled: () => void;
}

/**
 * Animated food roulette. The reel always ends on the deterministic winner (last tile).
 * Reduced-motion users jump straight to the final tile and settle almost immediately.
 */
export function Roulette({ reel, onSettled }: RouletteProps) {
  const { t, lang } = useApp();
  const reduce = useReducedMotion();
  const windowRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const win = windowRef.current;
    const track = trackRef.current;
    if (!win || !track) return;
    const tile = track.querySelector<HTMLElement>('.reel-tile');
    if (!tile) return;
    const target = win.clientWidth / 2 - tile.offsetWidth / 2 - (reel.length - 1) * tile.offsetWidth;

    if (reduce) {
      track.style.transform = `translateX(${target}px)`;
      const timer = window.setTimeout(() => onSettled(), 120);
      return () => window.clearTimeout(timer);
    }

    const controls = animate(
      track,
      { x: [0, target * 0.82, target] },
      {
        duration: 1.65,
        times: [0, 0.55, 1],
        ease: [0.14, 0.82, 0.18, 1],
        onComplete: () => onSettled(),
      },
    );
    return () => controls.stop();
  }, [reel, reduce, onSettled]);

  return (
    <div className="card overflow-hidden" data-testid="roulette" aria-busy="true">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[var(--c-line)] px-5 py-4 md:px-6">
        <div>
          <p className="eyebrow">{t('roulette.eyebrow')}</p>
          <p role="status" aria-live="polite" className="mt-1 font-display text-xl font-bold leading-tight md:text-2xl">
            {t('roulette.spinning')}
          </p>
        </div>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onSettled} data-testid="roulette-skip">
          <SkipForward size={15} aria-hidden="true" />
          {t('roulette.skip')}
        </button>
      </div>

      <div
        ref={windowRef}
        className="reel-window"
        role="img"
        aria-label={t('roulette.reelLabel')}
      >
        <span className="pointer-events-none absolute left-1/2 top-0 z-10 -translate-x-1/2 border-x-[9px] border-t-[10px] border-x-transparent border-t-chilli" aria-hidden="true" />
        <span className="pointer-events-none absolute bottom-0 left-1/2 z-10 -translate-x-1/2 border-x-[9px] border-b-[10px] border-x-transparent border-b-chilli" aria-hidden="true" />
        <div ref={trackRef} className="reel-track" style={{ transform: reduce ? undefined : 'translateX(0px)' }}>
          {reel.map((food, index) => (
            <div key={`${food.id}-${index}`} className="reel-tile">
              <img
                src={food.image}
                alt=""
                width={148}
                height={111}
                loading={index < 4 ? 'eager' : 'lazy'}
                className="aspect-[4/3] w-full rounded border-2 border-ink object-cover"
              />
              <p className="mt-2 line-clamp-2 min-h-[2.4rem] text-xs font-bold leading-tight">{foodName(food, lang)}</p>
              <p className="mt-1 font-mono text-[10px] text-[var(--c-hot-text)]">{formatMYR(food.priceMin, food.priceMax)}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 px-5 py-3 font-mono text-[11px] text-[var(--c-muted)] md:px-6">
        <span>{t('roulette.title')}</span>
        <span className="hidden sm:inline">{t('brand.experiment')}</span>
      </div>
    </div>
  );
}
