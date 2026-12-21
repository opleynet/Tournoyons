import { describe, expect, it } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { SUSPENDED, USER_A, USER_B, call, ev, makeApp, prof, seedProfiles } from './helpers';
import { InMemoryEventRepository } from './inMemoryEventRepository';
import { InMemoryProfileRepository } from './inMemoryProfileRepository';
import { InMemoryListingRepository } from './inMemoryListingRepository';
import { ListingService } from '../src/services/listingService';
import { SupabaseListingRepository } from '../src/repositories/supabaseListingRepository';

const EVENT = ev({ id: '0e000000-0000-4000-8000-000000000001', city: 'Lyon', department: '69', start_date: '2027-03-10', end_date: '2027-03-12' });
const USER_C = '66666666-6666-4666-8666-666666666666';
const USER_D = '77777777-7777-4777-8777-777777777777';
const url = `/events/${EVENT.id}/listings`;
const BASE = 'https://test.supabase.co';
const FOLDER = '0f000000-0000-4000-8000-000000000001';
const photo = (uid: string, file = 'a.jpg', folder = FOLDER) => `${BASE}/storage/v1/object/public/listing-photos/${uid}/${folder}/${file}`;
const ADDRESS = '12 rue de la République, 69002 Lyon';
const home = { kind: 'housing', mode: 'offer', city: 'Lyon 3e', address: ADDRESS, bedrooms: 2, beds: 3, area_m2: 45, date_from: '2027-03-09', date_to: '2027-03-13', seats: 4, price_cents: 2000 };

function setup(now?: () => Date) {
  const repo = new InMemoryEventRepository([EVENT]);
  const profiles = new InMemoryProfileRepository([
    ...seedProfiles(),
    prof({ id: USER_C, username: 'carole', display_name: 'Carole', avatar_url: `${BASE}/storage/v1/object/public/avatars/${USER_C}/c.jpg` }),
    prof({ id: USER_D, username: 'denis' }),
  ]);
  const listings = new InMemoryListingRepository(profiles, repo);
  return makeApp(repo, profiles, undefined, now, undefined, undefined, listings);
}
type App = ReturnType<typeof setup>['app'];
async function newHome(app: App, body: object = home, as = USER_A) {
  const res = await call(app, 'POST', url, as, body);
  return (await res.json()) as { id: string };
}
const stay = (app: App, id: string, as: string | undefined, body: object) => call(app, 'POST', `/listings/${id}/stay-requests`, as, body);
const nights = { arrive: '2027-03-10', depart: '2027-03-12', guests: 2 };
const detail = async (app: App, id: string, as: string) => (await call(app, 'GET', `/listings/${id}`, as)).json();

