import { describe, it, expect, vi } from 'vitest';
import { resolveTheme, createThemeManager, DEFAULT_THEME } from '../src/lib/services/theme';

describe('resolveTheme (T200–T204)', () => {
  it('T200 : aucun choix → thème par défaut du site', () => {
    expect(resolveTheme({ profileTheme: undefined, stored: null })).toBe(DEFAULT_THEME);
    expect(DEFAULT_THEME).toBe('club');
  });
  it('T201 : visiteur avec choix mémorisé', () => {
    expect(resolveTheme({ profileTheme: undefined, stored: 'chaleureux' })).toBe('chaleureux');
  });
  it('T202 : le profil l’emporte sur le choix mémorisé', () => {
    expect(resolveTheme({ profileTheme: 'club', stored: 'chaleureux' })).toBe('club');
  });
  it('T203 : profil à null → on retombe sur le choix mémorisé', () => {
    expect(resolveTheme({ profileTheme: null, stored: 'chaleureux' })).toBe('chaleureux');
  });
  it('T204 : valeur mémorisée inconnue ignorée', () => {
    expect(resolveTheme({ profileTheme: null, stored: 'rose' })).toBe('club');
    expect(resolveTheme({ profileTheme: undefined, stored: '<script>' })).toBe('club');
  });
});

describe('createThemeManager (T206–T208)', () => {
  const make = (loggedIn: boolean, patch = vi.fn().mockResolvedValue({})) => {
    const memory = new Map<string, string>();
    const applied: string[] = [];
    const mgr = createThemeManager({
      initial: 'club',
      isLoggedIn: () => loggedIn,
      saveRemote: patch,
      storage: { get: (k) => memory.get(k) ?? null, set: (k, v) => void memory.set(k, v) },
      apply: (t) => applied.push(t),
    });
    return { mgr, patch, memory, applied };
  };

  it('T206 : visiteur → mémorisé, appliqué, aucun appel API', async () => {
    const { mgr, patch, memory, applied } = make(false);
    await mgr.choose('chaleureux');
    expect(applied.at(-1)).toBe('chaleureux');
    expect(memory.get('theme')).toBe('chaleureux');
    expect(patch).not.toHaveBeenCalled();
    expect(mgr.current()).toBe('chaleureux');
  });
  it('T207 : connecté → PATCH /me puis appliqué', async () => {
    const { mgr, patch, applied } = make(true);
    await mgr.choose('chaleureux');
    expect(patch).toHaveBeenCalledWith('chaleureux');
    expect(applied.at(-1)).toBe('chaleureux');
  });
  it('T208 : échec du PATCH → thème précédent rétabli et erreur propagée', async () => {
    const { mgr, applied } = make(true, vi.fn().mockRejectedValue(new Error('boom')));
    await expect(mgr.choose('chaleureux')).rejects.toThrow('boom');
    expect(mgr.current()).toBe('club');
    expect(applied.at(-1)).toBe('club');
  });
  it('refuse un thème inconnu', async () => {
    const { mgr } = make(false);
    // @ts-expect-error volontairement invalide
    await expect(mgr.choose('rose')).rejects.toThrow();
  });
});
