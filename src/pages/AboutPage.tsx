import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft, BrainCircuit, Camera, Database, ExternalLink, FileText, HeartHandshake, Lock, ScrollText, ShieldCheck, Sparkles,
} from 'lucide-react';
import { DATASET_STATS, FOODS, FOOD_COUNT } from '@/data/foods';
import { useApp } from '@/context/AppContext';
import type { CopyKey } from '@/lib/i18n';
import { foodName } from '@/lib/i18n';
import { isFallbackImage } from '@/data/foods';

const REPO_URL = 'https://github.com/danexlab/danexlab-makanapamy';
const CREDITS_PREVIEW = 12;

const REPO_LINKS: Array<{ file: string; key: CopyKey }> = [
  { file: 'CONTRIBUTING.md', key: 'about.linkContributing' },
  { file: 'CODE_OF_CONDUCT.md', key: 'about.linkConduct' },
  { file: 'SECURITY.md', key: 'about.linkSecurity' },
  { file: 'BRANDING.md', key: 'about.linkBranding' },
  { file: 'THIRD_PARTY_NOTICES.md', key: 'about.linkNotices' },
  { file: 'docs/CREDITS.md', key: 'about.linkCredits' },
];

const SECTIONS: Array<{ title: CopyKey; body: CopyKey; icon: typeof Sparkles; number: string }> = [
  { title: 'about.storyTitle', body: 'about.storyBody', icon: Sparkles, number: '01' },
  { title: 'about.rulesTitle', body: 'about.rulesBody', icon: ScrollText, number: '02' },
  { title: 'about.privacyTitle', body: 'about.privacyBody', icon: Lock, number: '03' },
  { title: 'about.honestyTitle', body: 'about.honestyBody', icon: ShieldCheck, number: '04' },
  { title: 'about.aiTitle', body: 'about.aiBody', icon: BrainCircuit, number: '05' },
];