describe('création d’un hébergement : fiche du logement', () => {
  it('[T2000] fiche complète : 201, champs enregistrés, adresse jamais renvoyée', async () => {
    const { app, listings } = setup();
    const res = await call(app, 'POST', url, USER_A, home);
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body).toMatchObject({ kind: 'housing', bedrooms: 2, beds: 3, area_m2: 45, photos: [], price_cents: 2000, seats: 4 });
    expect(body).not.toHaveProperty('address');
    expect(JSON.stringify(body)).not.toContain('République');
    expect(await listings.getAddress(body.id)).toBe(ADDRESS);
  });
  it('[T2001] adresse, chambres et lits obligatoires', async () => {
    const { app } = setup();
    for (const f of ['address', 'bedrooms', 'beds']) {
      const { [f]: _omitted, ...sans } = home as Record<string, unknown>;
      const res = await call(app, 'POST', url, USER_A, sans);
      expect(res.status, f).toBe(400);
      expect(JSON.stringify(await res.json())).toContain(f);
    }
  });
  it('[T2002] bornes : chambres 0–20, lits 1–30, surface 5–1000, adresse 5–200', async () => {
    const { app } = setup();
    const st = async (o: object) => (await call(app, 'POST', url, USER_A, { ...home, ...o })).status;
    expect([await st({ bedrooms: -1 }), await st({ bedrooms: 21 }), await st({ bedrooms: 1.5 })]).toEqual([400, 400, 400]);
    expect([await st({ bedrooms: 0 }), await st({ bedrooms: 20 })]).toEqual([201, 201]);
    expect([await st({ beds: 0 }), await st({ beds: 31 })]).toEqual([400, 400]);
    expect([await st({ beds: 1 }), await st({ beds: 30 })]).toEqual([201, 201]);
    expect([await st({ area_m2: 4 }), await st({ area_m2: 1001 })]).toEqual([400, 400]);
    expect([await st({ area_m2: 5 }), await st({ area_m2: 1000 })]).toEqual([201, 201]);
    expect([await st({ address: 'abcd' }), await st({ address: 'x'.repeat(201) })]).toEqual([400, 400]);
    expect([await st({ address: 'abcde' }), await st({ address: 'x'.repeat(200) })]).toEqual([201, 201]);
  });
  it('[T2003] la fin doit être au moins une nuit après le début', async () => {
    const { app } = setup();
    expect((await call(app, 'POST', url, USER_A, { ...home, date_to: home.date_from })).status).toBe(400);
    expect((await call(app, 'POST', url, USER_A, { ...home, date_to: '2027-03-10' })).status).toBe(201);
  });
  it('[T2004] adresse, chambres, lits, surface et photos refusés pour un covoiturage', async () => {
    const { app } = setup();
    const carpool = { kind: 'carpool', mode: 'offer', city: 'Paris', date_from: '2027-03-10', seats: 2 };
    for (const extra of [{ address: ADDRESS }, { bedrooms: 1 }, { beds: 1 }, { area_m2: 20 }, { photos: [photo(USER_A)] }]) {
      expect((await call(app, 'POST', url, USER_A, { ...carpool, ...extra })).status, JSON.stringify(extra)).toBe(400);
    }
    expect((await call(app, 'POST', url, USER_A, carpool)).status).toBe(201);
  });
  it('[T2005] balises retirées de l’adresse', async () => {
    const { app, listings } = setup();
    const l = await newHome(app, { ...home, address: '<b>12 rue X</b>, <i>Lyon</i>' });
    expect(await listings.getAddress(l.id)).toBe('12 rue X, Lyon');
  });
});

describe('photos', () => {
  it('[T2006] adresses de son dossier acceptées, 9 au plus, la première est la principale', async () => {
    const { app } = setup();
    const two = [photo(USER_A, 'a.jpg'), photo(USER_A, 'b.png')];
    const res = await call(app, 'POST', url, USER_A, { ...home, photos: two });
    expect(res.status).toBe(201);
    expect((await res.json()).photos).toEqual(two);
    const nine = Array.from({ length: 9 }, (_, i) => photo(USER_A, `p${i}.jpg`));
    expect((await call(app, 'POST', url, USER_A, { ...home, photos: nine })).status).toBe(201);
    expect((await call(app, 'POST', url, USER_A, { ...home, photos: [...nine, photo(USER_A, 'p9.jpg')] })).status).toBe(400);
  });
  it('[T2007] autre hôte, dossier d’un autre membre, autre stockage, chemin invalide ou doublon → 400', async () => {
    const { app } = setup();
    const bad = [
      `https://evil.example/storage/v1/object/public/listing-photos/${USER_A}/${FOLDER}/a.jpg`,
      photo(USER_B),
      `${BASE}/storage/v1/object/public/avatars/${USER_A}/${FOLDER}/a.jpg`,
      `${BASE}/storage/v1/object/public/listing-photos/${USER_A}/${FOLDER}/../a.jpg`,
      `${BASE}/storage/v1/object/public/listing-photos/${USER_A}/${FOLDER}/a.jpg?x=1`,
      `${BASE}/storage/v1/object/public/listing-photos/${USER_A}/${FOLDER}/`,
      `${BASE}/storage/v1/object/public/listing-photos/${USER_A}/a.jpg`,
      `javascript:alert(1)`,
      photo(USER_A, 'a b.jpg'),
    ];
    for (const b of bad) expect((await call(app, 'POST', url, USER_A, { ...home, photos: [b] })).status, b).toBe(400);
    expect((await call(app, 'POST', url, USER_A, { ...home, photos: [photo(USER_A), photo(USER_A)] })).status).toBe(400);
  });
  it('[T2008] stockage non configuré : photos refusées', async () => {
    const repo = new InMemoryEventRepository([EVENT]);
    const profiles = new InMemoryProfileRepository(seedProfiles());
    const svc = new ListingService(new InMemoryListingRepository(profiles, repo), repo, { requireActive: async () => prof({ id: USER_A }) });
    const input = { ...home, kind: 'housing' as const, mode: 'offer' as const };
    await expect(svc.create(USER_A, EVENT.id, { ...input, photos: [photo(USER_A)] } as never)).rejects.toMatchObject({ status: 400 });
    await expect(svc.create(USER_A, EVENT.id, input as never)).resolves.toMatchObject({ kind: 'housing' });
  });
});

