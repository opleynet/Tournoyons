import { describe, expect, it } from 'vitest';
import { handleRequest } from '../src/worker';

const okEnv = { SUPABASE_URL: 'https://abc.supabase.co', SUPABASE_ANON_KEY: 'sb_publishable_x' };
const env = { ...okEnv, ALLOWED_ORIGINS: 'https://tournoyons.exemple.dev, http://localhost:5173' };
const SITE = 'https://tournoyons.exemple.dev';

const preflight = (origin: string, e = env) =>
  handleRequest(
    new Request('https://api.dev/me', {
      method: 'OPTIONS',
      headers: { Origin: origin, 'Access-Control-Request-Method': 'PATCH', 'Access-Control-Request-Headers': 'authorization,content-type' },
    }),
    e,
  );

describe('CORS', () => {
  it('[T140] préflight d’une origine autorisée : 204, origine renvoyée, méthodes et en-têtes permis', async () => {
    const res = await preflight(SITE);
    expect(res.status).toBe(204);
    expect(res.headers.get('access-control-allow-origin')).toBe(SITE);
    expect(res.headers.get('access-control-allow-methods')).toContain('PATCH');
    expect(res.headers.get('access-control-allow-methods')).toContain('DELETE');
    expect(res.headers.get('access-control-allow-headers')?.toLowerCase()).toContain('authorization');
  });

  it('[T141] requête réelle d’une origine autorisée : origine renvoyée + Vary: Origin', async () => {
    const res = await handleRequest(new Request('https://api.dev/nope', { headers: { Origin: SITE } }), env);
    expect(res.headers.get('access-control-allow-origin')).toBe(SITE);
    expect(res.headers.get('vary')?.toLowerCase()).toContain('origin');
  });

  it('[T142] origine non autorisée : aucun en-tête CORS (préflight et requête)', async () => {
    const pre = await preflight('https://evil.example');
    expect(pre.headers.get('access-control-allow-origin')).toBeNull();
    const res = await handleRequest(new Request('https://api.dev/nope', { headers: { Origin: 'https://evil.example' } }), env);
    expect(res.headers.get('access-control-allow-origin')).toBeNull();
  });

  it('[T143] aucune liste configurée : CORS fermé', async () => {
    const res = await handleRequest(new Request('https://api.dev/nope', { headers: { Origin: SITE } }), okEnv);
    expect(res.headers.get('access-control-allow-origin')).toBeNull();
  });

  it('[T144] jamais de joker ni de cookies croisés', async () => {
    const res = await handleRequest(new Request('https://api.dev/nope', { headers: { Origin: SITE } }), env);
    expect(res.headers.get('access-control-allow-origin')).not.toBe('*');
    expect(res.headers.get('access-control-allow-credentials')).toBeNull();
  });

  it('[T145] la liste tolère les espaces et ignore les entrées vides ou invalides', async () => {
    const res = await handleRequest(new Request('https://api.dev/nope', { headers: { Origin: 'http://localhost:5173' } }), { ...env, ALLOWED_ORIGINS: ' ,*, http://localhost:5173 ,' });
    expect(res.headers.get('access-control-allow-origin')).toBe('http://localhost:5173');
    const star = await handleRequest(new Request('https://api.dev/nope', { headers: { Origin: 'https://x.dev' } }), { ...env, ALLOWED_ORIGINS: '*' });
    expect(star.headers.get('access-control-allow-origin')).toBeNull();
  });
});
