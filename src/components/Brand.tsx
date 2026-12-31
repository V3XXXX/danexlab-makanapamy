import { Link } from 'react-router-dom';

export function BrandMark({ size = 36, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      role="img"
      aria-label="MakanApaMY"
      focusable="false"
    >
      <rect width="64" height="64" rx="14" fill="#141613" />
      <circle cx="48.5" cy="15.5" r="4.2" fill="#FF6347" />
      <path
        d="M22.5 23.5c-2.8-3.6 2.8-5.4 0-9.5M31.5 23.5c-2.8-3.6 2.8-5.4 0-9.5"
        fill="none"
        stroke="#D4FA45"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <path d="M11 32.5h42c0 12.6-9.4 21-21 21s-21-8.4-21-21Z" fill="#D4FA45" />
      <rect x="7.5" y="28.5" width="49" height="5.6" rx="2.8" fill="#F5F2E9" />
      <path d="M21 55h22" stroke="#F5F2E9" strokeWidth="3.4" strokeLinecap="round" />
    </svg>
  );
}

export function Wordmark({ withMark = true, size = 'md', className = '' }: { withMark?: boolean; size?: 'sm' | 'md' | 'lg'; className?: string }) {
  const text = size === 'lg' ? 'text-4xl md:text-5xl' : size === 'sm' ? 'text-xl' : 'text-2xl';
  const markSize = size === 'lg' ? 48 : size === 'sm' ? 28 : 36;
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      {withMark ? <BrandMark size={markSize} /> : null}
      <span className={`font-display font-bold tracking-[-0.045em] leading-none ${text}`}>
        danexlab<span className="ml-0.5 inline-block h-[0.28em] w-[0.28em] rounded-full bg-chilli align-baseline" aria-hidden="true" />
      </span>
    </span>
  );
}

export function ProductLockup({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const text = size === 'lg' ? 'text-2xl md:text-3xl' : size === 'sm' ? 'text-base' : 'text-xl';
  const badge = size === 'lg' ? 'text-sm px-2 py-1' : 'text-[10px] px-1.5 py-0.5';
  return (
    <span className={`inline-flex items-center gap-1.5 font-display font-bold tracking-[-0.03em] leading-none ${text}`}>
      <span>makanapa</span>
      <span className={`inline-block -rotate-3 border-2 border-ink bg-chilli font-mono font-semibold uppercase leading-none text-ink ${badge}`}>
        MY
      </span>
    </span>
  );
}

export function HomeWordmarkLink({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <Link
      to="/"
      onClick={onNavigate}
      className="group inline-flex items-center gap-2 rounded-md py-1 pr-2 text-[var(--c-fg)] no-underline"
      aria-label="MakanApaMY — DanexLab"
    >
      <Wordmark size="md" className="transition-transform group-hover:-rotate-1" />
    </Link>
  );
}
