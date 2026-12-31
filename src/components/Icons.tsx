import { UpgradeId } from '../game/types';

export function CoinIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="10" fill="#1e2b36" />
      <circle cx="12" cy="12" r="8.2" fill="#f5b32a" />
      <circle cx="12" cy="12" r="6.2" stroke="#b97510" strokeWidth="1.4" fill="#ffd86b" />
      <path d="M12 7.6l1.3 2.7 2.9.4-2.1 2.1.5 2.9L12 14.3l-2.6 1.4.5-2.9-2.1-2.1 2.9-.4L12 7.6z" fill="#b97510" />
    </svg>
  );
}

export function SnowflakeIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path
        d="M12 2.5v19M3.8 7.2l16.4 9.6M20.2 7.2L3.8 16.8"
        stroke="#16222c"
        strokeWidth="3.8"
        strokeLinecap="round"
      />
      <path
        d="M12 2.5v19M3.8 7.2l16.4 9.6M20.2 7.2L3.8 16.8"
        stroke="#b8e2ff"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="12" cy="12" r="2.6" fill="#fdf8ef" stroke="#16222c" strokeWidth="1.2" />
    </svg>
  );
}

export function GarageIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path d="M3 10.5L12 4l9 6.5V20a1 1 0 01-1 1H4a1 1 0 01-1-1v-9.5z" fill="#223442" stroke="#16222c" strokeWidth="1.4" />
      <path d="M6.5 13h11v8h-11v-8z" fill="#f5b32a" />
      <path d="M8 15.5h8M8 18h8" stroke="#16222c" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M2.5 11L12 4l9.5 7" stroke="#c94132" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function UpgradeIcon({ id, className = 'w-6 h-6' }: { id: UpgradeId; className?: string }) {
  switch (id) {
    case 'blade':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path d="M3 15c0-3.5 2-6.5 5-8l2 1.8c-1.8 1.3-2.8 3.2-2.8 5.2L9 17H3v-2z" fill="#f5b32a" stroke="#16222c" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M9 11h12v4H9z" fill="#2b3d4a" stroke="#16222c" strokeWidth="1.5" />
          <path d="M10.5 13h9" stroke="#f5b32a" strokeWidth="1.6" strokeLinecap="round" />
          <rect x="2.5" y="16.5" width="7" height="2.2" rx="1" fill="#16222c" />
        </svg>
      );
    case 'engine':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <rect x="4" y="8" width="13" height="10" rx="2" fill="#c94132" stroke="#16222c" strokeWidth="1.6" />
          <path d="M7 8V5h7v3" stroke="#16222c" strokeWidth="1.6" strokeLinejoin="round" fill="#d9e3eb" />
          <path d="M17 11l3.5-1.5v7L17 15v-4z" fill="#f5b32a" stroke="#16222c" strokeWidth="1.5" strokeLinejoin="round" />
          <circle cx="10.5" cy="13" r="2.2" fill="#fdf8ef" stroke="#16222c" strokeWidth="1.3" />
        </svg>
      );
    case 'chains':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="8.2" fill="#2a353f" stroke="#16222c" strokeWidth="1.6" />
          <circle cx="12" cy="12" r="4.2" fill="#d8e3eb" stroke="#16222c" strokeWidth="1.4" />
          <path d="M12 3.8v3M12 17.2v3M3.8 12h3M17.2 12h3M6.2 6.2l2.1 2.1M15.7 15.7l2.1 2.1M17.8 6.2l-2.1 2.1M8.3 15.7l-2.1 2.1" stroke="#ffd166" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'salt':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path d="M5 5h14l-2.5 8h-9L5 5z" fill="#f5b32a" stroke="#16222c" strokeWidth="1.6" strokeLinejoin="round" />
          <rect x="4" y="4" width="16" height="2.4" rx="1" fill="#2b3d4a" stroke="#16222c" strokeWidth="1.2" />
          <path d="M12 13v3" stroke="#16222c" strokeWidth="2" />
          <circle cx="8" cy="19" r="1.4" fill="#8ecae6" stroke="#16222c" strokeWidth="0.9" />
          <circle cx="12" cy="20" r="1.4" fill="#fdf8ef" stroke="#16222c" strokeWidth="0.9" />
          <circle cx="16" cy="19" r="1.4" fill="#8ecae6" stroke="#16222c" strokeWidth="0.9" />
        </svg>
      );
    case 'beacon':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path d="M12 2.5v2.4M4.8 6.2l1.7 1.7M19.2 6.2l-1.7 1.7M3 13h2.4M18.6 13H21" stroke="#f5b32a" strokeWidth="2" strokeLinecap="round" />
          <path d="M7.5 16v-3a4.5 4.5 0 019 0v3h-9z" fill="#ffb703" stroke="#16222c" strokeWidth="1.6" />
          <rect x="5.5" y="16" width="13" height="3.5" rx="1.2" fill="#2b3d4a" stroke="#16222c" strokeWidth="1.5" />
        </svg>
      );
  }
}

export function TitleLockup() {
  return (
    <div className="flex flex-col items-start gap-2 select-none">
      <div className="flex items-center gap-3.5">
        <svg viewBox="0 0 64 64" className="w-14 h-14 sm:w-16 sm:h-16 shrink-0 drop-shadow-[0_6px_12px_rgba(16,28,40,0.45)]" aria-hidden="true">
          {/* Alpine wood-and-brass crest emblem */}
          <path d="M32 3l24 9v18c0 16.5-10.2 26.8-24 31C18.2 56.8 8 46.5 8 30V12L32 3z" fill="#1e3140" stroke="#fdf8ef" strokeWidth="3" />
          <path d="M14 38l11-16 8 10 7-9 10 15H14z" fill="#dcebf7" />
          <path d="M25 22l-4.5 6.5 4.5-1 3.5 1.8L25 22z" fill="#fdf8ef" />
          <path d="M40 23l-3.8 5 3.8-.7 3.2 1.5L40 23z" fill="#fdf8ef" />
          {/* Little cherry-red plow blade emblem across lower crest */}
          <rect x="18" y="39" width="21" height="8.5" rx="2.5" fill="#c94132" stroke="#fdf8ef" strokeWidth="1.6" />
          <path d="M39 37c4 0 7 3.2 7 7s-1.8 5.2-4 5.5l-3-2v-10.5z" fill="#f5b32a" stroke="#16222c" strokeWidth="1.4" />
          <circle cx="24" cy="49" r="3.2" fill="#16222c" stroke="#fdf8ef" strokeWidth="1.2" />
          <circle cx="34" cy="49" r="3.2" fill="#16222c" stroke="#fdf8ef" strokeWidth="1.2" />
          <circle cx="32" cy="14" r="3.2" fill="#ffd166" />
        </svg>
        <div className="flex flex-col">
          <h1
            className="font-display text-4xl sm:text-6xl font-bold tracking-tight text-[#fdf8ef] leading-[0.98]"
            style={{
              WebkitTextStroke: '3px #16222c',
              paintOrder: 'stroke fill',
              textShadow: '0 4px 0 #16222c, 0 10px 24px rgba(14, 24, 34, 0.52)',
            }}
          >
            Timberline Plow
          </h1>
          <span
            className="text-sm sm:text-base font-bold text-[#ffd166] tracking-wide mt-1.5"
            style={{
              WebkitTextStroke: '2px #16222c',
              paintOrder: 'stroke fill',
              textShadow: '0 2px 6px rgba(14, 24, 34, 0.85)',
            }}
          >
            Alpine Snow-Clearing &amp; Drift
          </span>
        </div>
      </div>
    </div>
  );
}
