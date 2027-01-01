export type ThemeMode = 'light' | 'dark';

export interface ThemeTokens {
  bg: string;
  surface: string;
  surfaceElevated: string;
  border: string;
  fg: string;
  muted: string;
  accent: string;
  accentFg: string;
  success: string;
  warning: string;
  danger: string;
}

export const DARK_TOKENS: ThemeTokens = {
  bg: '#09090b',
  surface: '#111114',
  surfaceElevated: '#18181c',
  border: '#27272a',
  fg: '#f4f4f5',
  muted: '#a1a1aa',
  accent: '#2563eb',
  accentFg: '#ffffff',
  success: '#10b981',
  warning: '#f59e0b',
  danger: '#ef4444',
};

export const LIGHT_TOKENS: ThemeTokens = {
  bg: '#f6f6f7',
  surface: '#ffffff',
  surfaceElevated: '#f1f1f4',
  border: '#e4e4e7',
  fg: '#09090b',
  muted: '#52525b',
  accent: '#2563eb',
  accentFg: '#ffffff',
  success: '#059669',
  warning: '#d97706',
  danger: '#dc2626',
};

export function getThemeTokens(theme: ThemeMode): ThemeTokens {
  return theme === 'light' ? LIGHT_TOKENS : DARK_TOKENS;
}

export function applyThemeToDocument(theme: ThemeMode, doc: Document = document): void {
  doc.documentElement.setAttribute('data-theme', theme);
}
