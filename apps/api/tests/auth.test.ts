import { describe, expect, it } from 'vitest';
import { createJwtVerifier } from '../src/middlewares/auth';
import { SECRET, USER_A, json, makeApp, token } from './helpers';

const verify = createJwtVerifier(SECRET);

describe('Vérification du jeton', () => {
  it('[T10] accepte un jeton valide', async () => {
    expect(await verify(await token())).toEqual({ userId: USER_A });
  });
  it('[T11] rejette un jeton expiré', async () => {
    const t = await token(USER_A, { exp: Math.floor(Date.now() / 1000) - 60 });
    await expect(verify(t)).rejects.toThrow();
  });
  it('[T12] rejette une mauvaise signature', async () => {
    const t = await token(USER_A, { secret: 'another-secret-of-at-least-32-chars!!!' });
    await expect(verify(t)).rejects.toThrow();
  });
  it('[T13] rejette une mauvaise audience', async () => {
    await expect(verify(await token(USER_A, { aud: 'anon' }))).rejects.toThrow();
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
