import { describe, expect, it, vi } from 'vitest';
import { createCityService } from '../src/services/cityService';
import { makeApp } from './helpers';

const UP = [
  { nom: 'Lyon', code: '69123', codesPostaux: ['69001', '69002'], departement: { code: '69', nom: 'Rhône' } },
  { nom: 'Lyons-la-Forêt', code: '27385', codesPostaux: ['27480'], departement: { code: '27', nom: 'Eure' } },
];
const upstream = (body: unknown, status = 200) => vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }));
const get = (fetchFn: unknown, q: string) => {
  const { app } = makeApp(undefined, undefined, undefined, undefined, createCityService(fetchFn as never));
  return app.request(`/cities?q=${encodeURIComponent(q)}`);
};

describe('GET /cities — recherche des communes de France', () => {
  it('[T700] renvoie les communes avec libellé « Nom (département) »', async () => {
    const res = await get(upstream(UP), 'lyo');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual([
      { code: '69123', name: 'Lyon', department_code: '69', department_name: 'Rhône', postcodes: ['69001', '69002'], label: 'Lyon (69)' },
      { code: '27385', name: 'Lyons-la-Forêt', department_code: '27', department_name: 'Eure', postcodes: ['27480'], label: 'Lyons-la-Forêt (27)' },
    ]);
  });
  it('[T701] moins de 2 caractères : liste vide, sans appel externe', async () => {
    const f = upstream(UP);
    const res = await get(f, ' l ');
    expect(await res.json()).toEqual([]);
    expect(f).not.toHaveBeenCalled();
  });
  it('[T702] plus de 60 caractères : 400', async () => {
    expect((await get(upstream(UP), 'x'.repeat(61))).status).toBe(400);
  });
  it('[T703] appelle uniquement geo.api.gouv.fr, requête encodée, triée par population, 8 résultats', async () => {
    const f = upstream(UP);
    await get(f, 'saint & co=1');
    const u = new URL(f.mock.calls[0]![0]);
    expect(u.origin + u.pathname).toBe('https://geo.api.gouv.fr/communes');
    expect(u.searchParams.get('nom')).toBe('saint & co=1');
    expect(u.searchParams.get('boost')).toBe('population');
    expect(u.searchParams.get('limit')).toBe('8');
    expect(u.searchParams.has('co')).toBe(false);
    expect(f.mock.calls[0]![1]).toMatchObject({ redirect: 'manual' });
  });
  it('[T704] cinq chiffres : recherche par code postal', async () => {
    const f = upstream(UP);
    await get(f, '69001');
    const u = new URL(f.mock.calls[0]![0]);
    expect(u.searchParams.get('codePostal')).toBe('69001');
    expect(u.searchParams.has('nom')).toBe(false);
  });
  it('[T705] service externe en panne ou lent : 502 CITIES_UNAVAILABLE', async () => {
    const f = vi.fn().mockRejectedValue(new Error('down'));
    const res = await get(f, 'lyon');
    expect(res.status).toBe(502);
    expect((await res.json()).error.code).toBe('CITIES_UNAVAILABLE');
    expect((await get(upstream({}, 503), 'lyon')).status).toBe(502);
  });
  it('[T706] réponse inattendue : 502, rien n’est inventé', async () => {
    expect((await get(upstream({ not: 'a list' }), 'lyon')).status).toBe(502);
    expect(await (await get(upstream([{ nom: 5 }]), 'lyon')).json()).toEqual([]);
  });
  it('[T707] réponse publique mise en cache une heure', async () => {
    const res = await get(upstream(UP), 'lyon');
    expect(res.headers.get('cache-control')).toBe('public, max-age=3600');
  });
  it('[T708] commune sans département : libellé = nom seul', async () => {
    const res = await get(upstream([{ nom: 'Quelquepart', code: '1', codesPostaux: [] }]), 'quel');
    expect((await res.json())[0].label).toBe('Quelquepart');
  });
});
