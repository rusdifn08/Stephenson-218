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
  bg: '#0b0e14',
  surface: '#121722',
  surfaceElevated: '#1a2130',
  border: '#263044',
  fg: '#e8edf5',
  muted: '#8fa0b8',
  accent: '#3b82f6',
  accentFg: '#ffffff',
  success: '#10b981',
  warning: '#f59e0b',
  danger: '#ef4444',
};

export const LIGHT_TOKENS: ThemeTokens = {
  bg: '#f4f6fa',
  surface: '#ffffff',
  surfaceElevated: '#eef2f8',
  border: '#d5dceb',
  fg: '#111827',
  muted: '#5a6b82',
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