export function AboutPage() {
  const { t, lang } = useApp();
  const [showAllCredits, setShowAllCredits] = useState(false);

  const photoCredits = useMemo(
    () =>
      FOODS.filter((food) => !isFallbackImage(food)).sort((a, b) => foodName(a, lang).localeCompare(foodName(b, lang), lang)),
    [lang],
  );
  const fallbackFoods = useMemo(() => FOODS.filter((food) => isFallbackImage(food)), []);
  const visibleCredits = showAllCredits ? photoCredits : photoCredits.slice(0, CREDITS_PREVIEW);

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 md:py-12">
      <header className="max-w-3xl">
        <p className="eyebrow">{t('about.eyebrow')}</p>
        <h1 className="mt-3 font-display text-4xl font-bold leading-[0.9] tracking-[-0.04em] sm:text-5xl md:text-6xl">
          {t('about.title')}
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-[var(--c-muted)] sm:text-lg">
          {t('brand.tagline')} · {t('brand.experiment')}
        </p>
      </header>

      <div className="mt-8 grid gap-5 md:grid-cols-2">
        {SECTIONS.map((section, index) => {
          const Icon = section.icon;
          const wide = index === 0;
          return (
            <section
              key={section.number}
              className={`card p-5 md:p-7 ${wide ? 'md:col-span-2' : ''}`}
              aria-labelledby={`about-section-${section.number}`}
            >
              <div className="flex items-start justify-between gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border-2 border-ink bg-lime text-ink" aria-hidden="true">
                  <Icon size={21} />
                </span>
                <span className="font-mono text-[11px] font-semibold tracking-[0.14em] text-[var(--c-muted)]">{section.number}</span>
              </div>
              <h2 id={`about-section-${section.number}`} className="mt-5 font-display text-2xl font-bold leading-[1.02] tracking-[-0.025em] md:text-3xl">
                {t(section.title)}
              </h2>
              <p className="mt-3 max-w-3xl text-[0.98rem] leading-relaxed text-[var(--c-muted)]">{t(section.body)}</p>
            </section>
          );
        })}
      </div>

      {/* Services + licence */}
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <section className="card p-5 md:p-7" aria-labelledby="about-services-title">
          <h2 id="about-services-title" className="flex items-center gap-2 font-display text-2xl font-bold leading-none tracking-[-0.025em]">
            <Database size={20} aria-hidden="true" />
            {t('about.apiTitle')}
          </h2>
          <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-[var(--c-muted)]">
            <li className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-chilli" aria-hidden="true" />{t('about.apiWeather')}</li>
            <li className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-chilli" aria-hidden="true" />{t('about.apiMap')}</li>
            <li className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-chilli" aria-hidden="true" />{t('about.apiFood')}</li>
            <li className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-chilli" aria-hidden="true" />{t('about.fonts')}</li>
          </ul>
        </section>

        <section className="card p-5 md:p-7" aria-labelledby="about-license-title">
          <h2 id="about-license-title" className="flex items-center gap-2 font-display text-2xl font-bold leading-none tracking-[-0.025em]">
            <FileText size={20} aria-hidden="true" />
            {t('about.openSource')}
          </h2>
          <p className="mt-3 text-[0.98rem] leading-relaxed text-[var(--c-muted)]">{t('about.license')}</p>
          <p className="mt-2 text-[0.98rem] leading-relaxed text-[var(--c-muted)]">{t('about.openSourceBody')}</p>

          <h3 className="label-mono mt-5">{t('about.repoTitle')}</h3>
          <p className="mt-1 text-sm text-[var(--c-muted)]">{t('about.repoLead')}</p>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {REPO_LINKS.map((link) => (
              <li key={link.file}>
                <a
                  href={`${REPO_URL}/blob/main/${link.file}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-9 items-center gap-1.5 text-sm font-semibold underline underline-offset-2 hover:text-[var(--c-hot-text)]"
                >
                  {t(link.key)}
                  <ExternalLink size={12} aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>
          <div className="mt-5 flex flex-wrap gap-2">
            <span className="tag tag-lime">MIT · {lang === 'ms' ? 'kod asal' : 'original code'}</span>
            <span className="tag">CC BY / CC BY-SA / CC0 · {lang === 'ms' ? 'foto' : 'photos'}</span>
            <span className="tag">OFL 1.1 · {lang === 'ms' ? 'fon' : 'fonts'}</span>
            <span className="tag">ODbL · {lang === 'ms' ? 'peta' : 'map data'}</span>
          </div>
          <p className="mt-4 font-mono text-[11px] leading-relaxed text-[var(--c-muted)]">
            © {new Date().getFullYear()} Danish Asyraf · DanexLab. {lang === 'ms' ? 'Dicipta dan diselenggara oleh Danish Asyraf.' : 'Created and maintained by Danish Asyraf.'}
          </p>
        </section>
      </div>

      {/* Credits */}
      <section className="card mt-5 overflow-hidden" aria-labelledby="about-credits-title" data-testid="credits-section">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[var(--c-line)] p-5 md:p-7">
          <div className="max-w-2xl">
            <h2 id="about-credits-title" className="flex items-center gap-2 font-display text-2xl font-bold leading-none tracking-[-0.025em] md:text-3xl">
              <Camera size={22} aria-hidden="true" />
              {t('about.creditsTitle')}
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-[var(--c-muted)]">
              {t('about.creditsLead', { photos: DATASET_STATS.withPhotos, fallbacks: DATASET_STATS.fallback })}
            </p>
          </div>
          <a
            href={`${REPO_URL}/blob/main/docs/CREDITS.md`}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-ghost btn-sm"
          >
            docs/CREDITS.md
            <ExternalLink size={13} aria-hidden="true" />
          </a>
        </div>

        <div className="p-5 md:p-7">
          <ul className="grid gap-x-8 gap-y-4 md:grid-cols-2" data-testid="credits-list">
            {visibleCredits.map((food) => (
              <li key={food.id} className="border-b border-dashed border-[var(--c-line)] pb-3 text-sm leading-relaxed last:border-b-0">
                <p className="font-display text-base font-bold leading-tight">{foodName(food, lang)}</p>
                <p className="mt-1 text-xs text-[var(--c-muted)]">
                  {food.imageCredit.author} ·{' '}
                  <a
                    href={food.imageCredit.licenseUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline underline-offset-2 hover:text-[var(--c-hot-text)]"
                  >
                    {food.imageCredit.license}
                  </a>{' '}
                  ·{' '}
                  <a
                    href={food.imageCredit.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline underline-offset-2 hover:text-[var(--c-hot-text)]"
                  >
                    Wikimedia Commons
                  </a>
                </p>
              </li>
            ))}
          </ul>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t-2 border-[var(--c-line)] pt-4">
            <p className="font-mono text-[11px] text-[var(--c-muted)]">
              {t('about.creditsCount', { shown: visibleCredits.length, total: DATASET_STATS.withPhotos })}
            </p>
            {!showAllCredits && photoCredits.length > CREDITS_PREVIEW ? (
              <button type="button" className="btn btn-ink btn-sm" onClick={() => setShowAllCredits(true)} data-testid="credits-show-all">
                {t('about.creditsShowAll')}
              </button>
            ) : null}
          </div>

          <div className="mt-5 rounded-lg border-2 border-[var(--c-line)] bg-[var(--c-surface-2)] p-4">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.1em]">
              {t('about.creditsFallback')} · {fallbackFoods.length}
            </p>
            <p className="mt-2 text-xs leading-relaxed text-[var(--c-muted)]">
              {fallbackFoods.map((food) => foodName(food, lang)).join(' · ')}
            </p>
          </div>
        </div>
      </section>

      <section className="card mt-5 p-5 md:p-7" aria-labelledby="about-data-title">
        <h2 id="about-data-title" className="flex items-center gap-2 font-display text-2xl font-bold leading-none tracking-[-0.025em]">
          <HeartHandshake size={21} aria-hidden="true" />
          {t('about.dataTitle')}
        </h2>
        <p className="mt-3 max-w-4xl text-[0.98rem] leading-relaxed text-[var(--c-muted)]">{t('about.dataBody')}</p>
        <p className="mt-3 font-mono text-[11px] text-[var(--c-muted)]">
          {FOOD_COUNT} {lang === 'ms' ? 'hidangan' : 'dishes'} · {DATASET_STATS.communities.length} {lang === 'ms' ? 'komuniti' : 'communities'} · {DATASET_STATS.statesRepresented} {lang === 'ms' ? 'negeri & wilayah' : 'states & FTs'}
        </p>
      </section>

      <div className="mt-8">
        <Link to="/" className="btn btn-lime">
          <ArrowLeft size={18} aria-hidden="true" />
          {t('about.backHome')}
        </Link>
      </div>
    </div>
  );
}

export default AboutPage;
