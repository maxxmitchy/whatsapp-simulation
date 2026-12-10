import React from 'react';
import { BatteryFull, Signal, Wifi } from 'lucide-react';

/**
 * Authentic flagship mobile status bar for Chrome Studio mobile frames.
 */
export function ChromeMobileStatusBar({ dark = false, time = '9:41' }: { dark?: boolean; time?: string }) {
  return (
    <div className={dark ? 'chrome-mobile-status-bar dark' : 'chrome-mobile-status-bar'} aria-hidden="true">
      <span className="chrome-status-time">{time}</span>
      <span className="chrome-status-cutout" />
      <span className="chrome-status-right">
        <Signal size={12} strokeWidth={2.4} />
        <Wifi size={12} strokeWidth={2.3} />
        <BatteryFull size={15} strokeWidth={2.1} />
      </span>
    </div>
  );
}

/**
 * Offline-safe brand vector icons for Chrome New Tab shortcuts (YouTube, Maps, Gmail, News)
 * with a clean centered monogram fallback for custom shortcuts.
 */
export function BrandShortcutIcon({ label, url }: { label: string; url?: string }) {
  const key = `${label} ${url ?? ''}`.toLowerCase();

  if (key.includes('youtube')) {
    return (
      <svg className="chrome-shortcut-brand-svg" viewBox="0 0 28 28" width="24" height="24" aria-hidden="true">
        <rect x="2" y="6" width="24" height="16" rx="4.5" fill="#FF0000" />
        <polygon points="11.5,10.2 11.5,17.8 18.2,14" fill="#FFFFFF" />
      </svg>
    );
  }

  if (key.includes('maps')) {
    return (
      <svg className="chrome-shortcut-brand-svg" viewBox="0 0 28 28" width="24" height="24" aria-hidden="true">
        <path
          d="M14 3.5c-4.4 0-8 3.45-8 7.85 0 5.5 6.85 11.75 7.45 12.28a.84.84 0 0 0 1.1 0C15.15 23.1 22 16.85 22 11.35 22 6.95 18.4 3.5 14 3.5Z"
          fill="#34A853"
        />
        <path d="M14 3.5c-4.4 0-8 3.45-8 7.85 0 2.02.78 4.1 1.95 6.02L14 11.35V3.5Z" fill="#EA4335" />
        <path d="M14 3.5v7.85l6.05 6.02c1.17-1.92 1.95-4 1.95-6.02 0-4.4-3.6-7.85-8-7.85Z" fill="#4285F4" />
        <circle cx="14" cy="11.35" r="3.2" fill="#FFFFFF" />
      </svg>
    );
  }

  if (key.includes('gmail') || key.includes('mail.google')) {
    return (
      <svg className="chrome-shortcut-brand-svg" viewBox="0 0 28 28" width="24" height="24" aria-hidden="true">
        <rect x="3" y="6.5" width="22" height="15" rx="2.8" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1" />
        <path d="M4.5 8.5v11.5h3.4V12.8L14 17.2l6.1-4.4V20h3.4V8.5L14 15.2 4.5 8.5Z" fill="#EA4335" />
        <path d="M4.5 8.5V20h3.4v-7.2L4.5 8.5Z" fill="#4285F4" />
        <path d="M23.5 8.5V20h-3.4v-7.2l3.4-4.3Z" fill="#34A853" />
        <path d="M23.5 8.5 20.1 12.8 20.1 8.5h3.4Z" fill="#FBBC05" />
      </svg>
    );
  }

  if (key.includes('news')) {
    return (
      <svg className="chrome-shortcut-brand-svg" viewBox="0 0 28 28" width="24" height="24" aria-hidden="true">
        <rect x="3" y="5" width="22" height="18" rx="3.2" fill="#4285F4" />
        <rect x="6" y="8" width="7" height="5.5" rx="1.2" fill="#FFFFFF" />
        <rect x="15" y="8.4" width="7" height="1.8" rx="0.9" fill="#DBEAFE" />
        <rect x="15" y="11.6" width="5.2" height="1.8" rx="0.9" fill="#DBEAFE" />
        <rect x="6" y="15.8" width="16" height="1.8" rx="0.9" fill="#BFDBFE" />
        <rect x="6" y="19" width="11.5" height="1.8" rx="0.9" fill="#93C5FD" />
      </svg>
    );
  }

  const initial = (label.trim().charAt(0) || 'G').toUpperCase();
  const palette = ['#1a73e8', '#188038', '#d93025', '#9334e6', '#e37400', '#007b83'];
  const color = palette[initial.charCodeAt(0) % palette.length];
  return (
    <svg className="chrome-shortcut-brand-svg chrome-shortcut-letter-icon" viewBox="0 0 28 28" width="24" height="24" aria-hidden="true">
      <circle cx="14" cy="14" r="11.5" fill={color} />
      <text
        x="14"
        y="14"
        textAnchor="middle"
        dominantBaseline="central"
        fill="#FFFFFF"
        fontSize="12.5"
        fontWeight="700"
        fontFamily="Inter, system-ui, sans-serif"
      >
        {initial}
      </text>
    </svg>
  );
}

