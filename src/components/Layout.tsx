import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  BookOpen, Code2, Download, Globe, Heart, Info, Map as MapIcon, MapPin, Menu, Moon, Settings, Stamp, Sun,
  UtensilsCrossed, WifiOff, X, type LucideIcon,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import type { CopyKey } from '@/lib/i18n';
import { HomeWordmarkLink, ProductLockup, Wordmark } from '@/components/Brand';
import { PwaManager } from '@/components/PwaManager';
import { Onboarding } from '@/components/Onboarding';

interface NavItem {
  to: string;
  key: CopyKey;
  icon: LucideIcon;
}

/** Four primary destinations only. Everything else lives under "More" / Settings. */
const PRIMARY_NAV: NavItem[] = [
  { to: '/', key: 'nav2.home', icon: UtensilsCrossed },
  { to: '/katalog', key: 'nav2.explore', icon: BookOpen },
  { to: '/berdekatan', key: 'nav2.nearby', icon: MapPin },
  { to: '/simpanan', key: 'nav2.saved', icon: Heart },
];

const SECONDARY_NAV: NavItem[] = [
  { to: '/peta', key: 'nav2.map', icon: MapIcon },
  { to: '/pasport', key: 'nav2.passport', icon: Stamp },
  { to: '/tentang', key: 'nav2.about', icon: Info },
  { to: '/tetapan', key: 'nav2.settings', icon: Settings },
];

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function useOnlineStatus(): boolean {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine !== false));
  useEffect(() => {
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);
  return online;
}

function useInstallPrompt() {
  const { t, showToast } = useApp();
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setDeferred(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferred(null);
      showToast(t('nav.installed'));
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, [showToast, t]);

  const install = async () => {
    if (!deferred) {
      showToast(t('nav.installUnavailable'));
      return;
    }
    await deferred.prompt();
    const choice = await deferred.userChoice;
    if (choice.outcome === 'accepted') setDeferred(null);
  };

  return { canInstall: !installed, install };
}

function NavBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="ml-0.5 inline-flex min-w-5 items-center justify-center rounded-full bg-chilli px-1.5 py-0.5 font-mono text-[10px] font-semibold leading-none text-ink">
      {count}
    </span>
  );
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
}