describe('adresse privée', () => {
  it('[T2011] l’auteur voit l’adresse', async () => {
    const { app } = setup();
    const l = await newHome(app);
    expect((await detail(app, l.id, USER_A)).stay.address).toBe(ADDRESS);
  });
  it('[T2012] un autre membre ne la voit pas, nulle part dans la réponse', async () => {
    const { app } = setup();
    const l = await newHome(app);
    const body = await detail(app, l.id, USER_B);
    expect(body.stay.address).toBeNull();
    expect(JSON.stringify(body)).not.toContain('République');
  });
  it('[T2013] invité validé : oui ; candidat en attente et tiers : non', async () => {
    const { app } = setup();
    const l = await newHome(app);
    const r = await (await stay(app, l.id, USER_B, nights)).json();
    expect((await detail(app, l.id, USER_B)).stay.address).toBeNull();
    await call(app, 'POST', `/stay-requests/${r.id}/accept`, USER_A);
    expect((await detail(app, l.id, USER_B)).stay.address).toBe(ADDRESS);
    expect((await detail(app, l.id, USER_C)).stay.address).toBeNull();
  });
  it('[T2014] ni la liste du tournoi ni la recherche ne contiennent l’adresse', async () => {
    const { app } = setup();
    await newHome(app);
    for (const p of [url, `${url}?kind=housing`, '/listings?kind=housing']) {
      const text = await (await call(app, 'GET', p, USER_B)).text();
      expect(text, p).toContain('Lyon 3e');
      expect(text, p).not.toContain('République');
    }
  });
});