interface PaletteSpec {
  bg1: string;
  bg2: string;
  accent: string;
  accentSoft: string;
  variant: 'chart' | 'skyline' | 'map' | 'wellness' | 'editorial';
}

function resolveVisualTheme(seedText: string, explicitTheme?: string): PaletteSpec {
  const probe = `${explicitTheme ?? ''} ${seedText}`.toLowerCase();
  if (probe.includes('seoul') || probe.includes('skyline') || probe.includes('busan') || probe.includes('city')) {
    return { bg1: '#0f172a', bg2: '#1e3a5f', accent: '#38bdf8', accentSoft: '#93c5fd', variant: 'skyline' };
  }
  if (probe.includes('map') || probe.includes('geo') || probe.includes('region') || probe.includes('korea')) {
    return { bg1: '#102a43', bg2: '#243b53', accent: '#22c55e', accentSoft: '#86efac', variant: probe.includes('chart') ? 'chart' : 'map' };
  }
  if (probe.includes('chart') || probe.includes('population') || probe.includes('trend') || probe.includes('data') || probe.includes('stat')) {
    return { bg1: '#1e293b', bg2: '#0f4c5c', accent: '#34d399', accentSoft: '#a7f3d0', variant: 'chart' };
  }
  if (probe.includes('magnesium') || probe.includes('wellness') || probe.includes('sleep') || probe.includes('health') || probe.includes('nutrition')) {
    return { bg1: '#1b4332', bg2: '#2d6a4f', accent: '#b7e4c7', accentSoft: '#d8f3dc', variant: 'wellness' };
  }
  const hash = Array.from(probe).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const presets: PaletteSpec[] = [
    { bg1: '#1e293b', bg2: '#334155', accent: '#60a5fa', accentSoft: '#bfdbfe', variant: 'editorial' },
    { bg1: '#1f2937', bg2: '#374151', accent: '#fbbf24', accentSoft: '#fde68a', variant: 'skyline' },
    { bg1: '#0f3d3e', bg2: '#1d5b5c', accent: '#5eead4', accentSoft: '#ccfbf1', variant: 'chart' },
    { bg1: '#2e1f47', bg2: '#4c2c72', accent: '#c084fc', accentSoft: '#e9d5ff', variant: 'wellness' },
  ];
  return presets[hash % presets.length];
}

/**
 * Rich, offline-safe vector editorial artwork for Discover cards, SERP Images,
 * Short Videos, and Shopping thumbnails whenever no custom photo is uploaded.
 * Eliminates all developer placeholder boxes ("DISCOVER", "Image preview not supplied").
 */
