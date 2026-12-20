import { describe, expect, it, vi } from 'vitest';
import { ImportService } from '../src/services/importService';
import type { FfeTournamentClient } from '../src/services/ffeTournamentClient';
import { ADMIN, MOD, USER_A, call, makeApp } from './helpers';
import { InMemoryImportRepository } from './inMemoryImportRepository';

function setup() {
  const repo = new InMemoryImportRepository();
  const client: FfeTournamentClient = {
    fetchList: vi.fn(async () => [{ ref: '1', city: 'LYON', department: '69', name: 'Open', start_date: '2027-01-10' }]),
    fetchCard: vi.fn(async () => null),
  };
  const service = new ImportService(repo, client, () => new Date('2026-12-20T12:00:00Z'));
  return { ...makeApp(undefined, undefined, undefined, undefined, undefined, service), repo, client };
}

describe('POST /admin/import/ffe', () => {
  it('T943 : sans jeton → 401', async () => {
    const { app } = setup();
    expect((await call(app, 'POST', '/admin/import/ffe', undefined, { step: 'list', level: 1 })).status).toBe(401);
  });
  it('T944 : utilisateur ou modérateur → 403, aucun appel FFE', async () => {
    const { app, client } = setup();
    expect((await call(app, 'POST', '/admin/import/ffe', USER_A, { step: 'list', level: 1 })).status).toBe(403);
    expect((await call(app, 'POST', '/admin/import/ffe', MOD, { step: 'list', level: 1 })).status).toBe(403);
    expect(client.fetchList).not.toHaveBeenCalled();
  });
  it('T945 : admin, étape liste → compteurs', async () => {
    const { app, repo } = setup();
    const res = await call(app, 'POST', '/admin/import/ffe', ADMIN, { step: 'list', level: 1 });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ found: 1, inserted: 1, updated: 0 });
    expect(repo.rows.size).toBe(1);
  });
  it('T946 : admin, étape détails → compteurs', async () => {
    const { app } = setup();
    await call(app, 'POST', '/admin/import/ffe', ADMIN, { step: 'list', level: 1 });
    const res = await call(app, 'POST', '/admin/import/ffe', ADMIN, { step: 'details', limit: 5 });
    expect(await res.json()).toEqual({ processed: 1, updated: 1, missing: 1 });
  });
  it.each([
    [{ step: 'list', level: 9 }],
    [{ step: 'list' }],
    [{ step: 'details', limit: 100 }],
    [{ step: 'autre' }],
    [{ step: 'list', level: 1, url: 'https://evil.example' }],
    [{}],
  ])('T947 : corps invalide %j → 400', async (body) => {
    const { app, client } = setup();
    expect((await call(app, 'POST', '/admin/import/ffe', ADMIN, body)).status).toBe(400);
    expect(client.fetchList).not.toHaveBeenCalled();
  });
  it('T948 : sans service d’import, la route n’existe pas', async () => {
    const { app } = makeApp();
    expect((await call(app, 'POST', '/admin/import/ffe', ADMIN, { step: 'list', level: 1 })).status).toBe(404);
  });
});

describe('GET /admin/import/status', () => {
  it('T952 : sans jeton → 401 ; utilisateur → 403', async () => {
    const { app } = setup();
    expect((await call(app, 'GET', '/admin/import/status')).status).toBe(401);
    expect((await call(app, 'GET', '/admin/import/status', USER_A)).status).toBe(403);
    expect((await call(app, 'GET', '/admin/import/status', MOD)).status).toBe(403);
  });
  it('T953b : admin → dernier import, tournois valides et passés', async () => {
    const { app, repo } = setup();
    repo.statusValue = { last_run_at: '2026-12-20T10:00:00Z', last_mode: 'manual', last_admin: 'Olivier Pleynet', valid: 412, past: 38 };
    const res = await call(app, 'GET', '/admin/import/status', ADMIN);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(repo.statusValue);
  });
});
