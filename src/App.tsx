import { lazy, Suspense, type ReactNode } from 'react';
import { HashRouter, Route, Routes } from 'react-router-dom';
import { LoaderCircle } from 'lucide-react';
import { Layout } from '@/components/Layout';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { useApp } from '@/context/AppContext';
import { HomePage } from '@/pages/HomePage';

const CataloguePage = lazy(() => import('@/pages/CataloguePage'));
const MapPage = lazy(() => import('@/pages/MapPage'));
const FavouritesPage = lazy(() => import('@/pages/FavouritesPage'));
const PassportPage = lazy(() => import('@/pages/PassportPage'));
const AboutPage = lazy(() => import('@/pages/AboutPage'));
const NearbyPage = lazy(() => import('@/pages/NearbyPage'));
const SettingsPage = lazy(() => import('@/pages/SettingsPage'));
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'));

function PageLoading() {
  const { t } = useApp();
  return (
    <div className="flex min-h-[50vh] items-center justify-center px-4 py-16" role="status" aria-live="polite">
      <p className="flex items-center gap-2 font-mono text-xs font-medium uppercase tracking-[0.1em] text-[var(--c-muted)]">
        <LoaderCircle size={18} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
        {t('common.loading')}
      </p>
    </div>
  );
}

function withSuspense(element: ReactNode) {
  return <Suspense fallback={<PageLoading />}>{element}</Suspense>;
}

export function App() {
  return (
    <ErrorBoundary>
      <HashRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<HomePage />} />
            <Route path="katalog" element={withSuspense(<CataloguePage />)} />
            <Route path="berdekatan" element={withSuspense(<NearbyPage />)} />
            <Route path="peta" element={withSuspense(<MapPage />)} />
            <Route path="tetapan" element={withSuspense(<SettingsPage />)} />
            <Route path="simpanan" element={withSuspense(<FavouritesPage />)} />
            <Route path="pasport" element={withSuspense(<PassportPage />)} />
            <Route path="tentang" element={withSuspense(<AboutPage />)} />
            <Route path="*" element={withSuspense(<NotFoundPage />)} />
          </Route>
        </Routes>
      </HashRouter>
    </ErrorBoundary>
  );
}

export default App;