export function EditorialArtworkThumb({
  title,
  subtitle,
  theme,
  badge,
  aspect = 'landscape',
}: {
  title?: string;
  subtitle?: string;
  theme?: string;
  badge?: string;
  aspect?: 'landscape' | 'portrait' | 'square';
}) {
  const palette = resolveVisualTheme(`${title ?? ''} ${subtitle ?? ''}`, theme);
  const gradId = `art-${Math.abs(Array.from(`${title ?? ''}${theme ?? ''}${aspect}`).reduce((h, c) => ((h << 5) - h + c.charCodeAt(0)) | 0, 7))}`;
  const viewBox = aspect === 'portrait' ? '0 0 180 260' : aspect === 'square' ? '0 0 200 200' : '0 0 320 180';
  const w = aspect === 'portrait' ? 180 : aspect === 'square' ? 200 : 320;
  const h = aspect === 'portrait' ? 260 : aspect === 'square' ? 200 : 180;

  return (
    <div className="chrome-visual-thumb" aria-hidden="true">
      <svg
        className="chrome-visual-thumb-art"
        viewBox={viewBox}
        preserveAspectRatio="xMidYMid slice"
        width="100%"
        height="100%"
      >
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={palette.bg1} />
            <stop offset="100%" stopColor={palette.bg2} />
          </linearGradient>
        </defs>
        <rect width={w} height={h} fill={`url(#${gradId})`} />
        <circle cx={w * 0.82} cy={h * 0.22} r={Math.min(w, h) * 0.34} fill={palette.accent} fillOpacity="0.16" />
        <circle cx={w * 0.16} cy={h * 0.85} r={Math.min(w, h) * 0.28} fill={palette.accentSoft} fillOpacity="0.12" />

        {palette.variant === 'chart' && (
          <>
            <line x1={w * 0.12} y1={h * 0.78} x2={w * 0.88} y2={h * 0.78} stroke="#ffffff" strokeOpacity="0.22" strokeWidth="1.5" />
            <line x1={w * 0.12} y1={h * 0.56} x2={w * 0.88} y2={h * 0.56} stroke="#ffffff" strokeOpacity="0.12" strokeWidth="1" strokeDasharray="3 4" />
            <rect x={w * 0.16} y={h * 0.56} width={w * 0.09} height={h * 0.22} rx="3" fill={palette.accentSoft} fillOpacity="0.45" />
            <rect x={w * 0.31} y={h * 0.44} width={w * 0.09} height={h * 0.34} rx="3" fill={palette.accentSoft} fillOpacity="0.65" />
            <rect x={w * 0.46} y={h * 0.34} width={w * 0.09} height={h * 0.44} rx="3" fill={palette.accent} fillOpacity="0.85" />
            <rect x={w * 0.61} y={h * 0.28} width={w * 0.09} height={h * 0.5} rx="3" fill={palette.accent} />
            <rect x={w * 0.76} y={h * 0.36} width={w * 0.09} height={h * 0.42} rx="3" fill={palette.accentSoft} fillOpacity="0.78" />
            <polyline
              points={`${w * 0.2},${h * 0.52} ${w * 0.35},${h * 0.4} ${w * 0.5},${h * 0.31} ${w * 0.65},${h * 0.24} ${w * 0.8},${h * 0.32}`}
              fill="none"
              stroke="#ffffff"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        )}

        {palette.variant === 'skyline' && (
          <>
            <rect x={w * 0.08} y={h * 0.48} width={w * 0.12} height={h * 0.52} rx="2" fill="#ffffff" fillOpacity="0.14" />
            <rect x={w * 0.23} y={h * 0.34} width={w * 0.14} height={h * 0.66} rx="2" fill="#ffffff" fillOpacity="0.22" />
            <rect x={w * 0.41} y={h * 0.22} width={w * 0.16} height={h * 0.78} rx="2" fill={palette.accent} fillOpacity="0.55" />
            <rect x={w * 0.61} y={h * 0.38} width={w * 0.13} height={h * 0.62} rx="2" fill="#ffffff" fillOpacity="0.2" />
            <rect x={w * 0.77} y={h * 0.5} width={w * 0.15} height={h * 0.5} rx="2" fill="#ffffff" fillOpacity="0.14" />
            <path d={`M0,${h * 0.84} Q${w * 0.5},${h * 0.74} ${w},${h * 0.86} L${w},${h} L0,${h} Z`} fill={palette.bg1} fillOpacity="0.6" />
          </>
        )}

        {palette.variant === 'map' && (
          <>
            <path
              d={`M${w * 0.18},${h * 0.3} Q${w * 0.45},${h * 0.16} ${w * 0.72},${h * 0.36} T${w * 0.84},${h * 0.78}`}
              fill="none"
              stroke={palette.accentSoft}
              strokeOpacity="0.35"
              strokeWidth="2"
              strokeDasharray="5 5"
            />
            <ellipse cx={w * 0.5} cy={h * 0.5} rx={w * 0.22} ry={h * 0.28} fill={palette.accent} fillOpacity="0.24" stroke={palette.accentSoft} strokeOpacity="0.45" strokeWidth="1.5" />
            <circle cx={w * 0.44} cy={h * 0.42} r="6" fill={palette.accent} />
            <circle cx={w * 0.44} cy={h * 0.42} r="13" fill={palette.accent} fillOpacity="0.22" />
            <circle cx={w * 0.6} cy={h * 0.62} r="4.5" fill="#ffffff" fillOpacity="0.85" />
          </>
        )}

        {palette.variant === 'wellness' && (
          <>
            <ellipse cx={w * 0.48} cy={h * 0.52} rx={w * 0.24} ry={h * 0.24} fill={palette.accent} fillOpacity="0.18" />
            <rect x={w * 0.3} y={h * 0.4} width={w * 0.4} height={h * 0.22} rx={h * 0.11} fill="#ffffff" fillOpacity="0.88" />
            <rect x={w * 0.5} y={h * 0.4} width={w * 0.2} height={h * 0.22} rx={h * 0.11} fill={palette.accent} />
            <circle cx={w * 0.24} cy={h * 0.28} r="4" fill={palette.accentSoft} fillOpacity="0.65" />
            <circle cx={w * 0.76} cy={h * 0.72} r="5" fill={palette.accentSoft} fillOpacity="0.5" />
          </>
        )}

        {palette.variant === 'editorial' && (
          <>
            <rect x={w * 0.12} y={h * 0.22} width={w * 0.76} height={h * 0.56} rx="10" fill="#ffffff" fillOpacity="0.1" stroke="#ffffff" strokeOpacity="0.2" strokeWidth="1.2" />
            <circle cx={w * 0.28} cy={h * 0.44} r={Math.min(w, h) * 0.1} fill={palette.accent} fillOpacity="0.85" />
            <rect x={w * 0.44} y={h * 0.36} width={w * 0.34} height={h * 0.07} rx="3.5" fill="#ffffff" fillOpacity="0.8" />
            <rect x={w * 0.44} y={h * 0.48} width={w * 0.26} height={h * 0.055} rx="2.8" fill={palette.accentSoft} fillOpacity="0.65" />
            <rect x={w * 0.18} y={h * 0.63} width={w * 0.64} height={h * 0.05} rx="2.5" fill="#ffffff" fillOpacity="0.35" />
          </>
        )}
      </svg>
      {badge && <span className="chrome-visual-thumb-badge">{badge}</span>}
    </div>
  );
}
