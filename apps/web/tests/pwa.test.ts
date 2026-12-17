import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';

describe('PWA (T268)', () => {
  const m = JSON.parse(readFileSync('static/manifest.webmanifest', 'utf8'));
  it('manifeste installable', () => {
    expect(m.name).toBe('Tournoyons');
    expect(m.display).toBe('standalone');
    expect(m.start_url).toBe('/');
    expect(m.lang).toBe('fr');
  });
  it('icônes 192 et 512 présentes', () => {
    const sizes = m.icons.map((i: { sizes: string }) => i.sizes);
    expect(sizes).toEqual(expect.arrayContaining(['192x192', '512x512']));
    for (const i of m.icons) expect(existsSync(`static${i.src}`)).toBe(true);
  });
  it('page de secours hors ligne', () => {
    expect(existsSync('static/hors-ligne.html')).toBe(true);
  });
});
