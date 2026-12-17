import { THEMES, type Theme } from '../types';

export const DEFAULT_THEME: Theme = 'club';
export const THEME_STORAGE_KEY = 'theme';

export const isTheme = (v: unknown): v is Theme => typeof v === 'string' && (THEMES as readonly string[]).includes(v);

/** Ordre : profil connecté → choix mémorisé → thème par défaut du site. */
export function resolveTheme(p: { profileTheme: Theme | null | undefined; stored: string | null }): Theme {
  if (isTheme(p.profileTheme)) return p.profileTheme;
  if (isTheme(p.stored)) return p.stored;
  return DEFAULT_THEME;
}

export interface ThemeManagerDeps {
  initial: Theme;
  isLoggedIn: () => boolean;
  saveRemote: (theme: Theme) => Promise<unknown>;
  storage: { get(key: string): string | null; set(key: string, value: string): void };
  apply: (theme: Theme) => void;
}

export function createThemeManager(d: ThemeManagerDeps) {
  let current = d.initial;
  return {
    current: () => current,
    async choose(theme: Theme) {
      if (!isTheme(theme)) throw new Error('Thème inconnu');
      const previous = current;
      current = theme;
      d.apply(theme);
      if (d.isLoggedIn()) {
        try {
          await d.saveRemote(theme);
        } catch (e) {
          current = previous;
          d.apply(previous);
          throw e;
        }
      } else {
        d.storage.set(THEME_STORAGE_KEY, theme);
      }
    },
  };
}
