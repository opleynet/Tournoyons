import { describe, expect, it, vi } from 'vitest';
import { handleRequest } from '../src/worker';

const okEnv = { SUPABASE_URL: 'https://abc.supabase.co', SUPABASE_ANON_KEY: 'sb_publishable_x' };

describe('Worker : configuration', () => {
  it('[T70] /health répond 200 même sans configuration', async () => {
    const res = await handleRequest(new Request('https://x.dev/health'), {});
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok' });
  });

  it('[T71] configuration manquante : 500 CONFIG_ERROR, sans plantage ni fuite', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await handleRequest(new Request('https://x.dev/events/search'), {});
    const body = await res.json();
    expect(res.status).toBe(500);
    expect(body.error.code).toBe('CONFIG_ERROR');
    expect(JSON.stringify(body)).not.toContain('SUPABASE');
  });

  it('[T72] URL Supabase non https : CONFIG_ERROR', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await handleRequest(new Request('https://x.dev/events/search'), { ...okEnv, SUPABASE_URL: 'pas-une-url' });
    expect((await res.json()).error.code).toBe('CONFIG_ERROR');
  });

  it('[T73] configuration valide : l’application répond (route inconnue = 404 JSON)', async () => {
    const res = await handleRequest(new Request('https://x.dev/nope'), okEnv);
    expect(res.status).toBe(404);
    expect((await res.json()).error.code).toBe('NOT_FOUND');
  });
});

describe('Worker : import planifié', () => {
  it('T970 : sans secret d’import → ne fait rien, journalise', async () => {
    const { handleScheduled } = await import('../src/worker');
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await handleScheduled(okEnv)).toEqual({ ok: false, reason: 'CONFIG' });
    expect(spy).toHaveBeenCalled();
  });
  it('T971 : configuration valide mais FFE/base injoignables → ok:false sans exception', async () => {
    const { handleScheduled } = await import('../src/worker');
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('réseau'); }));
    expect(await handleScheduled({ ...okEnv, IMPORT_TOKEN: 'x'.repeat(40) })).toEqual({ ok: false, reason: 'FAILED' });
    vi.unstubAllGlobals();
  });
  it('T973 : numéro de pas : 04:00→0, 04:15→3, 04:20→4, 07:55→47', async () => {
    const { scheduledSlot } = await import('../src/worker');
    const at = (h: number, m: number) => new Date(Date.UTC(2026, 11, 27, h, m));
    expect([scheduledSlot(at(4, 0)), scheduledSlot(at(4, 15)), scheduledSlot(at(4, 20)), scheduledSlot(at(7, 55))]).toEqual([0, 3, 4, 47]);
  });
  it('T972 : l’entrée du Worker expose fetch et scheduled', async () => {
    const mod = (await import('../src/index')).default;
    expect(typeof mod.fetch).toBe('function');
    expect(typeof mod.scheduled).toBe('function');
  });
});
