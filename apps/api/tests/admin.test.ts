import { describe, expect, it } from 'vitest';
import { ADMIN, MOD, SUSPENDED, USER_A, USER_B, GHOST, call, makeApp, prof } from './helpers';

describe('Accès aux routes admin', () => {
  it('[T91] sans jeton : 401', async () => {
    const { app } = makeApp();
    expect((await call(app, 'GET', '/admin/users')).status).toBe(401);
  });
  it('[T92] rôle user : 403 FORBIDDEN', async () => {
    const { app } = makeApp();
    const res = await call(app, 'GET', '/admin/users', USER_A);
    expect(res.status).toBe(403);
    expect((await res.json()).error.code).toBe('FORBIDDEN');
  });
  it('[T93] rôle moderator : 403', async () => {
    const { app } = makeApp();
    expect((await call(app, 'GET', '/admin/users', MOD)).status).toBe(403);
  });
  it('[T97] admin suspendu : 403 ACCOUNT_SUSPENDED', async () => {
    const { app, profiles } = makeApp();
    profiles.rows.push(prof({ id: GHOST, role: 'admin', status: 'suspended' }));
    const res = await call(app, 'GET', '/admin/users', GHOST);
    expect(res.status).toBe(403);
    expect((await res.json()).error.code).toBe('ACCOUNT_SUSPENDED');
  });
  it('[T108] une revendication « admin » dans le jeton ne donne aucun droit', async () => {
    const { app } = makeApp();
    const res = await call(app, 'GET', '/admin/users', USER_A, undefined, {
      user_role: 'admin', app_metadata: { role: 'admin' },
    });
    expect(res.status).toBe(403);
  });
});

describe('GET /admin/users', () => {
  it('[T94] admin : liste paginée avec e-mails', async () => {
    const { app } = makeApp();
    const res = await call(app, 'GET', '/admin/users', ADMIN);
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body).toMatchObject({ page: 1, pageSize: 20, total: 5 });
    expect(body.items[0]).toHaveProperty('email');
  });
  it('[T95] filtres q, role, status', async () => {
    const { app } = makeApp();
    const names = async (qs: string) => (await (await call(app, 'GET', `/admin/users${qs}`, ADMIN)).json()).items.map((i: any) => i.username);
    expect(await names('?q=ali')).toEqual(['alice']);
    expect(await names('?q=root@example')).toEqual(['root']);
    expect(await names('?role=moderator')).toEqual(['modo']);
    expect(await names('?status=suspended')).toEqual(['banni']);
  });
  it('[T96] pageSize > 50 : 400', async () => {
    const { app } = makeApp();
    expect((await call(app, 'GET', '/admin/users?pageSize=51', ADMIN)).status).toBe(400);
  });
});

describe('PATCH /admin/users/:id', () => {
  it('[T98] change le rôle', async () => {
    const { app, profiles } = makeApp();
    const res = await call(app, 'PATCH', `/admin/users/${USER_A}`, ADMIN, { role: 'moderator' });
    expect(res.status).toBe(200);
    expect((await res.json()).role).toBe('moderator');
    expect(profiles.rows.find((r) => r.id === USER_A)?.role).toBe('moderator');
  });
  it('[T99] suspend un compte', async () => {
    const { app, profiles } = makeApp();
    const res = await call(app, 'PATCH', `/admin/users/${USER_B}`, ADMIN, { status: 'suspended' });
    expect(res.status).toBe(200);
    expect(profiles.rows.find((r) => r.id === USER_B)?.status).toBe('suspended');
  });
  it('[T100] corps vide ou rôle inconnu : 400', async () => {
    const { app } = makeApp();
    expect((await call(app, 'PATCH', `/admin/users/${USER_A}`, ADMIN, {})).status).toBe(400);
    expect((await call(app, 'PATCH', `/admin/users/${USER_A}`, ADMIN, { role: 'superman' })).status).toBe(400);
  });
  it('[T101] un admin ne peut pas se modifier lui-même', async () => {
    const { app, profiles } = makeApp();
    const res = await call(app, 'PATCH', `/admin/users/${ADMIN}`, ADMIN, { role: 'user' });
    expect(res.status).toBe(403);
    expect((await res.json()).error.code).toBe('CANNOT_MODIFY_SELF');
    expect(profiles.rows.find((r) => r.id === ADMIN)?.role).toBe('admin');
  });
  it('[T102] id inconnu : 404', async () => {
    const { app } = makeApp();
    expect((await call(app, 'PATCH', `/admin/users/${GHOST}`, ADMIN, { role: 'user' })).status).toBe(404);
  });
  it('[T103] refusé aux non-admins', async () => {
    const { app, profiles } = makeApp();
    expect((await call(app, 'PATCH', `/admin/users/${USER_B}`, USER_A, { role: 'admin' })).status).toBe(403);
    expect((await call(app, 'PATCH', `/admin/users/${USER_B}`, MOD, { role: 'admin' })).status).toBe(403);
    expect(profiles.rows.find((r) => r.id === USER_B)?.role).toBe('user');
  });
  it('[T109] id non UUID : 400', async () => {
    const { app } = makeApp();
    expect((await call(app, 'PATCH', '/admin/users/abc', ADMIN, { role: 'user' })).status).toBe(400);
  });
});

describe('DELETE /admin/users/:id', () => {
  it('[T104] supprime le compte : 204', async () => {
    const { app, profiles } = makeApp();
    const res = await call(app, 'DELETE', `/admin/users/${USER_B}`, ADMIN);
    expect(res.status).toBe(204);
    expect(profiles.rows.some((r) => r.id === USER_B)).toBe(false);
  });
  it('[T105] un admin ne peut pas se supprimer lui-même', async () => {
    const { app, profiles } = makeApp();
    const res = await call(app, 'DELETE', `/admin/users/${ADMIN}`, ADMIN);
    expect(res.status).toBe(403);
    expect((await res.json()).error.code).toBe('CANNOT_MODIFY_SELF');
    expect(profiles.rows.some((r) => r.id === ADMIN)).toBe(true);
  });
  it('[T106] refusé aux non-admins', async () => {
    const { app, profiles } = makeApp();
    expect((await call(app, 'DELETE', `/admin/users/${USER_B}`, USER_A)).status).toBe(403);
    expect((await call(app, 'DELETE', `/admin/users/${USER_B}`, SUSPENDED)).status).toBe(403);
    expect(profiles.rows.some((r) => r.id === USER_B)).toBe(true);
  });
  it('[T107] id inconnu : 404', async () => {
    const { app } = makeApp();
    expect((await call(app, 'DELETE', `/admin/users/${GHOST}`, ADMIN)).status).toBe(404);
  });
});
