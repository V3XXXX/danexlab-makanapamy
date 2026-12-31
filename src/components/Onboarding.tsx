import { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, MapPin, ShieldCheck, UtensilsCrossed } from 'lucide-react';
import type { DietaryPreference } from '@/types';
import type { PreciseCoords } from '@/lib/location';
import { useApp } from '@/context/AppContext';
import { LocationControls } from '@/components/LocationControls';

const PREFERENCE_KEYS: Record<DietaryPreference, 'ob.dietHalal' | 'ob.dietNonHalal' | 'ob.dietAll'> = {
  halal: 'ob.dietHalal',
  non_halal: 'ob.dietNonHalal',
  all: 'ob.dietAll',
};

const PREFERENCE_DESC_KEYS: Record<DietaryPreference, 'ob.dietHalalDesc' | 'ob.dietNonHalalDesc' | 'ob.dietAllDesc'> = {
  halal: 'ob.dietHalalDesc',
  non_halal: 'ob.dietNonHalalDesc',
  all: 'ob.dietAllDesc',
};

/**
 * First-visit onboarding: location, then dietary preference. Never requests geolocation before
 * the user selects the current-location option, never preselects a religious preference, and
 * stores completion so returning users go straight to the app.
 */
export function Onboarding() {
  const { t: tr, completeOnboarding, location: savedLocation, allowReportedHalal } = useApp();
  const [step, setStep] = useState<1 | 2>(1);
  const [location, setLocation] = useState(savedLocation);
  // Kept only in component state during onboarding; never written to LocalStorage.
  const [preciseCoords, setPreciseCoords] = useState<PreciseCoords | null>(null);
  const [preference, setPreference] = useState<DietaryPreference | null>(null);
  const [allowReported, setAllowReported] = useState(allowReportedHalal);

  return (
    <section
      className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-6 sm:py-16"
      aria-labelledby="onboarding-title"
      data-testid="onboarding"
      data-step={step}
    >
      <p className="eyebrow">{tr('ob.eyebrow')}</p>
      <p className="mt-2 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--c-muted)]">
        {tr('ob.step', { step })}
      </p>

      {step === 1 ? (
        <>
          <h1 id="onboarding-title" className="mt-3 font-display text-4xl font-bold leading-[0.95] tracking-[-0.04em] sm:text-5xl">
            {tr('ob.locationTitle')}
          </h1>
          <p className="mt-3 max-w-xl text-base leading-relaxed text-[var(--c-muted)]">{tr('ob.locationBody')}</p>

          <div className="card mt-6 p-5 sm:p-6">
            <h2 className="flex items-center gap-2 font-display text-xl font-bold leading-tight">
              <MapPin size={18} aria-hidden="true" />
              {tr('ob.useGps')} / {tr('ob.chooseManual')}
            </h2>
            <div className="mt-4">
              <LocationControls
                current={location}
                onLocation={(next, precise) => {
                  setLocation(next);
                  setPreciseCoords(next && next.source === 'gps' ? precise ?? null : null);
                }}
                testIdPrefix="onboarding"
                allowClear
              />
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs leading-relaxed text-[var(--c-muted)]">
              {location ? `${location.label}` : tr('h2.noLocationNote')}
            </p>
            <button
              type="button"
              className="btn btn-lime"
              onClick={() => setStep(2)}
              data-testid="onboarding-location-continue"
            >
              {tr('ob.continue')}
              <ArrowRight size={17} aria-hidden="true" />
            </button>
          </div>
        </>
      ) : (
        <>
          <h1 id="onboarding-title" className="mt-3 font-display text-4xl font-bold leading-[0.95] tracking-[-0.04em] sm:text-5xl">
            {tr('ob.dietTitle')}
          </h1>
          <p className="mt-3 max-w-xl text-base leading-relaxed text-[var(--c-muted)]">{tr('ob.dietBody')}</p>

          <fieldset className="mt-6">
            <legend className="sr-only">{tr('ob.dietTitle')}</legend>
            <div className="grid gap-3">
              {(['halal', 'non_halal', 'all'] as const).map((option) => {
                const selected = preference === option;
                return (
                  <label
                    key={option}
                    htmlFor={`ob-diet-${option}`}
                    className={`flex cursor-pointer items-start gap-3 rounded-lg border-2 p-4 transition-colors ${
                      selected ? 'border-ink bg-lime text-ink' : 'border-[var(--c-line)] bg-[var(--c-surface)]'
                    }`}
                  >
                    <input
                      type="radio"
                      id={`ob-diet-${option}`}
                      name="dietary-preference"
                      value={option}
                      checked={selected}
                      onChange={() => setPreference(option)}
                      className="mt-1 h-4 w-4 accent-[#141613]"
                      data-testid={`onboarding-diet-${option}`}
                      aria-describedby={`ob-diet-desc-${option}`}
                    />
                    <span className="sr-only">{tr(PREFERENCE_KEYS[option])}</span>
                    <span className="min-w-0" aria-hidden="true">
                      <span className="flex items-center gap-2 font-display text-lg font-bold leading-tight">
                        {tr(PREFERENCE_KEYS[option])}
                        {selected ? <Check size={16} aria-hidden="true" /> : null}
                      </span>
                      <span id={`ob-diet-desc-${option}`} className={`mt-1 block text-sm leading-relaxed ${selected ? 'text-ink/80' : 'text-[var(--c-muted)]'}`}>
                        {tr(PREFERENCE_DESC_KEYS[option])}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          {preference === 'halal' ? (
            <label htmlFor="ob-allow-reported" className="mt-4 flex items-start gap-2.5 rounded-lg border-2 border-[var(--c-line)] bg-[var(--c-surface-2)] p-4 text-sm leading-snug">
              <input
                id="ob-allow-reported"
                type="checkbox"
                checked={allowReported}
                onChange={(event) => setAllowReported(event.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#141613]"
                data-testid="onboarding-allow-reported"
              />
              <span className="sr-only">{tr('ob.allowReported')}</span>
              <span aria-hidden="true">
                <strong className="block font-semibold">{tr('ob.allowReported')}</strong>
                <span className="mt-1 block text-xs leading-relaxed text-[var(--c-muted)]">{tr('ob.allowReportedNote')}</span>
              </span>
            </label>
          ) : null}

          {preference === 'halal' ? (
            <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-[var(--c-muted)]">
              <ShieldCheck size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
              {tr('near.halalEmpty')}
            </p>
          ) : null}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <button type="button" className="btn btn-ghost" onClick={() => setStep(1)} data-testid="onboarding-back">
              <ArrowLeft size={16} aria-hidden="true" />
              {tr('ob.back')}
            </button>
            <button
              type="button"
              className="btn btn-lime"
              disabled={!preference}
              onClick={() => {
                if (!preference) return;
                completeOnboarding(location, preference, preference === 'halal' ? allowReported : false, preciseCoords);
              }}
              data-testid="onboarding-finish"
            >
              <UtensilsCrossed size={17} aria-hidden="true" />
              {tr('ob.finish')}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
