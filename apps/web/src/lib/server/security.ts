import { DEFAULT_THEME, isTheme } from '../services/theme';
import type { Theme } from '../types';

export function securityHeaders(): Record<string, string> {
  return {
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  };
}

export function themeFromCookie(value: string | undefined): Theme {
  return isTheme(value) ? value : DEFAULT_THEME;
}

export const injectTheme = (html: string, theme: Theme): string => html.replace('%theme%', theme);
