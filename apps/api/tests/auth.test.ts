import { describe, expect, it } from 'vitest';
import { createJwtVerifier, supabaseAuthUrls } from '../src/middlewares/auth';
import { ISSUER, USER_A, jwks, json, makeApp, token } from './helpers';

const verify = createJwtVerifier(jwks, ISSUER);

describe('Vérification du jeton (ES256 / JWKS)', () => {
  it('[T10] accepte un jeton valide', async () => {
    expect(await verify(await token())).toEqual({ userId: USER_A });
  });
  it('[T11] rejette un jeton expiré', async () => {
    const t = await token(USER_A, { exp: Math.floor(Date.now() / 1000) - 60 });
    await expect(verify(t)).rejects.toThrow();
  });
  it('[T12] rejette une signature par une autre clé', async () => {
    await expect(verify(await token(USER_A, { signWith: 'other' }))).rejects.toThrow();
  });
  it('[T13] rejette une mauvaise audience', async () => {
    await expect(verify(await token(USER_A, { aud: 'anon' }))).rejects.toThrow();
  });
  it('[T16] rejette un jeton HS256 (confusion d’algorithme)', async () => {
    await expect(verify(await token(USER_A, { signWith: 'hs256' }))).rejects.toThrow();
  });
  it('[T17] rejette un mauvais émetteur', async () => {
    await expect(verify(await token(USER_A, { iss: 'https://evil.example/auth/v1' }))).rejects.toThrow();
  });
  it('[T18] déduit émetteur et URL JWKS de l’URL du projet', () => {
    expect(supabaseAuthUrls('https://abc.supabase.co/')).toEqual({
      issuer: 'https://abc.supabase.co/auth/v1',
      jwksUrl: 'https://abc.supabase.co/auth/v1/.well-known/jwks.json',
    });
  });
});

describe('Middleware d’authentification', () => {
  it('[T14] POST sans en-tête : 401', async () => {
    const { app } = makeApp();
    const res = await app.request('/events', json({}));
    expect(res.status).toBe(401);
    expect((await res.json()).error.code).toBe('UNAUTHORIZED');
  });
  it('[T15] en-tête mal formé ou jeton invalide : 401', async () => {
    const { app } = makeApp();
    const bad = await app.request('/events', { method: 'POST', headers: { authorization: 'Basic abc' }, body: '{}' });
    const junk = await app.request('/events', json({}, 'pas.un.jwt'));
    expect(bad.status).toBe(401);
    expect(junk.status).toBe(401);
  });
});
