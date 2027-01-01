import type { ReactNode } from 'react';

export type AppIconId =
  | 'omniforge'
  | 'home'
  | 'downloader'
  | 'scanner'
  | 'ocr'
  | 'image-lab'
  | 'pdf-suite'
  | 'micro-apps'
  | 'quick-tools'
  | 'creative-studio'
  | 'viewer-3d'
  | 'omni-tools'
  | 'notes'
  | 'localsend'
  | 'system-tools'
  | 'disk-analyzer'
  | 'archive-zip'
  | 'vault'
  | 'launcher-hub'
  | 'settings'
  // Tier 4 portable apps
  | 'blender'
  | 'freecad'
  | 'librecad'
  | 'libreoffice'
  | 'onlyoffice'
  | 'krita'
  | 'obs-studio'
  | 'storytold-photocraft'
  | 'storytold-pdfcraft'
  | 'storytold-cadcraft'
  // Tier 3 sidecars
  | 'yt-dlp'
  | 'ffmpeg-lgpl'
  | 'pandoc'
  | 'ocrs-models';

export function OmniForgeLogo({ size = 30 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
      aria-label="OmniForge Logo"
    >
      <rect width="36" height="36" rx="9" fill="#18181b" />
      <rect x="0.75" y="0.75" width="34.5" height="34.5" rx="8.25" stroke="#3f3f46" strokeWidth="1.2" />
      {/* Precision geometric hexagonal forge mark */}
      <path
        d="M18 6.5L28 12.25V23.75L18 29.5L8 23.75V12.25L18 6.5Z"
        stroke="#e4e4e7"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M18 11.5L23.6 14.75V21.25L18 24.5L12.4 21.25V14.75L18 11.5Z"
        fill="#2563eb"
      />
      <path
        d="M18 11.5V18M18 18L23.6 14.75M18 18L12.4 14.75"
        stroke="#bfdbfe"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

interface IconSpec {
  bg: string;
  border: string;
  glyph: ReactNode;
}

const ICONS: Record<string, IconSpec> = {
  // ===== Core Built-in Modules =====
  home: {
    bg: 'linear-gradient(160deg, #1f2937, #111827)',
    border: 'rgba(148,163,184,0.28)',
    glyph: (
      <>
        <path d="M5 11.5L12 5.5L19 11.5V19H14.5V14H9.5V19H5V11.5Z" stroke="#f4f4f5" strokeWidth="1.8" strokeLinejoin="round" />
      </>
    ),
  },
  downloader: {
    bg: 'linear-gradient(160deg, #0c4a6e, #0f172a)',
    border: 'rgba(56,189,248,0.34)',
    glyph: (
      <>
        <path d="M12 4.5V14.5" stroke="#38bdf8" strokeWidth="2.1" strokeLinecap="round" />
        <path d="M7.5 10.5L12 15L16.5 10.5" stroke="#e0f2fe" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M5.5 18.5H18.5" stroke="#38bdf8" strokeWidth="2" strokeLinecap="round" />
      </>
    ),
  },
  scanner: {
    bg: 'linear-gradient(160deg, #065f46, #0b1f1a)',
    border: 'rgba(52,211,153,0.35)',
    glyph: (
      <>
        <path d="M4.5 8V6A1.5 1.5 0 016 4.5H8M16 4.5H18A1.5 1.5 0 0119.5 6V8M19.5 16V18A1.5 1.5 0 0118 19.5H16M8 19.5H6A1.5 1.5 0 014.5 18V16" stroke="#a7f3d0" strokeWidth="1.8" strokeLinecap="round" />
        <rect x="7.5" y="7" width="9" height="10" rx="1.2" fill="rgba(16,185,129,0.22)" stroke="#34d399" strokeWidth="1.4" />
        <path d="M5.5 12H18.5" stroke="#f0fdf4" strokeWidth="1.8" strokeLinecap="round" />
      </>
    ),
  },
  ocr: {
    bg: 'linear-gradient(160deg, #115e59, #091d1d)',
    border: 'rgba(45,212,191,0.35)',
    glyph: (
      <>
        <path d="M4.5 8V5.5H7.5M16.5 5.5H19.5V8M19.5 16V18.5H16.5M7.5 18.5H4.5V16" stroke="#5eead4" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M8.5 15.5L12 7.5L15.5 15.5" stroke="#f0fdfa" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M9.8 13H14.2" stroke="#2dd4bf" strokeWidth="1.7" strokeLinecap="round" />
      </>
    ),
  },
  'image-lab': {
    bg: 'linear-gradient(160deg, #4c1d95, #181326)',
    border: 'rgba(167,139,250,0.35)',
    glyph: (
      <>
        <rect x="4" y="5" width="16" height="14" rx="2.5" stroke="#ddd6fe" strokeWidth="1.6" />
        <circle cx="9" cy="9.5" r="1.6" fill="#c4b5fd" />
        <path d="M5 17L9.5 12.2L13 15.4L15.5 12.6L19 16.8" stroke="#a78bfa" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </>
    ),
  },
  'pdf-suite': {
    bg: 'linear-gradient(160deg, #7f1d1d, #1f1113)',
    border: 'rgba(248,113,113,0.35)',
    glyph: (
      <>
        <path d="M6.5 4.2H13.5L17.5 8.2V19.2A1.3 1.3 0 0116.2 20.5H6.5A1.3 1.3 0 015.2 19.2V5.5A1.3 1.3 0 016.5 4.2Z" stroke="#fecaca" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M13 4.2V8.5H17.5" stroke="#f87171" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M8.5 13H14.5M8.5 16H12.5" stroke="#fca5a5" strokeWidth="1.7" strokeLinecap="round" />
      </>
    ),
  },
  'micro-apps': {
    bg: 'linear-gradient(160deg, #1e3a8a, #111827)',
    border: 'rgba(96,165,250,0.35)',
    glyph: (
      <>
        <rect x="4.5" y="4.5" width="6.5" height="6.5" rx="1.6" fill="#60a5fa" />
        <rect x="13" y="4.5" width="6.5" height="6.5" rx="1.6" stroke="#bfdbfe" strokeWidth="1.6" />
        <rect x="4.5" y="13" width="6.5" height="6.5" rx="1.6" stroke="#bfdbfe" strokeWidth="1.6" />
        <rect x="13" y="13" width="6.5" height="6.5" rx="1.6" fill="rgba(96,165,250,0.45)" stroke="#93c5fd" strokeWidth="1.3" />
      </>
    ),
  },
  'quick-tools': {
    bg: 'linear-gradient(160deg, #334155, #0f172a)',
    border: 'rgba(148,163,184,0.35)',
    glyph: (
      <>
        <path d="M8.5 7L4.5 12L8.5 17" stroke="#93c5fd" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M15.5 7L19.5 12L15.5 17" stroke="#93c5fd" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M13.2 5.5L10.8 18.5" stroke="#f4f4f5" strokeWidth="1.7" strokeLinecap="round" />
      </>
    ),
  },
  'creative-studio': {
    bg: 'linear-gradient(160deg, #701a75, #1e1326)',
    border: 'rgba(232,121,249,0.34)',
    glyph: (
      <>
        <path d="M5 17.5L14.8 7.7L17.3 10.2L7.5 20H5V17.5Z" stroke="#f5d0fe" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M13.2 9.3L15.7 11.8" stroke="#e879f9" strokeWidth="1.6" />
        <circle cx="17.5" cy="6.2" r="1.7" fill="#f0abfc" />
        <path d="M11 18.5H19" stroke="#e879f9" strokeWidth="1.6" strokeLinecap="round" />
      </>
    ),
  },
  'viewer-3d': {
    bg: 'linear-gradient(160deg, #164e63, #0b1620)',
    border: 'rgba(34,211,238,0.35)',
    glyph: (
      <>
        <path d="M12 4L19.5 8.2V15.8L12 20L4.5 15.8V8.2L12 4Z" stroke="#a5f3fc" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M4.5 8.2L12 12.4L19.5 8.2M12 12.4V20" stroke="#22d3ee" strokeWidth="1.6" strokeLinejoin="round" />
      </>
    ),
  },
  'omni-tools': {
    bg: 'linear-gradient(160deg, #1e40af, #111827)',
    border: 'rgba(129,140,248,0.35)',
    glyph: (
      <>
        <circle cx="12" cy="12" r="6.8" stroke="#c7d2fe" strokeWidth="1.7" />
        <path d="M12 5.2V18.8M5.2 12H18.8" stroke="#818cf8" strokeWidth="1.4" />
        <circle cx="12" cy="12" r="2.2" fill="#e0e7ff" />
      </>
    ),
  },
  notes: {
    bg: 'linear-gradient(160deg, #78350f, #1c150c)',
    border: 'rgba(251,191,36,0.34)',
    glyph: (
      <>
        <rect x="5" y="4.5" width="14" height="15" rx="2.2" stroke="#fde68a" strokeWidth="1.6" />
        <path d="M8.5 9H15.5M8.5 12.5H15.5M8.5 16H12.5" stroke="#fbbf24" strokeWidth="1.6" strokeLinecap="round" />
      </>
    ),
  },
  localsend: {
    bg: 'linear-gradient(160deg, #065f46, #0a1b19)',
    border: 'rgba(45,212,191,0.36)',
    glyph: (
      <>
        <circle cx="12" cy="12" r="2.1" fill="#5eead4" />
        <path d="M8.1 15.9A5.5 5.5 0 018.1 8.1M15.9 8.1A5.5 5.5 0 0115.9 15.9" stroke="#2dd4bf" strokeWidth="1.7" strokeLinecap="round" />
        <path d="M5.4 18.6A9.3 9.3 0 015.4 5.4M18.6 5.4A9.3 9.3 0 0118.6 18.6" stroke="#ccfbf1" strokeWidth="1.6" strokeLinecap="round" />
      </>
    ),
  },
  'system-tools': {
    bg: 'linear-gradient(160deg, #27272a, #111114)',
    border: 'rgba(161,161,170,0.34)',
    glyph: (
      <>
        <path d="M5 7H14M17.5 7H19M5 12H8M11.5 12H19M5 17H12M15.5 17H19" stroke="#e4e4e7" strokeWidth="1.7" strokeLinecap="round" />
        <circle cx="15.8" cy="7" r="1.7" fill="#3b82f6" />
        <circle cx="9.8" cy="12" r="1.7" fill="#10b981" />
        <circle cx="13.8" cy="17" r="1.7" fill="#f59e0b" />
      </>
    ),
  },
  'disk-analyzer': {
    bg: 'linear-gradient(160deg, #1e3a5f, #0d1520)',
    border: 'rgba(56,189,248,0.32)',
    glyph: (
      <>
        <circle cx="12" cy="12" r="7.2" stroke="#94a3b8" strokeWidth="1.7" />
        <path d="M12 12V4.8A7.2 7.2 0 0119.2 12H12Z" fill="#38bdf8" />
        <path d="M12 12H19.2A7.2 7.2 0 018.4 18.2L12 12Z" fill="rgba(16,185,129,0.75)" />
        <circle cx="12" cy="12" r="2.2" fill="#0f172a" />
      </>
    ),
  },
  'archive-zip': {
    bg: 'linear-gradient(160deg, #713f12, #1b150c)',
    border: 'rgba(250,204,21,0.34)',
    glyph: (
      <>
        <path d="M4.5 7.5A2 2 0 016.5 5.5H17.5A2 2 0 0119.5 7.5V16.5A2 2 0 0117.5 18.5H6.5A2 2 0 014.5 16.5V7.5Z" stroke="#fde047" strokeWidth="1.6" />
        <path d="M12 5.5V18.5" stroke="#eab308" strokeWidth="1.5" strokeDasharray="2 1.8" />
        <rect x="10.2" y="10.5" width="3.6" height="4.2" rx="0.8" fill="#fef08a" />
      </>
    ),
  },
  vault: {
    bg: 'linear-gradient(160deg, #064e3b, #0c1816)',
    border: 'rgba(52,211,153,0.36)',
    glyph: (
      <>
        <path d="M12 4L18.5 6.8V11.8C18.5 15.8 15.7 18.8 12 20.2C8.3 18.8 5.5 15.8 5.5 11.8V6.8L12 4Z" stroke="#a7f3d0" strokeWidth="1.6" strokeLinejoin="round" />
        <rect x="9.3" y="11" width="5.4" height="4.5" rx="1" fill="#34d399" />
        <path d="M10.4 11V9.6A1.6 1.6 0 0113.6 9.6V11" stroke="#ecfdf5" strokeWidth="1.5" strokeLinecap="round" />
      </>
    ),
  },
  'launcher-hub': {
    bg: 'linear-gradient(160deg, #7c2d12, #1c120d)',
    border: 'rgba(251,146,60,0.36)',
    glyph: (
      <>
        <path d="M14.5 4.8C17.8 4.8 19.2 6.2 19.2 9.5L13.5 15.2L8.8 10.5L14.5 4.8Z" stroke="#fed7aa" strokeWidth="1.6" strokeLinejoin="round" />
        <circle cx="14.9" cy="9.1" r="1.3" fill="#fb923c" />
        <path d="M8.8 10.5L5.2 11.5L7.6 13.9M13.5 15.2L12.5 18.8L10.1 16.4M6 18L8.3 15.7" stroke="#fb923c" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </>
    ),
  },
  settings: {
    bg: 'linear-gradient(160deg, #3f3f46, #18181b)',
    border: 'rgba(161,161,170,0.34)',
    glyph: (
      <>
        <circle cx="12" cy="12" r="3" stroke="#f4f4f5" strokeWidth="1.7" />
        <path d="M12 4.5V6.6M12 17.4V19.5M4.5 12H6.6M17.4 12H19.5M6.7 6.7L8.2 8.2M15.8 15.8L17.3 17.3M17.3 6.7L15.8 8.2M8.2 15.8L6.7 17.3" stroke="#a1a1aa" strokeWidth="1.8" strokeLinecap="round" />
      </>
    ),
  },

  // ===== Tier 4 Portable Apps (Distinct Geometric Vector Emblems) =====
  blender: {
    bg: 'linear-gradient(160deg, #7c2d12, #18120f)',
    border: 'rgba(249,115,22,0.42)',
    glyph: (
      <>
        <circle cx="12.6" cy="13.2" r="4.8" stroke="#fb923c" strokeWidth="2.1" />
        <circle cx="12.6" cy="13.2" r="2.1" fill="#38bdf8" />
        <path d="M12.6 8.4L6.2 5.2M10.2 10.6L5 12.2M8.2 15.2L5.8 18.2" stroke="#fdba74" strokeWidth="1.9" strokeLinecap="round" />
      </>
    ),
  },
  freecad: {
    bg: 'linear-gradient(160deg, #7f1d1d, #191315)',
    border: 'rgba(248,113,113,0.4)',
    glyph: (
      <>
        <path d="M5.5 5.5H13.5V8.6H8.8V11.2H12.4V14.2H8.8V18.8H5.5V5.5Z" fill="#f87171" />
        <circle cx="15.8" cy="14.2" r="2.7" stroke="#cbd5e1" strokeWidth="1.7" />
        <path d="M15.8 10V11.2M15.8 17.2V18.4M11.6 14.2H12.8M18.8 14.2H20" stroke="#e2e8f0" strokeWidth="1.5" strokeLinecap="round" />
      </>
    ),
  },
  librecad: {
    bg: 'linear-gradient(160deg, #14532d, #0f1914)',
    border: 'rgba(74,222,128,0.38)',
    glyph: (
      <>
        <rect x="5" y="5" width="14" height="14" rx="2" stroke="#86efac" strokeWidth="1.5" strokeDasharray="2.2 1.6" />
        <path d="M6.5 17.5L17.5 6.5" stroke="#4ade80" strokeWidth="1.9" strokeLinecap="round" />
        <circle cx="12" cy="12" r="3.6" stroke="#dcfce7" strokeWidth="1.5" />
      </>
    ),
  },
  libreoffice: {
    bg: 'linear-gradient(160deg, #065f46, #111816)',
    border: 'rgba(52,211,153,0.38)',
    glyph: (
      <>
        <path d="M6.5 4.5H13.2L17.5 8.8V18.5A1.3 1.3 0 0116.2 19.8H6.5A1.3 1.3 0 015.2 18.5V5.8A1.3 1.3 0 016.5 4.5Z" fill="#ecfdf5" fillOpacity="0.92" />
        <path d="M13.8 4.5H17.5V8.2L13.8 4.5Z" fill="#34d399" />
        <path d="M8.5 11.5H14.5M8.5 14.5H14.5M8.5 17H12" stroke="#065f46" strokeWidth="1.5" strokeLinecap="round" />
      </>
    ),
  },
  onlyoffice: {
    bg: 'linear-gradient(160deg, #27272a, #121215)',
    border: 'rgba(161,161,170,0.35)',
    glyph: (
      <>
        <path d="M12 13.8L19 17.1L12 20.4L5 17.1L12 13.8Z" fill="#38bdf8" />
        <path d="M12 9.4L19 12.7L12 16L5 12.7L12 9.4Z" fill="#4ade80" />
        <path d="M12 4.8L19 8.1L12 11.4L5 8.1L12 4.8Z" fill="#fb7185" />
      </>
    ),
  },
  krita: {
    bg: 'linear-gradient(160deg, #581c87, #16111e)',
    border: 'rgba(216,180,254,0.38)',
    glyph: (
      <>
        <circle cx="12" cy="12" r="7.2" fill="rgba(56,189,248,0.22)" stroke="#e9d5ff" strokeWidth="1.4" />
        <path d="M6.8 6.8L14.2 14.2" stroke="#f5d0fe" strokeWidth="2.3" strokeLinecap="round" />
        <path d="M14.2 14.2C16.2 14.4 17.8 15.8 17.6 17.8C15.5 18 13.9 16.5 14.2 14.2Z" fill="#f472b6" />
        <circle cx="16.2" cy="8.2" r="1.5" fill="#facc15" />
      </>
    ),
  },
  'obs-studio': {
    bg: 'linear-gradient(160deg, #18181b, #09090b)',
    border: 'rgba(161,161,170,0.42)',
    glyph: (
      <>
        <circle cx="12" cy="12" r="7.6" stroke="#e4e4e7" strokeWidth="1.7" />
        <path d="M12 5.4A3.8 3.8 0 0114.6 11.8A3.8 3.8 0 0012 18.6A3.8 3.8 0 019.4 12.2A3.8 3.8 0 0012 5.4Z" fill="#f4f4f5" />
        <circle cx="12" cy="12" r="1.5" fill="#18181b" />
      </>
    ),
  },
  'storytold-photocraft': {
    bg: 'linear-gradient(160deg, #3730a3, #131122)',
    border: 'rgba(129,140,248,0.42)',
    glyph: (
      <>
        <rect x="4.5" y="5.5" width="12" height="10" rx="2" stroke="#a5b4fc" strokeWidth="1.5" />
        <rect x="7.5" y="8.5" width="12" height="10" rx="2" fill="#1e1b4b" stroke="#e0e7ff" strokeWidth="1.6" />
        <circle cx="13.5" cy="13.5" r="2.6" stroke="#818cf8" strokeWidth="1.5" />
      </>
    ),
  },
  'storytold-pdfcraft': {
    bg: 'linear-gradient(160deg, #991b1b, #1c1012)',
    border: 'rgba(252,165,165,0.4)',
    glyph: (
      <>
        <path d="M6.5 4.2H13.5L17.8 8.5V19.2A1.3 1.3 0 0116.5 20.5H6.5A1.3 1.3 0 015.2 19.2V5.5A1.3 1.3 0 016.5 4.2Z" stroke="#fecaca" strokeWidth="1.6" />
        <path d="M12.5 11.2L15 15.8H8.8L12.5 11.2Z" fill="#f87171" />
      </>
    ),
  },
  'storytold-cadcraft': {
    bg: 'linear-gradient(160deg, #155e75, #0c171e)',
    border: 'rgba(34,211,238,0.42)',
    glyph: (
      <>
        <path d="M5 17.5L12 5L19 17.5" stroke="#a5f3fc" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M7.8 14H16.2" stroke="#22d3ee" strokeWidth="1.7" strokeLinecap="round" />
        <circle cx="12" cy="5.5" r="1.5" fill="#22d3ee" />
      </>
    ),
  },

  // ===== Tier 3 Sidecars =====
  'yt-dlp': {
    bg: 'linear-gradient(160deg, #991b1b, #1a1012)',
    border: 'rgba(248,113,113,0.4)',
    glyph: (
      <>
        <rect x="3.8" y="6.2" width="16.4" height="11.6" rx="3.2" stroke="#fca5a5" strokeWidth="1.6" fill="rgba(239,68,68,0.22)" />
        <path d="M10.4 9.5L15 12L10.4 14.5V9.5Z" fill="#fef2f2" />
      </>
    ),
  },
  'ffmpeg-lgpl': {
    bg: 'linear-gradient(160deg, #047857, #0b1814)',
    border: 'rgba(52,211,153,0.4)',
    glyph: (
      <>
        <path d="M5.5 6.5H10.5L5.5 11.5M14.5 6.5L5.5 15.5M18.5 6.5L8.5 16.5M18.5 10.5L12.5 16.5M18.5 14.5L16.5 16.5" stroke="#6ee7b7" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </>
    ),
  },
  pandoc: {
    bg: 'linear-gradient(160deg, #92400e, #1a140d)',
    border: 'rgba(251,191,36,0.38)',
    glyph: (
      <>
        <rect x="4.5" y="6.5" width="6.2" height="11" rx="1.2" stroke="#fde68a" strokeWidth="1.5" />
        <rect x="13.3" y="6.5" width="6.2" height="11" rx="1.2" stroke="#fbbf24" strokeWidth="1.5" />
        <path d="M10.7 10.2H13.3M10.7 13.8H13.3" stroke="#fffbeb" strokeWidth="1.6" strokeLinecap="round" />
      </>
    ),
  },
  'ocrs-models': {
    bg: 'linear-gradient(160deg, #0f766e, #0a1718)',
    border: 'rgba(45,212,191,0.38)',
    glyph: (
      <>
        <rect x="5.5" y="5.5" width="13" height="13" rx="2.2" stroke="#99f6e4" strokeWidth="1.5" />
        <path d="M8.5 9.5H15.5M8.5 12H15.5M8.5 14.5H12.5" stroke="#2dd4bf" strokeWidth="1.6" strokeLinecap="round" />
      </>
    ),
  },
};

const FALLBACK_SPEC: IconSpec = {
  bg: 'linear-gradient(160deg, #27272a, #18181b)',
  border: 'rgba(161,161,170,0.3)',
  glyph: (
    <path d="M12 4.5L19 8.5V15.5L12 19.5L5 15.5V8.5L12 4.5Z" stroke="#d4d4d8" strokeWidth="1.6" strokeLinejoin="round" />
  ),
};

const SIZE_MAP = {
  sm: { box: 28, svg: 16, radius: 7 },
  md: { box: 38, svg: 22, radius: 9 },
  lg: { box: 44, svg: 25, radius: 11 },
};

export function AppIcon({
  id,
  size = 'md',
}: {
  id: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const spec = ICONS[id] ?? FALLBACK_SPEC;
  const dims = SIZE_MAP[size];
  return (
    <div
      className="flex shrink-0 items-center justify-center"
      style={{
        width: dims.box,
        height: dims.box,
        borderRadius: dims.radius,
        background: spec.bg,
        border: `1px solid ${spec.border}`,
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.14), 0 1px 2px rgba(0,0,0,0.28)',
      }}
    >
      <svg
        width={dims.svg}
        height={dims.svg}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {spec.glyph}
      </svg>
    </div>
  );
}
