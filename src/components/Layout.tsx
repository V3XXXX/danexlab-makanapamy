import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
// useLocation is used by ScrollToTop below.
import {
  BookOpen, Code2, Download, Globe, Heart, Info, MapPin, Menu, Moon, Stamp, Sun, UtensilsCrossed, WifiOff, X,
  type LucideIcon,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import type { CopyKey } from '@/lib/i18n';
import { HomeWordmarkLink, ProductLockup, Wordmark } from '@/components/Brand';
import { PwaManager } from '@/components/PwaManager';

interface NavItem {
  to: string;
  key: CopyKey;
  icon: LucideIcon;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', key: 'nav.home', icon: UtensilsCrossed },
  { to: '/katalog', key: 'nav.catalog', icon: BookOpen },
  { to: '/peta', key: 'nav.map', icon: MapPin },
  { to: '/simpanan', key: 'nav.favourites', icon: Heart },
  { to: '/pasport', key: 'nav.passport', icon: Stamp },
  { to: '/tentang', key: 'nav.about', icon: Info },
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
  const { t, lang, toggleLang, theme, toggleTheme, favourites } = useApp();
  const { canInstall, install } = useInstallPrompt();
  const online = useOnlineStatus();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [menuOpen]);

  const closeMenu = () => setMenuOpen(false);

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
        <div className="relative mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-3 px-4 sm:px-6 md:h-[72px]">
          <HomeWordmarkLink onNavigate={closeMenu} />

          <nav aria-label={lang === 'ms' ? 'Navigasi utama' : 'Main navigation'} className="hidden items-center gap-1 lg:flex">
            {NAV_ITEMS.map((item) => (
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

          <div className="flex items-center gap-1.5 sm:gap-2">
            {canInstall ? (
              <button
                type="button"
                onClick={() => void install()}
                className="btn btn-ghost btn-icon hidden md:inline-flex"
                aria-label={t('nav.install')}
                title={t('nav.install')}
              >
                <Download size={18} aria-hidden="true" />
              </button>
            ) : null}
            <button
              type="button"
              onClick={toggleLang}
              className="btn btn-ghost btn-icon gap-1.5 px-3"
              aria-label={`${t('nav.langSwitchLabel')} ${t('nav.langSwitch')}`}
              title={t('nav.langSwitchLabel')}
            >
              <Globe size={17} aria-hidden="true" />
              <span className="font-mono text-xs font-semibold">{t('nav.langSwitch')}</span>
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              className="btn btn-ghost btn-icon"
              aria-label={t('nav.theme')}
              title={t('nav.theme')}
            >
              {theme === 'dark' ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
            </button>
            <button
              ref={menuButtonRef}
              type="button"
              className="btn btn-ghost btn-icon lg:hidden"
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              aria-label={menuOpen ? t('nav.closeMenu') : t('nav.menu')}
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
            </button>
          </div>

          {menuOpen ? (
            <div
              id="mobile-menu"
              className="absolute inset-x-0 top-full max-h-[calc(100vh-4rem)] overflow-y-auto border-b-2 border-[var(--c-line)] bg-[var(--c-bg)] px-4 pb-5 pt-3 shadow-[0_6px_0_var(--c-shadow)] lg:hidden"
            >
              <nav aria-label={lang === 'ms' ? 'Navigasi mudah alih' : 'Mobile navigation'} className="flex flex-col gap-1.5">
                {NAV_ITEMS.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    onClick={closeMenu}
                    className={({ isActive }) => `mobile-nav-link ${isActive ? 'mobile-nav-link-active' : ''}`}
                  >
                    <span className="flex items-center gap-3">
                      <item.icon size={19} strokeWidth={2} aria-hidden="true" />
                      {t(item.key)}
                    </span>
                    {item.to === '/simpanan' ? <NavBadge count={favourites.length} /> : null}
                  </NavLink>
                ))}
              </nav>
              {canInstall ? (
                <button
                  type="button"
                  onClick={() => {
                    closeMenu();
                    void install();
                  }}
                  className="btn btn-lime mt-4 w-full"
                >
                  <Download size={18} aria-hidden="true" />
                  {t('nav.install')}
                </button>
              ) : null}
              <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--c-muted)]">
                {t('brand.experiment')} · DanexLab
              </p>
            </div>
          ) : null}
        </div>
        {!online ? (
          <div className="flex items-center justify-center gap-2 border-t-2 border-ink bg-ink px-4 py-2 text-center font-mono text-[11px] font-medium text-lime">
            <WifiOff size={14} aria-hidden="true" />
            {t('nav.offline')}
          </div>
        ) : null}
      </header>

      <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
        <Outlet />
      </main>

      <Footer onLinkClick={closeMenu} />
      <PwaManager />
    </div>
  );
}

function Footer({ onLinkClick }: { onLinkClick: () => void }) {
  const { t, lang } = useApp();
  const year = new Date().getFullYear();
  return (
    <footer className="mt-auto border-t-2 border-ink bg-ink text-paper">
      <div className="mx-auto grid max-w-[1280px] gap-8 px-4 py-10 sm:px-6 md:grid-cols-12 md:py-14">
        <div className="md:col-span-5">
          <Wordmark size="md" className="text-paper" />
          <div className="mt-3">
            <ProductLockup size="sm" />
          </div>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-paper/80">{t('footer.blurb')}</p>
          <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.12em] text-lime">
            {t('brand.tagline')}
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <span className="tag tag-lime">MIT</span>
            <span className="tag border-paper/50 bg-transparent text-paper">RM0</span>
            <span className="tag max-w-full whitespace-normal border-paper/50 bg-transparent text-left text-paper">{t('footer.made')}</span>
          </div>
        </div>

        <nav aria-label={t('footer.explore')} className="md:col-span-3">
          <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-lime">{t('footer.explore')}</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {NAV_ITEMS.map((item) => (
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
            <li>{t('about.apiMap')}</li>
            <li>{t('about.fonts')}</li>
          </ul>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <a
              href="https://github.com/danexlab/danexlab-makanapamy"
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
