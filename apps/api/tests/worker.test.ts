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