export function Layout() {
  const { t, toggleLang, theme, toggleTheme, favourites, onboardingComplete, location } = useApp();
  const { canInstall, install } = useInstallPrompt();
  const online = useOnlineStatus();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const locationRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    const closeOnOutside = (event: MouseEvent) => {
      if (locationRef.current && !locationRef.current.contains(event.target as Node)) setMenuOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    document.addEventListener('mousedown', closeOnOutside);
    return () => {
      window.removeEventListener('keydown', closeOnEscape);
      document.removeEventListener('mousedown', closeOnOutside);
    };
  }, [menuOpen]);

  const closeMenu = () => setMenuOpen(false);
  const locationLabel = location ? location.label : t('nav2.noLocation');

  if (!onboardingComplete) {
    return (
      <div className="flex min-h-screen flex-col">
        <a
          href="#main-content"
          onClick={(event: ReactMouseEvent<HTMLAnchorElement>) => {
            event.preventDefault();
            const main = document.getElementById('main-content');
            if (main) {
              main.focus({ preventScroll: true });
              main.scrollIntoView({ block: 'start' });
            }
          }}
          className="sr-only z-[200] rounded-md border-2 border-ink bg-lime px-4 py-2 font-bold text-ink focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
        >
          {t('nav.skip')}
        </a>
        <header className="border-b-2 border-[var(--c-line)]">
          <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-3 px-4 sm:px-6">
            <HomeWordmarkLink />
            <div className="flex items-center gap-1.5">
              <button type="button" onClick={toggleLang} className="btn btn-ghost btn-icon gap-1.5 px-3" aria-label={`${t('nav.langSwitchLabel')} ${t('nav.langSwitch')}`}>
                <Globe size={17} aria-hidden="true" />
                <span className="font-mono text-xs font-semibold">{t('nav.langSwitch')}</span>
              </button>
              <button type="button" onClick={toggleTheme} className="btn btn-ghost btn-icon" aria-label={t('nav.theme')}>
                {theme === 'dark' ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
              </button>
            </div>
          </div>
        </header>
        <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
          <Onboarding />
        </main>
        <p className="border-t-2 border-[var(--c-line)] px-4 py-4 text-center font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--c-muted)]">
          DanexLab · {t('brand.experiment')}
        </p>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main-content"
        onClick={(event: ReactMouseEvent<HTMLAnchorElement>) => {
          // HashRouter owns the URL hash for routes, so move focus programmatically instead of
          // letting the raw fragment navigation replace the current route with a 404.
          event.preventDefault();
          const main = document.getElementById('main-content');
          if (main) {
            main.focus({ preventScroll: true });
            main.scrollIntoView({ block: 'start' });
          }
        }}
        className="sr-only z-[200] rounded-md border-2 border-ink bg-lime px-4 py-2 font-bold text-ink focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        {t('nav.skip')}
      </a>
      <ScrollToTop />
      <header className="sticky top-0 z-50 border-b-2 border-[var(--c-line)] bg-[var(--c-bg)]/95 backdrop-blur-sm">
        <div className="relative mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-2 px-4 sm:px-6 md:h-[68px]">
          <div className="flex min-w-0 items-center gap-3">
            <HomeWordmarkLink onNavigate={closeMenu} />
            <Link
              to="/tetapan"
              className="hidden min-w-0 items-center gap-1.5 rounded-full border-2 border-[var(--c-line)] bg-[var(--c-surface)] px-3 py-1.5 text-sm font-semibold transition-colors hover:border-ink sm:inline-flex"
              aria-label={`${t('nav2.locationAria')}: ${locationLabel}. ${t('nav2.changeLocation')}`}
              data-testid="location-chip"
              title={t('nav2.changeLocation')}
            >
              <MapPin size={14} className="shrink-0" aria-hidden="true" />
              <span className="max-w-[13rem] truncate">{locationLabel}</span>
            </Link>
          </div>

          <nav aria-label={t('nav2.primaryAria')} className="hidden items-center gap-1 lg:flex">
            {PRIMARY_NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`}
              >
                <item.icon size={15} strokeWidth={2} aria-hidden="true" />
                <span>{t(item.key)}</span>
                {item.to === '/simpanan' ? <NavBadge count={favourites.length} /> : null}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-1 sm:gap-1.5">
            <Link
              to="/tetapan"
              className="inline-flex min-w-0 items-center gap-1.5 rounded-full border-2 border-[var(--c-line)] bg-[var(--c-surface)] px-2.5 py-1.5 text-xs font-semibold sm:hidden"
              aria-label={`${t('nav2.locationAria')}: ${locationLabel}. ${t('nav2.changeLocation')}`}
              data-testid="location-chip-mobile"
            >
              <MapPin size={13} className="shrink-0" aria-hidden="true" />
              <span className="max-w-[6.5rem] truncate">{locationLabel}</span>
            </Link>
            <button
              type="button"
              onClick={toggleLang}
              className="btn btn-ghost btn-icon gap-1.5 px-2.5"
              aria-label={`${t('nav.langSwitchLabel')} ${t('nav.langSwitch')}`}
              title={t('nav.langSwitchLabel')}
            >
              <Globe size={17} aria-hidden="true" />
              <span className="hidden font-mono text-xs font-semibold sm:inline">{t('nav.langSwitch')}</span>
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              className="btn btn-ghost btn-icon hidden sm:inline-flex"
              aria-label={t('nav.theme')}
              title={t('nav.theme')}
            >
              {theme === 'dark' ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
            </button>
            <div className="relative" ref={locationRef}>
              <button
                ref={menuButtonRef}
                type="button"
                className="btn btn-ghost btn-icon"
                aria-expanded={menuOpen}
                aria-controls="mobile-menu"
                aria-label={menuOpen ? t('nav.closeMenu') : t('nav.menu')}
                onClick={() => setMenuOpen((open) => !open)}
              >
                {menuOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
              </button>
              {menuOpen ? (
                <div
                  id="mobile-menu"
                  className="absolute right-0 top-[calc(100%+0.65rem)] z-50 w-64 overflow-hidden rounded-lg border-2 border-[var(--c-line)] bg-[var(--c-bg)] shadow-[6px_6px_0_var(--c-shadow)]"
                >
                  <nav aria-label={t('nav2.secondaryAria')} className="flex flex-col p-2">
                    {SECONDARY_NAV.map((item) => (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        onClick={closeMenu}
                        className={({ isActive }) => `mobile-nav-link ${isActive ? 'mobile-nav-link-active' : ''}`}
                      >
                        <span className="flex items-center gap-3">
                          <item.icon size={18} strokeWidth={2} aria-hidden="true" />
                          {t(item.key)}
                        </span>
                      </NavLink>
                    ))}
                    <div className="mt-2 border-t-2 border-[var(--c-line)] pt-2 lg:hidden">
                      {PRIMARY_NAV.map((item) => (
                        <NavLink
                          key={item.to}
                          to={item.to}
                          end={item.to === '/'}
                          onClick={closeMenu}
                          className={({ isActive }) => `mobile-nav-link ${isActive ? 'mobile-nav-link-active' : ''}`}
                        >
                          <span className="flex items-center gap-3">
                            <item.icon size={18} strokeWidth={2} aria-hidden="true" />
                            {t(item.key)}
                          </span>
                          {item.to === '/simpanan' ? <NavBadge count={favourites.length} /> : null}
                        </NavLink>
                      ))}
                    </div>
                    <div className="mt-2 border-t-2 border-[var(--c-line)] pt-2 sm:hidden">
                      <button type="button" onClick={toggleTheme} className="mobile-nav-link w-full">
                        {theme === 'dark' ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
                        {t('nav.theme')}
                      </button>
                    </div>
                  </nav>
                  {canInstall ? (
                    <div className="border-t-2 border-[var(--c-line)] p-2">
                      <button
                        type="button"
                        onClick={() => {
                          closeMenu();
                          void install();
                        }}
                        className="btn btn-lime w-full"
                      >
                        <Download size={18} aria-hidden="true" />
                        {t('nav.install')}
                      </button>
                    </div>
                  ) : null}
                  <p className="border-t-2 border-[var(--c-line)] px-4 py-3 font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--c-muted)]">
                    {t('brand.experiment')} · DanexLab
                  </p>
                </div>
              ) : null}
            </div>
          </div>
        </div>
        {!online ? (
          <div className="flex items-center justify-center gap-2 border-t-2 border-ink bg-ink px-4 py-2 text-center font-mono text-[11px] font-medium text-lime">
            <WifiOff size={14} aria-hidden="true" />
            {t('nav.offline')}
          </div>
        ) : null}
      </header>

      <main id="main-content" tabIndex={-1} className="flex-1 pb-[calc(4.25rem+env(safe-area-inset-bottom))] outline-none lg:pb-0">
        <Outlet />
      </main>

      <Footer onLinkClick={closeMenu} />

      {/* Mobile bottom navigation: four primary destinations only. */}
      <nav
        aria-label={t('nav2.mobileAria')}
        className="bottom-nav fixed inset-x-0 bottom-0 z-40 border-t-2 border-[var(--c-line)] bg-[var(--c-bg)]/95 backdrop-blur-sm lg:hidden"
      >
        <div className="mx-auto grid h-16 max-w-lg grid-cols-4">
          {PRIMARY_NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) => `flex flex-col items-center justify-center gap-1 px-1 text-[11px] font-semibold transition-colors ${isActive ? 'text-[var(--c-hot-text)]' : 'text-[var(--c-muted)]'}`}
            >
              <span className="relative flex items-center">
                <item.icon size={20} strokeWidth={2.1} aria-hidden="true" />
                {item.to === '/simpanan' && favourites.length > 0 ? (
                  <span className="absolute -right-2.5 -top-1.5 inline-flex min-w-4 items-center justify-center rounded-full bg-chilli px-1 font-mono text-[9px] font-bold leading-4 text-ink">
                    {favourites.length}
                  </span>
                ) : null}
              </span>
              {t(item.key)}
            </NavLink>
          ))}
        </div>
      </nav>
      <PwaManager />
    </div>
  );
}

function Footer({ onLinkClick }: { onLinkClick: () => void }) {
  const { t, lang } = useApp();
  const year = new Date().getFullYear();
  return (
    <footer className="mt-auto border-t-2 border-ink bg-ink text-paper">
      <div className="mx-auto grid max-w-[1280px] gap-8 px-4 py-10 sm:px-6 md:grid-cols-12 md:py-12">
        <div className="md:col-span-5">
          <Wordmark size="md" className="text-paper" />
          <div className="mt-3">
            <ProductLockup size="sm" />
          </div>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-paper/80">{t('footer.blurb')}</p>
          <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.12em] text-lime">{t('brand.tagline')}</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <span className="tag tag-lime">MIT</span>
            <span className="tag border-paper/50 bg-transparent text-paper">RM0</span>
          </div>
        </div>

        <nav aria-label={t('footer.explore')} className="md:col-span-3">
          <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-lime">{t('footer.explore')}</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {[...PRIMARY_NAV, ...SECONDARY_NAV].map((item) => (
              <li key={item.to}>
                <Link to={item.to} onClick={onLinkClick} className="inline-flex min-h-8 items-center text-paper/85 underline-offset-4 hover:text-lime hover:underline">
                  {t(item.key)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="md:col-span-4">
          <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-lime">{t('footer.trust')}</h2>
          <ul className="mt-3 space-y-2 text-sm text-paper/80">
            <li><Link to="/tentang" onClick={onLinkClick} className="underline-offset-4 hover:text-lime hover:underline">{t('footer.credits')}</Link></li>
            <li>{t('about.apiWeather')}</li>
            <li>OpenStreetMap · Overpass · Nominatim</li>
            <li>{t('about.fonts')}</li>
          </ul>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <a
              href="https://github.com/V3XXXX/danexlab-makanapamy"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-9 items-center gap-2 rounded border border-paper/40 px-3 py-1.5 font-mono text-xs font-medium text-paper transition-colors hover:border-lime hover:text-lime"
            >
              <Code2 size={15} aria-hidden="true" />
              GitHub
            </a>
            <span className="font-mono text-[11px] text-paper/60">{t('brand.experiment')}</span>
          </div>
        </div>
      </div>

      <div className="border-t border-paper/20">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-3 px-4 py-5 text-xs text-paper/65 sm:px-6 md:flex-row md:items-center md:justify-between">
          <p>
            © {year} Danish Asyraf · DanexLab.{' '}
            {lang === 'ms' ? 'Dicipta dan diselenggara oleh Danish Asyraf.' : 'Created and maintained by Danish Asyraf.'}
          </p>
          <p className="max-w-2xl leading-relaxed">{t('footer.disclaimer')}</p>
        </div>
      </div>
    </footer>
  );
}