describe('POST /listings/:id/stay-requests — candidature', () => {
  it('[T2020] membre : 201, en attente, nom du profil', async () => {
    const { app } = setup();
    const l = await newHome(app);
    const res = await stay(app, l.id, USER_B, { ...nights, message: 'Bonjour' });
    expect(res.status).toBe(201);
    expect(await res.json()).toMatchObject({ user_id: USER_B, arrive: '2027-03-10', depart: '2027-03-12', guests: 2, message: 'Bonjour', status: 'pending', author_name: 'bob' });
  });
  it('[T2021] sans jeton 401 ; suspendu 403 ; annonce inconnue 404 ; identifiant invalide 400', async () => {
    const { app } = setup();
    const l = await newHome(app);
    expect((await stay(app, l.id, undefined, nights)).status).toBe(401);
    expect((await stay(app, l.id, SUSPENDED, nights)).status).toBe(403);
    expect((await stay(app, '0a000000-0000-4000-8000-0000000000aa', USER_B, nights)).status).toBe(404);
    expect((await stay(app, 'xx', USER_B, nights)).status).toBe(400);
  });
  it('[T2022] l’auteur ne peut pas candidater à sa propre annonce (403)', async () => {
    const { app } = setup();
    const l = await newHome(app);
    expect((await stay(app, l.id, USER_A, nights)).status).toBe(403);
  });
  it('[T2023] dates : hors annonce, départ non postérieur, format invalide → 400 ; bornes exactes acceptées', async () => {
    const { app } = setup();
    const l = await newHome(app);
    for (const b of [
      { ...nights, arrive: '2027-03-08' }, { ...nights, depart: '2027-03-14' }, { ...nights, depart: nights.arrive },
      { ...nights, arrive: '2027-03-12', depart: '2027-03-10' }, { ...nights, arrive: '10/03/2027' }, { guests: 1 },
    ]) expect((await stay(app, l.id, USER_B, b)).status, JSON.stringify(b)).toBe(400);
    expect((await stay(app, l.id, USER_B, { arrive: '2027-03-09', depart: '2027-03-13', guests: 1 })).status).toBe(201);
  });
  it('[T2024] couchages 1 à ceux de l’annonce ; message 300 ; balises retirées', async () => {
    const { app } = setup();
    const l = await newHome(app);
    for (const guests of [0, 5, 1.5, -1]) expect((await stay(app, l.id, USER_B, { ...nights, guests })).status, String(guests)).toBe(400);
    expect((await stay(app, l.id, USER_B, { ...nights, message: 'x'.repeat(301) })).status).toBe(400);
    const ok = await stay(app, l.id, USER_B, { ...nights, guests: 4, message: '<b>Salut</b>' });
    expect(ok.status).toBe(201);
    expect((await ok.json()).message).toBe('Salut');
  });
  it('[T2025] annonce clôturée : 409 ; covoiturage : 409', async () => {
    const { app } = setup();
    const l = await newHome(app);
    const c = await newHome(app, { kind: 'carpool', mode: 'offer', city: 'Paris', date_from: '2027-03-10', seats: 2 });
    expect((await stay(app, c.id, USER_B, nights)).status).toBe(409);
    await call(app, 'PATCH', `/listings/${l.id}`, USER_A, { status: 'closed' });
    const res = await stay(app, l.id, USER_B, nights);
    expect(res.status).toBe(409);
    expect((await res.json()).error.code).toBe('LISTING_CLOSED');
  });
  it('[T2026] une seule candidature ouverte ; une nouvelle est possible après refus ou retrait', async () => {
    const { app } = setup();
    const l = await newHome(app);
    const first = await (await stay(app, l.id, USER_B, nights)).json();
    const dup = await stay(app, l.id, USER_B, nights);
    expect([dup.status, (await dup.json()).error.code]).toEqual([409, 'ALREADY_REQUESTED']);
    await call(app, 'POST', `/stay-requests/${first.id}/decline`, USER_A);
    const second = await (await stay(app, l.id, USER_B, nights)).json();
    expect(second.id).not.toBe(first.id);
    expect((await call(app, 'DELETE', `/stay-requests/${second.id}`, USER_B)).status).toBe(204);
    expect((await stay(app, l.id, USER_B, nights)).status).toBe(201);
  });
  it('[T2027] capacité par nuit : refus si une nuit dépasse, accord sur les nuits libres', async () => {
    const { app } = setup();
    const l = await newHome(app);
    const c = await (await stay(app, l.id, USER_C, { arrive: '2027-03-10', depart: '2027-03-12', guests: 3 })).json();
    await call(app, 'POST', `/stay-requests/${c.id}/accept`, USER_A);
    const full = await stay(app, l.id, USER_B, { arrive: '2027-03-11', depart: '2027-03-13', guests: 2 });
    expect([full.status, (await full.json()).error.code]).toEqual([409, 'LISTING_FULL']);
    expect((await stay(app, l.id, USER_B, { arrive: '2027-03-11', depart: '2027-03-13', guests: 1 })).status).toBe(201);
    expect((await stay(app, l.id, USER_D, { arrive: '2027-03-12', depart: '2027-03-13', guests: 4 })).status).toBe(201);
  });
});

