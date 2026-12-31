import { Link } from 'react-router-dom';
import { ArrowLeft, BookOpen, Compass } from 'lucide-react';
import { useApp } from '@/context/AppContext';

export function NotFoundPage() {
  const { t } = useApp();
  return (
    <div className="mx-auto flex max-w-[1280px] flex-col items-start px-4 py-14 sm:px-6 md:py-24">
      <p className="eyebrow">404 · {t('brand.experiment')}</p>
      <p className="mt-4 font-display text-[7rem] font-bold leading-[0.78] tracking-[-0.06em] text-[var(--c-hot-text)] sm:text-[11rem]">404</p>
      <h1 className="mt-4 font-display text-3xl font-bold leading-[0.95] tracking-[-0.03em] sm:text-5xl">
        {t('common.notFoundTitle')}
      </h1>
      <p className="mt-3 max-w-lg text-base leading-relaxed text-[var(--c-muted)]">{t('common.notFoundBody')}</p>
      <div className="mt-7 flex flex-wrap gap-3">
        <Link to="/" className="btn btn-lime">
          <ArrowLeft size={18} aria-hidden="true" />
          {t('common.goHome')}
        </Link>
        <Link to="/katalog" className="btn btn-ghost">
          <BookOpen size={18} aria-hidden="true" />
          {t('nav.catalog')}
        </Link>
        <Link to="/peta" className="btn btn-ghost">
          <Compass size={18} aria-hidden="true" />
          {t('nav.map')}
        </Link>
      </div>
    </div>
  );
}

export default NotFoundPage;
