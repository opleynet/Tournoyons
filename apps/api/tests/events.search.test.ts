import { beforeEach, describe, expect, it } from 'vitest';
import { InMemoryEventRepository } from './inMemoryEventRepository';
import { fixtures, makeApp } from './helpers';

let app: ReturnType<typeof makeApp>['app'];
const f = fixtures();
const names = (b: any) => b.items.map((e: any) => e.name);
const get = async (qs = '') => app.request(`/events/search${qs}`);

beforeEach(() => {
  app = makeApp(new InMemoryEventRepository(Object.values(f))).app;
});

describe('GET /events/search', () => {
  it('[T20] ne renvoie que les événements publiés', async () => {
    const body = await (await get()).json();
    expect(names(body)).not.toContain('Tournoi caché');
  });
  it('[T21] valeurs par défaut : chess, page 1, pageSize 20', async () => {
    const body = await (await get()).json();
    expect(body.page).toBe(1);
    expect(body.pageSize).toBe(20);
    expect(names(body)).not.toContain('Open de ping-pong');
  });
  it('[T22] filtre par pays (insensible à la casse)', async () => {
    expect(names(await (await get('?country=fr')).json())).toEqual(['Open de Paris', 'Blitz de Lyon']);
  });
  it('[T23] filtre par chevauchement de dates', async () => {
    expect(names(await (await get('?from=2027-03-12&to=2027-04-01')).json())).toEqual(['Open de Paris']);
  });
  it('[T24] filtre par cadence', async () => {
    expect(names(await (await get('?cadence=blitz')).json())).toEqual(['Blitz de Lyon']);
  });
  it('[T25] recherche texte sur le nom ou la ville', async () => {
    expect(names(await (await get('?q=lyon')).json())).toEqual(['Blitz de Lyon']);
    expect(names(await (await get('?q=OPEN')).json())).toEqual(['Open de Paris', 'Open de Madrid']);
  });
  it('[T26] tri par date de début croissante', async () => {
    expect(names(await (await get()).json())).toEqual(['Open de Paris', 'Blitz de Lyon', 'Open de Madrid']);
  });
  it('[T27] pagination et total', async () => {
    const body = await (await get('?page=2&pageSize=2')).json();
    expect(names(body)).toEqual(['Open de Madrid']);
    expect(body.total).toBe(3);
  });
  it('[T28] pageSize > 50 : 400', async () => {
    const res = await get('?pageSize=51');
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe('VALIDATION_ERROR');
  });
  it('[T29] pays invalide : 400', async () => {
    expect((await get('?country=FRA')).status).toBe(400);
  });
  it('[T30] from > to : 400', async () => {
    expect((await get('?from=2027-05-01&to=2027-04-01')).status).toBe(400);
  });
  it('[T31] date inexistante : 400', async () => {
    expect((await get('?from=2027-02-31')).status).toBe(400);
  });
});
