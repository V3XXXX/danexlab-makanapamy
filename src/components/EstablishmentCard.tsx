import { Bookmark, BookmarkCheck, Clock, ExternalLink, Globe, MapPin, Navigation, Phone, RotateCcw } from 'lucide-react';
import type { Lang, SavedEstablishment } from '@/types';
import { useApp } from '@/context/AppContext';
import type { NearbyPlace, PlaceKind } from '@/lib/places';
import {
  buildGoogleMapsDirectionsUrl, buildGoogleMapsSearchUrl, establishmentGoogleMapsTerm,
} from '@/lib/mapsLinks';
import { DIETARY_STATUS_LABELS, DIETARY_STATUS_NOTES } from '@/lib/halal';
import { formatDistance } from '@/lib/format';
import type { CopyKey } from '@/lib/i18n';

const KIND_KEYS: Record<PlaceKind, CopyKey> = {
  restaurant: 'near.kindRestaurant',
  fast_food: 'near.kindFastFood',
  cafe: 'near.kindCafe',
  food_court: 'near.kindFoodCourt',
  hawker_stall: 'near.kindHawker',
  bakery: 'near.kindBakery',
  ice_cream: 'near.kindIceCream',
  other: 'near.kindOther',
};

const STATUS_STYLE = {
  verified_halal: 'bg-lime text-ink',
  reported_halal: 'bg-[var(--c-surface-2)] text-ink',
  non_halal: 'bg-chilli text-ink',
  unknown: 'bg-[var(--c-surface-2)] text-[var(--c-muted)]',
} as const;

function kindLabel(kind: PlaceKind, t: (key: CopyKey) => string): string {
  return t(KIND_KEYS[kind]);
}

function toSaved(place: NearbyPlace): SavedEstablishment {
  return {
    id: place.id,
    name: place.name,
    ...(place.brand ? { brand: place.brand } : {}),
    kind: place.kind,
    ...(place.cuisine ? { cuisine: place.cuisine } : {}),
    lat: place.lat,
    lon: place.lon,
    dietaryStatus: place.dietaryStatus,
    savedAt: Date.now(),
  };
}

interface EstablishmentCardProps {
  place: NearbyPlace;
  variant?: 'result' | 'list';
  index?: number;
  reasonKeys?: string[];
  onAnother?: () => void;
}

