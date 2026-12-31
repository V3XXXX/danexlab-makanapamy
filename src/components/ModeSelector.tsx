import { Banknote, CloudRain, CloudSun, GraduationCap, Salad, Wallet, X, type LucideIcon } from 'lucide-react';
import type { ModeId } from '@/types';
import { MODE_KEYS } from '@/data/meta';
import { useApp } from '@/context/AppContext';
import { MODE_COPY } from '@/lib/i18n';

export const MODE_ICONS: Record<ModeId, LucideIcon> = {
  pokai: Wallet,
  student: GraduationCap,
  'baru-gaji': Banknote,
  hujan: CloudRain,
  'diet-esok': Salad,
  cuaca: CloudSun,
};

interface ModeSelectorProps {
  active: ModeId | null;
  onSelect: (mode: ModeId | null) => void;
}

export function ModeSelector({ active, onSelect }: ModeSelectorProps) {
  const { t, lang } = useApp();
  const activeCopy = active ? MODE_COPY[lang][active] : null;

  return (
    <section aria-labelledby="modes-title" data-testid="mode-selector">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl">
          <p className="eyebrow">{t('modes.eyebrow')}</p>
          <h2 id="modes-title" className="mt-2 font-display text-3xl font-bold leading-[0.98] tracking-[-0.03em] sm:text-4xl md:text-5xl">
            {t('modes.title')}
          </h2>
          <p className="mt-3 text-[0.98rem] leading-relaxed text-[var(--c-muted)]">{t('modes.lead')}</p>
        </div>
        {active && activeCopy ? (
          <div className="flex shrink-0 flex-wrap items-center gap-2 rounded-lg border-2 border-[var(--c-line)] bg-[var(--c-surface-2)] px-3 py-2">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--c-hot-text)]">
              {t('modes.active')}:
            </span>
            <span className="text-sm font-bold">{activeCopy.title}</span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onSelect(null)}>
              <X size={14} aria-hidden="true" />
              {t('modes.clear')}
            </button>
          </div>
        ) : null}
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {MODE_KEYS.map((mode, index) => {
          const copy = MODE_COPY[lang][mode];
          const Icon = MODE_ICONS[mode];
          const isActive = active === mode;
          return (
            <button
              key={mode}
              type="button"
              aria-pressed={isActive}
              onClick={() => onSelect(isActive ? null : mode)}
              data-testid={`mode-${mode}`}
              className={`group relative flex h-full flex-col rounded-xl border-2 p-4 text-left transition-all duration-150 sm:p-5 ${
                isActive
                  ? '-translate-y-0.5 border-[var(--c-active-line)] bg-[var(--c-active-bg)] text-[var(--c-active-fg)] shadow-[5px_5px_0_#FF6347]'
                  : 'border-[var(--c-line)] bg-[var(--c-surface)] text-[var(--c-fg)] shadow-[4px_4px_0_var(--c-shadow)] hover:-translate-y-0.5 hover:shadow-[6px_6px_0_var(--c-shadow)]'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <span
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border-2 ${
                    isActive ? 'border-ink bg-lime text-ink' : 'border-ink bg-ink text-lime'
                  }`}
                  aria-hidden="true"
                >
                  <Icon size={22} strokeWidth={2} />
                </span>
                <span className={`font-mono text-[10px] font-semibold uppercase tracking-[0.12em] ${isActive ? 'opacity-75' : 'text-[var(--c-muted)]'}`}>
                  0{index + 1}
                </span>
              </div>
              <h3 className="mt-4 font-display text-2xl font-bold leading-none tracking-[-0.025em]">{copy.title}</h3>
              <p className={`mt-2 text-sm font-semibold italic leading-snug ${isActive ? '' : 'text-[var(--c-hot-text)]'}`}>
                {copy.tagline}
              </p>
              <p className={`mt-2 text-sm leading-relaxed ${isActive ? 'opacity-85' : 'text-[var(--c-muted)]'}`}>{copy.desc}</p>
              <p className={`mt-auto pt-4 font-mono text-[10px] font-medium uppercase tracking-[0.06em] ${isActive ? 'opacity-80' : 'text-[var(--c-muted)]'}`}>
                {copy.rule}
              </p>
            </button>
          );
        })}
      </div>
    </section>
  );
}
