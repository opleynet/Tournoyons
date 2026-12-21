import { describe, expect, it } from 'vitest';
import { USER_A, USER_B, SUSPENDED, call, ev, makeApp, seedProfiles } from './helpers';
import { InMemoryEventRepository } from './inMemoryEventRepository';
import { InMemoryProfileRepository } from './inMemoryProfileRepository';

const E1 = ev({ id: '0e000000-0000-4000-8000-000000000011', name: 'Open de Lyon', city: 'Lyon', department: '69', region: '84', start_date: '2027-03-10', end_date: '2027-03-12' });
const E2 = ev({ id: '0e000000-0000-4000-8000-000000000012', name: 'Blitz de Marseille', city: 'Marseille', department: '13', region: '93', start_date: '2027-03-20', end_date: '2027-03-21' });
const E3 = ev({ id: '0e000000-0000-4000-8000-000000000013', name: 'Open de Grenoble', city: 'Grenoble', department: '38', region: '84', start_date: '2027-04-10', end_date: '2027-04-11' });
const car = (city: string, date_from: string) => ({ kind: 'carpool', mode: 'offer', city, date_from, seats: 2 });

async function setup() {
  const repo = new InMemoryEventRepository([E1, E2, E3]);
  const ctx = makeApp(repo, new InMemoryProfileRepository(seedProfiles()));
  const post = (e: { id: string }, body: unknown, as = USER_A) => call(ctx.app, 'POST', `/events/${e.id}/listings`, as, body);
  await post(E3, car('Paris', '2027-04-09'));
  await post(E1, car('Dijon', '2027-03-11'));
  await post(E2, car('Nice', '2027-03-19'));
  await post(E1, car('Lyon-Perrache', '2027-03-09'), USER_B);
  await post(E1, { kind: 'housing', mode: 'offer', city: 'Lyon 3e', address: '12 rue de la République, 69002 Lyon', bedrooms: 1, beds: 2,  date_from: '2027-03-09', date_to: '2027-03-12', seats: 2 });
  return { ...ctx, get: async (qs: string, as: string | null = USER_B) => call(ctx.app, 'GET', `/listings${qs}`, as ?? undefined) };
}

describe('GET /listings (recherche)', () => {
  it('[T1250] sans jeton : 401 ; suspendu : 403', async () => {
    const { get } = await setup();
    expect((await get('?kind=carpool', null)).status).toBe(401);
    expect((await get('?kind=carpool', SUSPENDED)).status).toBe(403);
  });
  it('[T1251] type obligatoire et valide', async () => {
    const { get } = await setup();
    expect((await get('')).status).toBe(400);
    expect((await get('?kind=taxi')).status).toBe(400);
  });
  it('[T1252] covoiturages seuls, triés par date de départ (le plus proche d’abord), avec le tournoi', async () => {
    const { get } = await setup();
    const b = await (await get('?kind=carpool')).json();
    expect(b).toMatchObject({ page: 1, pageSize: 20, total: 4 });
    expect(b.items.map((l: { city: string }) => l.city)).toEqual(['Lyon-Perrache', 'Dijon', 'Nice', 'Paris']);
    expect(b.items[0].event).toMatchObject({ id: E1.id, name: 'Open de Lyon', city: 'Lyon', department: '69', region: '84', start_date: '2027-03-10' });
    const h = await (await get('?kind=housing')).json();
    expect(h.items.map((l: { city: string }) => l.city)).toEqual(['Lyon 3e']);
  });
  it('[T1253] filtre par région, par département, par tournoi', async () => {
    const { get } = await setup();
    const cities = async (qs: string) => (await (await get(qs)).json()).items.map((l: { city: string }) => l.city);
    expect(await cities('?kind=carpool&region=84')).toEqual(['Lyon-Perrache', 'Dijon', 'Paris']);
    expect(await cities('?kind=carpool&region=84&department=69')).toEqual(['Lyon-Perrache', 'Dijon']);
    expect(await cities('?kind=carpool&department=13')).toEqual(['Nice']);
    expect(await cities(`?kind=carpool&event=${E3.id}`)).toEqual(['Paris']);
  });
  it('[T1254] recherche libre sur le nom ou la ville du tournoi', async () => {
    const { get } = await setup();
    const cities = async (qs: string) => (await (await get(qs)).json()).items.map((l: { city: string }) => l.city);
    expect(await cities('?kind=carpool&q=marseille')).toEqual(['Nice']);
    expect(await cities('?kind=carpool&q=OPEN')).toEqual(['Lyon-Perrache', 'Dijon', 'Paris']);
  });
  it('[T1255] à partir d’une date', async () => {
    const { get } = await setup();
    const cities = async (qs: string) => (await (await get(qs)).json()).items.map((l: { city: string }) => l.city);
    expect(await cities('?kind=carpool&from=2027-03-19')).toEqual(['Nice', 'Paris']);
    expect((await get('?kind=carpool&from=hier')).status).toBe(400);
  });
  it('[T1256] annonces clôturées gardées mais signalées ; pagination', async () => {
    const { get, listings } = await setup();
    listings.listings[0]!.status = 'closed';
    const b = await (await get('?kind=carpool&pageSize=2&page=2')).json();
    expect(b).toMatchObject({ page: 2, pageSize: 2, total: 4 });
    expect(b.items).toHaveLength(2);
    expect((await get('?kind=carpool&pageSize=100')).status).toBe(400);
  });
  it('[T1257] région/département mal formés : 400 ; tournoi non UUID : 400', async () => {
    const { get } = await setup();
    expect((await get('?kind=carpool&region=abc')).status).toBe(400);
    expect((await get('?kind=carpool&department=x')).status).toBe(400);
    expect((await get('?kind=carpool&event=zzz')).status).toBe(400);
  });
  it('[T1258] aucune donnée personnelle hors nom d’auteur', async () => {
    const { get } = await setup();
    const text = JSON.stringify(await (await get('?kind=carpool')).json());
    expect(text).not.toMatch(/@|email|federation|ffe_licence/);
  });
  it('[T2130] période : actifs = ouverts et tournoi pas fini ; passés = clôturés ou tournoi fini', async () => {
    const { get, listings } = await setup();
    const cities = async (qs: string) => (await (await get(qs)).json()).items.map((l: { city: string }) => l.city);
    expect(await cities('?kind=housing&period=active&today=2027-03-11')).toEqual(['Lyon 3e']);
    expect(await cities('?kind=housing&period=past&today=2027-03-11')).toEqual([]);
    expect(await cities('?kind=housing&period=active&today=2027-03-13')).toEqual([]);
    expect(await cities('?kind=housing&period=past&today=2027-03-13')).toEqual(['Lyon 3e']);
    listings.listings.find((l) => l.kind === 'housing')!.status = 'closed';
    expect(await cities('?kind=housing&period=active&today=2027-03-11')).toEqual([]);
    expect(await cities('?kind=housing&period=past&today=2027-03-11')).toEqual(['Lyon 3e']);
  });
  it('[T2131] sans période : comportement inchangé ; période ou date invalide : 400', async () => {
    const { get } = await setup();
    expect((await (await get('?kind=housing')).json()).total).toBe(1);
    expect((await get('?kind=housing&period=futur')).status).toBe(400);
    expect((await get('?kind=housing&period=past&today=hier')).status).toBe(400);
  });
});
