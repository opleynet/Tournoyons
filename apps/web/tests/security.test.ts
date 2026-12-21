import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { buildCspDirectives } from '../csp.config.js';
import { securityHeaders, themeFromCookie, injectTheme } from '../src/lib/server/security';

const env = { apiUrl: 'https://api.exemple.workers.dev', supabaseUrl: 'https://abc.supabase.co' };

describe('sécurité (T205, T260, T261)', () => {
  it('T261 : CSP restreinte aux origines nécessaires', () => {
    const d = buildCspDirectives(env);
    expect(d['default-src']).toEqual(["'self'"]);
    expect(d['script-src']).toContain("'self'");
    expect(d['script-src']).not.toContain("'unsafe-inline'");
    expect(d['script-src']).not.toContain("'unsafe-eval'");
    expect(d['connect-src']).toEqual(expect.arrayContaining(["'self'", 'https://api.exemple.workers.dev', 'https://abc.supabase.co']));
    expect(d['frame-ancestors']).toEqual(["'none'"]);
    expect(d['object-src']).toEqual(["'none'"]);
    expect(d['base-uri']).toEqual(["'self'"]);
    expect(d['form-action']).toEqual(["'self'"]);
  });
  it('T261 : sans configuration, connect-src reste fermé (pas de joker)', () => {
    const d = buildCspDirectives({ apiUrl: '', supabaseUrl: '' });
    expect(d['connect-src']).toEqual(["'self'"]);
  });
  it('T261 : en-têtes de sécurité', () => {
    const h = securityHeaders();
    expect(h['X-Content-Type-Options']).toBe('nosniff');
    expect(h['Referrer-Policy']).toBe('strict-origin-when-cross-origin');
    expect(h['Permissions-Policy']).toContain('camera=()');
  });
  it('T205 : le thème du cookie est posé dans le HTML serveur', () => {
    const html = '<html lang="fr" data-theme="%theme%">';
    expect(injectTheme(html, themeFromCookie('chaleureux'))).toBe('<html lang="fr" data-theme="chaleureux">');
  });
  it('T205/T204 : cookie absent ou piégé → thème par défaut', () => {
    expect(themeFromCookie(undefined)).toBe('club');
    expect(themeFromCookie('"><script>')).toBe('club');
  });
  it('T260 : aucune trace de service_role dans le code du site', () => {
    const walk = (dir: string): string[] =>
      readdirSync(dir).flatMap((f) => {
        const p = join(dir, f);
        return statSync(p).isDirectory() ? walk(p) : [p];
      });
    const files = [...walk('src'), 'svelte.config.js', 'csp.config.js', '.env.example'];
    const hits = files.filter((f) => /service_role/i.test(readFileSync(f, 'utf8')));
    expect(hits).toEqual([]);
  });
});

describe('T2160 aperçus de photos locaux', () => {
  it('autorise blob: pour les images, sans l’ouvrir aux scripts', () => {
    const d = buildCspDirectives(env);
    expect(d['img-src']).toContain('blob:');
    expect(d['script-src'] ?? []).not.toContain('blob:');
  });
});
