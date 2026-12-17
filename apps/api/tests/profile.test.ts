import { describe, expect, it } from 'vitest';
import { GHOST, SUSPENDED, USER_A, call, makeApp } from './helpers';

describe('GET /me', () => {
  it('[T80] sans jeton : 401', async () => {
    const { app } = makeApp();
    expect((await call(app, 'GET', '/me')).status).toBe(401);
  });
  it('[T81] renvoie le profil, sans e-mail', async () => {
    const { app } = makeApp();
    const res = await call(app, 'GET', '/me', USER_A);
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body).toMatchObject({ id: USER_A, username: 'alice', role: 'user', status: 'active' });
    expect(body).not.toHaveProperty('email');
  });
  it('[T82] jeton valide sans profil : 404 PROFILE_NOT_FOUND', async () => {
    const { app } = makeApp();
    const res = await call(app, 'GET', '/me', GHOST);
    expect(res.status).toBe(404);
    expect((await res.json()).error.code).toBe('PROFILE_NOT_FOUND');
  });
});

describe('Thème du profil', () => {
  it('[T130] GET /me : theme null par défaut', async () => {
    const { app } = makeApp();
    const body = await (await call(app, 'GET', '/me', USER_A)).json();
    expect(body.theme).toBeNull();
  });
  it('[T131] PATCH /me enregistre le thème et GET /me le relit', async () => {
    const { app } = makeApp();
    const res = await call(app, 'PATCH', '/me', USER_A, { theme: 'chaleureux' });
    expect(res.status).toBe(200);
    expect((await res.json()).theme).toBe('chaleureux');
    expect((await (await call(app, 'GET', '/me', USER_A)).json()).theme).toBe('chaleureux');
  });
  it('[T132] thème inconnu : 400', async () => {
    const { app } = makeApp();
    expect((await call(app, 'PATCH', '/me', USER_A, { theme: 'rose' })).status).toBe(400);
  });
  it('[T133] theme null : retour au thème par défaut', async () => {
    const { app } = makeApp();
    await call(app, 'PATCH', '/me', USER_A, { theme: 'club' });
    const res = await call(app, 'PATCH', '/me', USER_A, { theme: null });
    expect(res.status).toBe(200);
    expect((await res.json()).theme).toBeNull();
  });
  it('[T134] le champ theme seul n’est pas un corps vide', async () => {
    const { app } = makeApp();
    expect((await call(app, 'PATCH', '/me', USER_A, { theme: 'club' })).status).toBe(200);
  });
});

describe('PATCH /me', () => {
  it('[T83] met à jour nom, ville et pseudo (en minuscules)', async () => {
    const { app } = makeApp();
    const res = await call(app, 'PATCH', '/me', USER_A, { display_name: 'Alice Martin', city: 'Lyon', username: 'Alice_2' });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ display_name: 'Alice Martin', city: 'Lyon', username: 'alice_2' });
  });
  it('[T84] ignore role et status envoyés par le client', async () => {
    const { app, profiles } = makeApp();
    const res = await call(app, 'PATCH', '/me', USER_A, { display_name: 'X', role: 'admin', status: 'suspended' });
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.role).toBe('user');
    expect(body.status).toBe('active');
    expect(profiles.rows.find((r) => r.id === USER_A)?.role).toBe('user');
  });
  it('[T85] corps sans champ modifiable : 400', async () => {
    const { app } = makeApp();
    expect((await call(app, 'PATCH', '/me', USER_A, {})).status).toBe(400);
    expect((await call(app, 'PATCH', '/me', USER_A, { role: 'admin' })).status).toBe(400);
  });
  it('[T86] pseudo invalide : 400', async () => {
    const { app } = makeApp();
    expect((await call(app, 'PATCH', '/me', USER_A, { username: 'a b' })).status).toBe(400);
    expect((await call(app, 'PATCH', '/me', USER_A, { username: 'ab' })).status).toBe(400);
  });
  it('[T87] pseudo déjà pris : 409 USERNAME_TAKEN', async () => {
    const { app } = makeApp();
    const res = await call(app, 'PATCH', '/me', USER_A, { username: 'bob' });
    expect(res.status).toBe(409);
    expect((await res.json()).error.code).toBe('USERNAME_TAKEN');
  });
  it('[T88] le HTML est supprimé du nom affiché', async () => {
    const { app } = makeApp();
    const res = await call(app, 'PATCH', '/me', USER_A, { display_name: '<b>Alice</b><script>x</script>' });
    expect((await res.json()).display_name).not.toMatch(/[<>]/);
  });
  it('[T89] compte suspendu : 403 ACCOUNT_SUSPENDED', async () => {
    const { app } = makeApp();
    const res = await call(app, 'PATCH', '/me', SUSPENDED, { city: 'Nice' });
    expect(res.status).toBe(403);
    expect((await res.json()).error.code).toBe('ACCOUNT_SUSPENDED');
  });
  it('[T90] compte suspendu : POST /events refusé', async () => {
    const { app } = makeApp();
    const res = await call(app, 'POST', '/events', SUSPENDED, {
      name: 'Open de Nice', start_date: '2027-06-01', end_date: '2027-06-02', country: 'FR', city: 'Nice',
    });
    expect(res.status).toBe(403);
    expect((await res.json()).error.code).toBe('ACCOUNT_SUSPENDED');
  });
});
