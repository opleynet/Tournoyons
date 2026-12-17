import { describe, expect, it, vi } from 'vitest';
import { makeApp } from './helpers';
import type { EventRepository } from '../src/types';

describe('Socle', () => {
  it('[T01] GET /health renvoie 200 ok', async () => {
    const { app } = makeApp();
    const res = await app.request('/health');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok' });
  });

  it('[T02] les en-têtes de sécurité sont présents', async () => {
    const { app } = makeApp();
    const res = await app.request('/health');
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('strict-transport-security')).toBeTruthy();
  });

  it('[T03] route inconnue : 404 au format uniforme', async () => {
    const { app } = makeApp();
    const res = await app.request('/nope');
    expect(res.status).toBe(404);
    expect((await res.json()).error.code).toBe('NOT_FOUND');
  });

  it('[T04] erreur inattendue : 500 générique sans fuite', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const broken: EventRepository = {
      search: async () => { throw new Error('mot de passe db: hunter2'); },
      findById: async () => null,
      create: async () => { throw new Error('x'); },
    };
    const { app } = makeApp(broken);
    const res = await app.request('/events/search');
    const text = await res.text();
    expect(res.status).toBe(500);
    expect(JSON.parse(text).error.code).toBe('INTERNAL_ERROR');
    expect(text).not.toContain('hunter2');
  });
});
