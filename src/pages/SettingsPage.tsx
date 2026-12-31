import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, RotateCcw, ShieldCheck, Trash2 } from 'lucide-react';
import type { DietaryPreference } from '@/types';
import { useApp } from '@/context/AppContext';
import { LocationControls } from '@/components/LocationControls';
import type { CopyKey } from '@/lib/i18n';

const PREF_KEYS: Array<{ id: DietaryPreference; key: CopyKey }> = [
  { id: 'halal', key: 'h2.dietHalal' },
  { id: 'non_halal', key: 'h2.dietNonHalal' },
  { id: 'all', key: 'h2.dietAll' },
];

export function SettingsPage() {
  const {
    t, lang, location, setLocation, dietaryPreference, setDietaryPreference, allowReportedHalal,
    setAllowReportedHalal, resetOnboarding, clearSavedFoods, clearSavedPlaces, showToast,
    favourites, passport, savedPlaces,
  } = useApp();
  const [confirmReset, setConfirmReset] = useState(false);
  const [showLocation, setShowLocation] = useState(false);

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 md:py-12">
      <header>
        <p className="eyebrow">DanexLab · {t('nav2.settings')}</p>
        <h1 className="mt-2.5 font-display text-4xl font-bold leading-[0.95] tracking-[-0.04em] sm:text-5xl">{t('set.title')}</h1>
        <p className="mt-3 text-base leading-relaxed text-[var(--c-muted)]">{t('set.lead')}</p>
      </header>

      <section className="card mt-6 p-5 sm:p-6" aria-labelledby="set-location-title">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="set-location-title" className="flex items-center gap-2 font-display text-2xl font-bold leading-tight">
              <MapPin size={20} aria-hidden="true" />
              {t('set.locationTitle')}
            </h2>
            <p className="mt-1.5 text-sm font-semibold" data-testid="settings-location">
              {location ? location.label : t('nav2.noLocation')}
            </p>
            {location?.accuracyM ? (
              <p className="mt-0.5 font-mono text-[11px] text-[var(--c-muted)]">
                {t('ob.gpsApprox', { km: Math.max(0.1, Math.round(location.accuracyM / 100) / 10) })}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setShowLocation((open) => !open)}
            aria-expanded={showLocation}
            aria-controls="settings-location-controls"
            data-testid="settings-change-location"
          >
            {t('set.changeLocation')}
          </button>
        </div>
        {showLocation ? (
          <div id="settings-location-controls" className="mt-4 border-t-2 border-[var(--c-line)] pt-4">
            <LocationControls
              current={location}
              onLocation={(next, precise) => {
                setLocation(next, precise ?? null);
                showToast(next ? `${t('set.currentLocation')}: ${next.label}` : t('nav2.noLocation'));
              }}
              testIdPrefix="settings-location"
            />
          </div>
        ) : null}
      </section>

      <section className="card mt-4 p-5 sm:p-6" aria-labelledby="set-diet-title">
        <h2 id="set-diet-title" className="font-display text-2xl font-bold leading-tight">{t('set.dietTitle')}</h2>
        <p className="mt-1.5 text-sm leading-relaxed text-[var(--c-muted)]">{t('ob.dietBody')}</p>
        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label={t('set.dietTitle')}>
          {PREF_KEYS.map((option) => (
            <button
              key={option.id}
              type="button"
              className="chip"
              aria-pressed={dietaryPreference === option.id}
              onClick={() => {
                setDietaryPreference(option.id);
                if (option.id !== 'halal') setAllowReportedHalal(false);
                showToast(t('set.savedToast'));
              }}
              data-testid={`settings-diet-${option.id}`}
            >
              {t(option.key)}
            </button>
          ))}
        </div>
        {dietaryPreference === 'halal' ? (
          <label htmlFor="settings-allow-reported" className="mt-4 flex items-start gap-2.5 rounded-lg border-2 border-[var(--c-line)] bg-[var(--c-surface-2)] p-3 text-sm leading-snug">
            <input
              id="settings-allow-reported"
              type="checkbox"
              checked={allowReportedHalal}
              onChange={(event) => setAllowReportedHalal(event.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#141613]"
              data-testid="settings-allow-reported"
            />
            <span className="sr-only">{t('set.allowReported')}</span>
            <span aria-hidden="true">
              <strong className="block font-semibold">{t('set.allowReported')}</strong>
              <span className="mt-1 block text-xs leading-relaxed text-[var(--c-muted)]">{t('ob.allowReportedNote')}</span>
            </span>
          </label>
        ) : null}
        {dietaryPreference === 'halal' ? (
          <p className="mt-3 text-xs leading-relaxed text-[var(--c-muted)]">
            {lang === 'ms'
              ? 'Tiada pensijilan halal rasmi disimpan dalam apl ini. Semak portal rasmi JAKIM sebelum anda membuat keputusan.'
              : 'No official halal certification is stored in this app. Check the official JAKIM portal before deciding.'}{' '}
            <a href="https://www.halal.gov.my/" target="_blank" rel="noopener noreferrer" className="font-semibold underline underline-offset-2">
              halal.gov.my
            </a>
          </p>
        ) : null}
      </section>

      <section className="card mt-4 p-5 sm:p-6" aria-labelledby="set-data-title">
        <h2 id="set-data-title" className="font-display text-2xl font-bold leading-tight">{t('set.dataTitle')}</h2>
        <p className="mt-1.5 text-sm text-[var(--c-muted)]">
          {favourites.length} {lang === 'ms' ? 'disimpan' : 'saved'} · {passport.length} {lang === 'ms' ? 'pasport' : 'passport'} · {savedPlaces.length} {lang === 'ms' ? 'tempat' : 'places'}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {!confirmReset ? (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirmReset(true)} data-testid="settings-reset-onboarding">
              <RotateCcw size={15} aria-hidden="true" />
              {t('set.resetOnboarding')}
            </button>
          ) : (
            <>
              <button
                type="button"
                className="btn btn-hot btn-sm"
                onClick={() => {
                  resetOnboarding();
                  setConfirmReset(false);
                  showToast(t('set.savedToast'));
                }}
                data-testid="settings-reset-confirm"
              >
                {t('set.confirmReset')}
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirmReset(false)}>
                {t('common.cancel')}
              </button>
            </>
          )}
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => {
              clearSavedFoods();
              showToast(t('set.savedToast'));
            }}
            data-testid="settings-clear-foods"
          >
            <Trash2 size={15} aria-hidden="true" />
            {t('set.clearSaved')}
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => {
              clearSavedPlaces();
              showToast(t('set.savedToast'));
            }}
            data-testid="settings-clear-places"
          >
            <Trash2 size={15} aria-hidden="true" />
            {t('set.clearSavedPlaces')}
          </button>
        </div>
      </section>

      <section className="mt-4 rounded-lg border-2 border-dashed border-[var(--c-line)] p-5">
        <h2 className="flex items-center gap-2 font-display text-xl font-bold leading-tight">
          <ShieldCheck size={18} aria-hidden="true" />
          {t('set.privacyTitle')}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[var(--c-muted)]">{t('set.privacyBody')}</p>
        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold">
          <Link to="/tentang" className="underline underline-offset-2 hover:text-[var(--c-hot-text)]">{t('nav2.about')}</Link>
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-[var(--c-hot-text)]">OpenStreetMap attribution</a>
          <a href="https://www.halal.gov.my/" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-[var(--c-hot-text)]">JAKIM Halal Malaysia</a>
        </p>
      </section>
    </div>
  );
}

export default SettingsPage;