describe('validation, refus, retrait', () => {
  it('[T2030] l’auteur valide : la candidature devient acceptée et l’invité apparaît', async () => {
    const { app } = setup();
    const l = await newHome(app);
    const r = await (await stay(app, l.id, USER_B, nights)).json();
    const res = await call(app, 'POST', `/stay-requests/${r.id}/accept`, USER_A);
    expect([res.status, (await res.json()).status]).toEqual([200, 'accepted']);
    const d = await detail(app, l.id, USER_A);
    expect(d.stay.guests).toEqual([expect.objectContaining({ request_id: r.id, user_id: USER_B, name: 'bob', arrive: '2027-03-10', depart: '2027-03-12', guests: 2, nights: 2, total_cents: 8000 })]);
    expect(d.stay.requests).toEqual([]);
  });
  it('[T2031] droits et états : tiers 403, candidat 403, déjà traitée 409, annonce clôturée 409, inconnue 404, sans jeton 401', async () => {
    const { app } = setup();
    const l = await newHome(app);
    const r = await (await stay(app, l.id, USER_B, nights)).json();
    expect((await call(app, 'POST', `/stay-requests/${r.id}/accept`, undefined)).status).toBe(401);
    expect((await call(app, 'POST', `/stay-requests/${r.id}/accept`, USER_C)).status).toBe(403);
    expect((await call(app, 'POST', `/stay-requests/${r.id}/accept`, USER_B)).status).toBe(403);
    expect((await call(app, 'POST', `/stay-requests/0a000000-0000-4000-8000-0000000000aa/accept`, USER_A)).status).toBe(404);
    expect((await call(app, 'POST', `/stay-requests/${r.id}/accept`, USER_A)).status).toBe(200);
    const again = await call(app, 'POST', `/stay-requests/${r.id}/accept`, USER_A);
    expect([again.status, (await again.json()).error.code]).toEqual([409, 'ALREADY_HANDLED']);
    const r2 = await (await stay(app, l.id, USER_C, { arrive: '2027-03-12', depart: '2027-03-13', guests: 1 })).json();
    await call(app, 'PATCH', `/listings/${l.id}`, USER_A, { status: 'closed' });
    const closed = await call(app, 'POST', `/stay-requests/${r2.id}/accept`, USER_A);
    expect([closed.status, (await closed.json()).error.code]).toEqual([409, 'LISTING_CLOSED']);
  });
  it('[T2032] capacité revérifiée à la validation', async () => {
    const { app } = setup();
    const l = await newHome(app);
    const b = await (await stay(app, l.id, USER_B, { arrive: '2027-03-10', depart: '2027-03-12', guests: 3 })).json();
    const c = await (await stay(app, l.id, USER_C, { arrive: '2027-03-11', depart: '2027-03-13', guests: 2 })).json();
    expect((await call(app, 'POST', `/stay-requests/${b.id}/accept`, USER_A)).status).toBe(200);
    const res = await call(app, 'POST', `/stay-requests/${c.id}/accept`, USER_A);
    expect([res.status, (await res.json()).error.code]).toEqual([409, 'LISTING_FULL']);
  });
  it('[T2033] refuser (auteur) ; retirer (candidat) ; droits et états', async () => {
    const { app } = setup();
    const l = await newHome(app);
    const r = await (await stay(app, l.id, USER_B, nights)).json();
    expect((await call(app, 'POST', `/stay-requests/${r.id}/decline`, USER_C)).status).toBe(403);
    expect((await call(app, 'DELETE', `/stay-requests/${r.id}`, USER_C)).status).toBe(403);
    expect((await call(app, 'DELETE', `/stay-requests/${r.id}`, USER_A)).status).toBe(403);
    expect(await (await call(app, 'POST', `/stay-requests/${r.id}/decline`, USER_A)).json()).toMatchObject({ status: 'declined' });
    expect((await call(app, 'DELETE', `/stay-requests/${r.id}`, USER_B)).status).toBe(409);
    const r2 = await (await stay(app, l.id, USER_B, nights)).json();
    await call(app, 'POST', `/stay-requests/${r2.id}/accept`, USER_A);
    expect((await call(app, 'DELETE', `/stay-requests/${r2.id}`, USER_B)).status).toBe(409);
  });
});