export function EstablishmentCard({ place, variant = 'list', index, reasonKeys = [], onAnother }: EstablishmentCardProps) {
  const { t, lang, savedPlaces, toggleSavedPlace } = useApp();
  const saved = savedPlaces.some((item) => item.id === place.id);
  const status = place.dietaryStatus;
  const reasonCopy: Record<string, CopyKey> = {
    near: 'result.reasons.near',
    cuisineMatch: 'result.reasons.cuisineMatch',
    reportedHalal: 'result.reasons.reportedHalal',
    nonHalal: 'result.reasons.nonHalal',
    verifiedHalal: 'result.reasons.verifiedHalal',
    weatherCool: 'result.reasons.weatherCool',
    weatherWarm: 'result.reasons.weatherWarm',
    hasHours: 'result.reasons.hasHours',
    nearbyOption: 'result.reasons.nearbyOption',
  };
  const l = lang as Lang;

  return (
    <article
      className={`card overflow-hidden ${variant === 'result' ? 'ring-2 ring-lime' : ''}`}
      data-testid="place-card"
      data-place-id={place.id}
      aria-label={place.name}
    >
      <div className="p-4 sm:p-5">
        <div className="flex items-start gap-3">
          {typeof index === 'number' ? (
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-lime font-mono text-xs font-bold text-ink">
              {index + 1}
            </span>
          ) : (
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border-2 border-ink bg-ink text-lime" aria-hidden="true">
              <MapPin size={17} />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
              <div className="min-w-0">
                <h3 className="font-display text-xl font-bold leading-tight tracking-[-0.02em] [overflow-wrap:anywhere]">
                  {place.name}
                </h3>
                <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] text-[var(--c-muted)]">
                  <span>{kindLabel(place.kind, t)}</span>
                  <span aria-hidden="true">·</span>
                  <span data-testid="place-distance">≈ {formatDistance(place.distanceM, l)}</span>
                  {place.cuisine ? (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{place.cuisine}</span>
                    </>
                  ) : null}
                  {place.brand ? (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{place.brand}</span>
                    </>
                  ) : null}
                </p>
              </div>
              <span
                className={`inline-flex shrink-0 items-center rounded border-2 border-ink px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] ${STATUS_STYLE[status]}`}
                data-testid="place-dietary-status"
                data-status={status}
                title={DIETARY_STATUS_NOTES[status][l]}
              >
                {DIETARY_STATUS_LABELS[status][l]}
              </span>
            </div>

            {status !== 'unknown' ? (
              <p className="mt-2 text-xs leading-relaxed text-[var(--c-muted)]">{DIETARY_STATUS_NOTES[status][l]}</p>
            ) : null}

            {reasonKeys.length > 0 && variant === 'result' ? (
              <ul className="mt-3 flex flex-wrap gap-1.5">
                {reasonKeys.map((reason) => (
                  <li key={reason} className="tag tag-lime">{t(reasonCopy[reason] ?? 'result.reasons.nearbyOption')}</li>
                ))}
              </ul>
            ) : null}

            <div className="mt-3 space-y-1.5 text-sm leading-snug text-[var(--c-muted)]">
              {place.address ? (
                <p className="flex items-start gap-1.5">
                  <MapPin size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
                  <span>{place.address}</span>
                </p>
              ) : null}
              {place.openingHours ? (
                <p className="flex items-start gap-1.5">
                  <Clock size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
                  <span><span className="sr-only">{t('near.hours')}: </span>{place.openingHours}</span>
                </p>
              ) : null}
            </div>

            {variant === 'result' ? (
              <p className="mt-2 text-xs leading-relaxed text-[var(--c-muted)]" data-testid="place-budget-note">
                {t('near.budgetUnknown')} {t('near.autoNote')}
              </p>
            ) : null}

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <a
                href={buildGoogleMapsDirectionsUrl(place)}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-lime btn-sm"
                data-testid="place-directions"
              >
                <Navigation size={15} aria-hidden="true" />
                {t('near.directionsGmaps')}
              </a>
              <a
                href={buildGoogleMapsSearchUrl(establishmentGoogleMapsTerm(place), { lat: place.lat, lon: place.lon })}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-ghost btn-sm"
                data-testid="place-gmaps-search"
              >
                <ExternalLink size={14} aria-hidden="true" />
                {t('near.tryGmaps')}
              </a>
              <button
                type="button"
                className={`btn btn-sm ${saved ? 'btn-ink' : 'btn-ghost'}`}
                aria-pressed={saved}
                onClick={() => toggleSavedPlace(toSaved(place))}
                data-testid="place-save"
              >
                {saved ? <BookmarkCheck size={15} aria-hidden="true" /> : <Bookmark size={15} aria-hidden="true" />}
                {saved ? t('near.saved') : t('near.save')}
              </button>
              {onAnother ? (
                <button type="button" className="btn btn-ghost btn-sm" onClick={onAnother} data-testid="place-another">
                  <RotateCcw size={15} aria-hidden="true" />
                  {t('near.another')}
                </button>
              ) : null}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-semibold">
              {place.website ? (
                <a href={place.website} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline underline-offset-2 hover:text-[var(--c-hot-text)]">
                  <Globe size={12} aria-hidden="true" />
                  {t('near.website')}
                </a>
              ) : null}
              {place.phone ? (
                <a href={`tel:${place.phone.replace(/[^\d+]/g, '')}`} className="inline-flex items-center gap-1 underline underline-offset-2 hover:text-[var(--c-hot-text)]">
                  <Phone size={12} aria-hidden="true" />
                  {place.phone}
                </a>
              ) : null}
              <a href={place.osmUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline underline-offset-2 hover:text-[var(--c-hot-text)]" data-testid="place-osm-link">
                <MapPin size={12} aria-hidden="true" />
                {t('near.osmLink')}
              </a>
              {place.dietaryEvidence.length > 0 ? (
                <span className="font-mono text-[10px] font-normal text-[var(--c-muted)]">
                  {t('near.evidence')}: {place.dietaryEvidence.join(', ')}
                </span>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
