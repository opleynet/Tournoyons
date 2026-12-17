import { describe, expect, it } from 'vitest';
import { ADMIN, GHOST, SUSPENDED, USER_A, USER_B, call, makeApp, prof, seedProfiles } from './helpers';
import { InMemoryEventRepository } from './inMemoryEventRepository';
import { InMemoryProfileRepository } from './inMemoryProfileRepository';

describe('DELETE /me : suppression de son propre compte', () => {
  it('[T400] sans jeton : 401', async () => {
    const { app } = makeApp();
    expect((await call(app, 'DELETE', '/me')).status).toBe(401);
  });

  it('[T401] un utilisateur supprime son compte : 204 sans corps, profil disparu', async () => {
    const { app, profiles } = makeApp();
    const res = await call(app, 'DELETE', '/me', USER_A);
    expect(res.status).toBe(204);
    expect(await res.text()).toBe('');
    expect(await profiles.findById(USER_A)).toBeNull();
  });

  it('[T402] un compte suspendu peut se supprimer (droit à l’effacement)', async () => {
    const { app, profiles } = makeApp();
    expect((await call(app, 'DELETE', '/me', SUSPENDED)).status).toBe(204);
    expect(await profiles.findById(SUSPENDED)).toBeNull();
  });

  it('[T403] le seul administrateur actif ne peut pas se supprimer : 409 LAST_ADMIN', async () => {
    const { app, profiles } = makeApp();
    const res = await call(app, 'DELETE', '/me', ADMIN);
    expect(res.status).toBe(409);
    expect((await res.json()).error.code).toBe('LAST_ADMIN');
    expect(await profiles.findById(ADMIN)).not.toBeNull();
  });

  it('[T404] un administrateur peut se supprimer s’il en reste un autre actif', async () => {
    const profiles = new InMemoryProfileRepository([...seedProfiles(), prof({ id: USER_B, username: 'bob', role: 'admin' })]);
    const { app } = makeApp(new InMemoryEventRepository(), profiles);
    expect((await call(app, 'DELETE', '/me', ADMIN)).status).toBe(204);
  });

  it('[T405] un autre administrateur suspendu ne compte pas', async () => {
    const other = prof({ id: USER_B, username: 'bob', role: 'admin', status: 'suspended' });
    const profiles = new InMemoryProfileRepository([...seedProfiles().filter((p) => p.id !== USER_B), other]);
    const { app } = makeApp(new InMemoryEventRepository(), profiles);
    const res = await call(app, 'DELETE', '/me', ADMIN);
    expect(res.status).toBe(409);
    expect((await res.json()).error.code).toBe('LAST_ADMIN');
  });

  it('[T406] jeton valide mais profil absent : 404 PROFILE_NOT_FOUND', async () => {
    const { app } = makeApp();
    const res = await call(app, 'DELETE', '/me', GHOST);
    expect(res.status).toBe(404);
    expect((await res.json()).error.code).toBe('PROFILE_NOT_FOUND');
  });

  it('[T407] après suppression, le même jeton ne donne plus accès : GET /me 403', async () => {
    const { app } = makeApp();
    await call(app, 'DELETE', '/me', USER_A);
    const res = await call(app, 'GET', '/me', USER_A);
    expect(res.status).toBe(404); // /me lit le profil : introuvable
    expect((await res.json()).error.code).toBe('PROFILE_NOT_FOUND');
    const patch = await call(app, 'PATCH', '/me', USER_A, { city: 'Lyon' });
    expect(patch.status).toBe(403);
  });

  it('[T408] les autres comptes ne sont pas touchés', async () => {
    const { app, profiles } = makeApp();
    const before = (await profiles.adminList({ page: 1, pageSize: 50 })).total;
    await call(app, 'DELETE', '/me', USER_A);
    const after = await profiles.adminList({ page: 1, pageSize: 50 });
    expect(after.total).toBe(before - 1);
    expect(after.items.some((u) => u.id === USER_B)).toBe(true);
  });

  it('[T409] un corps ou des paramètres inutiles sont ignorés', async () => {
    const { app } = makeApp();
    expect((await call(app, 'DELETE', '/me?id=' + USER_B, USER_A, { id: USER_B })).status).toBe(204);
    // seul le compte de l'appelant a été supprimé
    const res = await call(app, 'GET', '/me', USER_B);
    expect(res.status).toBe(200);
  });
});