describe('fiche de l’annonce', () => {
  it('[T2034] total du séjour : prix × nuits × couchages ; prix vide → null ; gratuit → 0', async () => {
    const { app } = setup();
    const free = await newHome(app, { ...home, price_cents: 0 });
    const { price_cents: _p, ...sansPrix } = home;
    const tbd = await newHome(app, sansPrix);
    for (const [l, expected] of [[free, 0], [tbd, null]] as const) {
      const r = await (await stay(app, l.id, USER_B, nights)).json();
      await call(app, 'POST', `/stay-requests/${r.id}/accept`, USER_A);
      expect((await detail(app, l.id, USER_B)).stay.guests[0].total_cents).toBe(expected);
    }
  });
  it('[T2035] candidatures en attente : toutes pour l’auteur, la sienne seulement pour un candidat', async () => {
    const { app } = setup();
    const l = await newHome(app);
    await stay(app, l.id, USER_B, nights);
    await stay(app, l.id, USER_C, nights);
    const asA = await detail(app, l.id, USER_A);
    expect(asA.stay.requests.map((r: { user_id: string }) => r.user_id).sort()).toEqual([USER_B, USER_C].sort());
    expect((await detail(app, l.id, USER_B)).stay.requests.map((r: { user_id: string }) => r.user_id)).toEqual([USER_B]);
    expect((await detail(app, l.id, USER_D)).stay.requests).toEqual([]);
    expect(asA.requests).toEqual([]);
    expect(asA.passengers).toEqual([]);
  });
  it('[T2036] « complet » seulement si toutes les nuits sont prises', async () => {
    const { app } = setup();
    const l = await newHome(app, { ...home, seats: 2 });
    expect((await detail(app, l.id, USER_B)).stay.full).toBe(false);
    const part = await (await stay(app, l.id, USER_B, { arrive: '2027-03-09', depart: '2027-03-12', guests: 2 })).json();
    await call(app, 'POST', `/stay-requests/${part.id}/accept`, USER_A);
    expect((await detail(app, l.id, USER_A)).stay.full).toBe(false);
    const rest = await (await stay(app, l.id, USER_C, { arrive: '2027-03-12', depart: '2027-03-13', guests: 2 })).json();
    await call(app, 'POST', `/stay-requests/${rest.id}/accept`, USER_A);
    expect((await detail(app, l.id, USER_A)).stay.full).toBe(true);
  });
  it('[T2037] cartes des membres : auteur, invités et candidats avec avatar', async () => {
    const { app } = setup();
    const l = await newHome(app);
    const c = await (await stay(app, l.id, USER_C, nights)).json();
    await call(app, 'POST', `/stay-requests/${c.id}/accept`, USER_A);
    await stay(app, l.id, USER_B, { arrive: '2027-03-12', depart: '2027-03-13', guests: 1 });
    const d = await detail(app, l.id, USER_A);
    expect(Object.keys(d.members).sort()).toEqual([USER_A, USER_B, USER_C].sort());
    expect(d.members[USER_C]).toEqual({ name: 'Carole', avatar_url: expect.stringContaining('/avatars/') });
    expect(d.stay.address).toBe(ADDRESS);
    expect((await detail(app, (await newHome(app, { kind: 'carpool', mode: 'offer', city: 'Paris', date_from: '2027-03-10', seats: 2 })).id, USER_B)).stay).toBeNull();
  });
});

describe('historique', () => {
  it('[T2040] mes candidatures : la candidature d’hébergement apparaît', async () => {
    const { app } = setup();
    const l = await newHome(app);
    await stay(app, l.id, USER_B, nights);
    const body = await (await call(app, 'GET', '/me/history/candidatures', USER_B)).json();
    expect(body.items).toHaveLength(1);
    expect(body.items[0]).toMatchObject({ listing: { id: l.id, kind: 'housing' }, request: { status: 'pending', city: 'Lyon 3e' } });
  });
  it('[T2041] mes trajets passés : séjour validé d’un tournoi terminé, rôle hébergeur / invité', async () => {
    const { app } = setup(() => new Date('2027-04-01T12:00:00Z'));
    const l = await newHome(app);
    const r = await (await stay(app, l.id, USER_B, nights)).json();
    await stay(app, l.id, USER_C, { arrive: '2027-03-12', depart: '2027-03-13', guests: 1 });
    await call(app, 'POST', `/stay-requests/${r.id}/accept`, USER_A);
    const roles = async (u: string) => (await (await call(app, 'GET', '/me/history/trajets', u)).json()).items.map((i: { role: string }) => i.role);
    expect([await roles(USER_A), await roles(USER_B), await roles(USER_C)]).toEqual([['author'], ['passenger'], []]);
  });
});

describe('dépôt Supabase (base simulée)', () => {
  function fakeDb(plan: Record<string, { data?: unknown; error?: unknown }> = {}) {
    const log: { table: string; op: string; arg?: unknown }[] = [];
    const answer = (table: string, op: string) => plan[`${table}.${op}`] ?? { data: null, error: null };
    const from = (table: string) => {
      let op = 'select';
      const chain: Record<string, unknown> = {
        insert: (a: unknown) => { op = 'insert'; log.push({ table, op, arg: a }); return chain; },
        delete: () => { op = 'delete'; log.push({ table, op }); return chain; },
        select: () => chain,
        eq: (c: string, v: unknown) => { log.push({ table, op: 'eq', arg: [c, v] }); return chain; },
        single: async () => answer(table, op),
        maybeSingle: async () => answer(table, op),
        then: (res: (v: unknown) => unknown) => res(answer(table, op)),
      };
      return chain;
    };
    const rpc = async (name: string, args: unknown) => { log.push({ table: 'rpc', op: name, arg: args }); return plan[`rpc.${name}`] ?? { data: null, error: null }; };
    return { log, client: { from, rpc } as unknown as SupabaseClient };
  }
  const row = { id: 'L1', user_id: USER_A };
  const listing = { user_id: USER_A, event_id: 'e', kind: 'housing' } as never;

  it('[T2045] annonce puis adresse ; annonce supprimée si l’adresse échoue', async () => {
    const ok = fakeDb({ 'listings.insert': { data: row } });
    await new SupabaseListingRepository(ok.client).create(listing, ADDRESS);
    expect(ok.log.filter((l) => l.op === 'insert').map((l) => l.table)).toEqual(['listings', 'listing_addresses']);
    expect(ok.log.find((l) => l.table === 'listing_addresses')?.arg).toEqual({ listing_id: 'L1', address: ADDRESS });

    const ko = fakeDb({ 'listings.insert': { data: row }, 'listing_addresses.insert': { error: { message: 'boom' } } });
    await expect(new SupabaseListingRepository(ko.client).create(listing, ADDRESS)).rejects.toBeDefined();
    expect(ko.log).toContainEqual({ table: 'listings', op: 'delete' });
    expect(ko.log).toContainEqual({ table: 'listings', op: 'eq', arg: ['id', 'L1'] });

    const carpool = fakeDb({ 'listings.insert': { data: row } });
    await new SupabaseListingRepository(carpool.client).create(listing);
    expect(carpool.log.some((l) => l.table === 'listing_addresses')).toBe(false);
  });
  it('[T2046] erreurs SQL : validation sans place ou déjà traitée → 409 ; droits → 403 ; doublon → 409', async () => {
    const accept = (code: string) => new SupabaseListingRepository(fakeDb({ 'rpc.accept_stay_request': { error: { code } } }).client).acceptStay('r1');
    await expect(accept('55000')).rejects.toMatchObject({ status: 409 });
    await expect(accept('42501')).rejects.toMatchObject({ status: 403 });
    await expect(accept('XX000')).rejects.toBeDefined();
    const dup = new SupabaseListingRepository(fakeDb({ 'stay_requests.insert': { error: { code: '23505' } } }).client);
    await expect(dup.addStay({ listing_id: 'L1', user_id: USER_B, arrive: '2027-03-10', depart: '2027-03-12', guests: 1, message: null })).rejects.toMatchObject({ status: 409, code: 'ALREADY_REQUESTED' });
    expect(await new SupabaseListingRepository(fakeDb({ 'listing_addresses.select': { data: { address: ADDRESS } } }).client).getAddress('L1')).toBe(ADDRESS);
    expect(await new SupabaseListingRepository(fakeDb().client).getAddress('L1')).toBeNull();
  });
});

describe('ville et quartier (E3h2)', () => {
  it('[T2050] quartier facultatif, ville obligatoire : hébergement et covoiturage', async () => {
    const { app } = setup();
    const h = await call(app, 'POST', url, USER_A, { ...home, city: 'Lyon', district: 'Part-Dieu' });
    expect(h.status).toBe(201);
    expect(await h.json()).toMatchObject({ city: 'Lyon', district: 'Part-Dieu' });
    const noDistrict = await (await call(app, 'POST', url, USER_A, home)).json();
    expect(noDistrict.district).toBeNull();
    const c = await call(app, 'POST', url, USER_A, { kind: 'carpool', mode: 'offer', city: 'Dijon', district: 'Toison d’Or', date_from: '2027-03-10', seats: 3 });
    expect([c.status, (await c.json()).district]).toEqual([201, 'Toison d’Or']);
    expect((await call(app, 'POST', url, USER_A, { ...home, city: '' })).status).toBe(400);
    expect((await call(app, 'POST', url, USER_A, { ...home, district: 'x'.repeat(81) })).status).toBe(400);
  });
  it('[T2051] quartier nettoyé des balises, vide → null', async () => {
    const { app } = setup();
    const a = await (await call(app, 'POST', url, USER_A, { ...home, district: '<b>Croix-Rousse</b>' })).json();
    expect(a.district).toBe('Croix-Rousse');
    const b = await (await call(app, 'POST', url, USER_A, { ...home, district: '  ' })).json();
    expect(b.district).toBeNull();
  });
});

describe('prix total du séjour réservé (E3h2)', () => {
  it('[T2052] total visible de l’hébergeur et de l’invité validé seulement', async () => {
    const { app } = setup();
    const l = await newHome(app);
    const rb = await (await stay(app, l.id, USER_B, nights)).json();
    const rd = await (await stay(app, l.id, USER_D, { arrive: '2027-03-12', depart: '2027-03-13', guests: 1 })).json();
    await call(app, 'POST', `/stay-requests/${rb.id}/accept`, USER_A);
    await call(app, 'POST', `/stay-requests/${rd.id}/accept`, USER_A);
    const totals = async (as: string) => Object.fromEntries((await detail(app, l.id, as)).stay.guests.map((g: { user_id: string; total_cents: number | null }) => [g.user_id, g.total_cents]));
    expect(await totals(USER_A)).toEqual({ [USER_B]: 8000, [USER_D]: 2000 });
    expect(await totals(USER_B)).toEqual({ [USER_B]: 8000, [USER_D]: null });
    expect(await totals(USER_C)).toEqual({ [USER_B]: null, [USER_D]: null });
  });
  it('[T2053] candidat en attente : pas de total, le prix par nuit reste visible', async () => {
    const { app } = setup();
    const l = await newHome(app);
    await stay(app, l.id, USER_B, nights);
    const d = await detail(app, l.id, USER_B);
    expect(d.stay.guests).toEqual([]);
    expect(d.listing.price_cents).toBe(2000);
  });
});
