import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { StatsService } from '../src/services/statsService';
import { InMemoryEventRepository } from './inMemoryEventRepository';
import { InMemoryProfileRepository } from './inMemoryProfileRepository';
import { EventService } from '../src/services/eventService';
import { ProfileService } from '../src/services/profileService';
import { ISSUER, USER_A, call, ev, jwks, prof, seedProfiles } from './helpers';
import { createJwtVerifier } from '../src/middlewares/auth';
import { HistoryService } from '../src/services/historyService';
import { InMemoryHistoryRepository } from './inMemoryHistoryRepository';
import { ListingService } from '../src/services/listingService';
import { InMemoryListingRepository } from './inMemoryListingRepository';
import type { EventStatsRepository, ListingStatsRepository, UserStatsRepository } from '../src/types';

const TODAY = new Date('2027-03-10T12:00:00Z');

function build(rows = [] as ReturnType<typeof ev>[], opts: { events?: EventStatsRepository; users?: UserStatsRepository; listings?: ListingStatsRepository; profiles?: ReturnType<typeof prof>[] } = {}) {
  const repo = new InMemoryEventRepository(rows);
  const profiles = new InMemoryProfileRepository(opts.profiles ?? seedProfiles());
  const profileService = new ProfileService(profiles);
  return createApp({
    eventService: new EventService(repo),
    profileService,
    listingService: new ListingService(new InMemoryListingRepository(profiles), repo, profileService),
    historyService: new HistoryService(new InMemoryHistoryRepository(new InMemoryListingRepository(profiles), repo), profileService),
    statsService: new StatsService(opts.events ?? repo, opts.users ?? profiles, () => TODAY, opts.listings ?? new InMemoryListingRepository(profiles)),
    cityService: { search: async () => [] },
    verifyToken: createJwtVerifier(jwks, ISSUER),
  });
}
const get = async (app: ReturnType<typeof build>, as?: string) => (await call(app, 'GET', '/stats', as)).json();

describe('GET /stats', () => {
  it('[T300] public : 200 avec membres, tournois, modules et generatedAt', async () => {
    const res = await call(build(), 'GET', '/stats');
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(Object.keys(body).sort()).toEqual(['carpools', 'forum', 'generatedAt', 'housing', 'market', 'tournaments', 'users']);
    expect(Number.isNaN(Date.parse(body.generatedAt))).toBe(false);
  });

  it('[T301] aucun événement : tournois à zéro', async () => {
    expect((await get(build())).tournaments).toEqual({ total: 0, upcoming: 0, past: 0 });
  });

  it('[T302] total = à venir + passés (publiés) du sport demandé (échecs par défaut)', async () => {
    const rows = [ev(), ev(), ev({ sport: 'table_tennis' }), ev({ start_date: '2027-03-01', end_date: '2027-03-09' })];
    expect((await get(build(rows))).tournaments).toEqual({ total: 3, upcoming: 2, past: 1 });
  });
  it('[T2110] sport demandé : tournois de ce sport seulement ; sport inconnu → 400', async () => {
    const rows = [ev(), ev({ sport: 'poker' }), ev({ sport: 'poker', start_date: '2027-03-01', end_date: '2027-03-09' })];
    const app = build(rows);
    expect((await (await call(app, 'GET', '/stats?sport=poker')).json()).tournaments).toEqual({ total: 2, upcoming: 1, past: 1 });
    expect((await (await call(app, 'GET', '/stats?sport=chess')).json()).tournaments).toEqual({ total: 1, upcoming: 1, past: 0 });
    expect((await call(app, 'GET', '/stats?sport=golf')).status).toBe(400);
  });

  it('[T303] ignore les événements en attente ou refusés', async () => {
    const rows = [ev(), ev({ status: 'pending' }), ev({ status: 'rejected' })];
    expect((await get(build(rows))).tournaments).toEqual({ total: 1, upcoming: 1, past: 0 });
  });

  it('[T304] un événement terminé hier est passé', async () => {
    const rows = [ev({ start_date: '2027-03-01', end_date: '2027-03-09' }), ev()];
    expect((await get(build(rows))).tournaments).toMatchObject({ upcoming: 1, past: 1 });
  });

  it('[T305] un événement qui se termine aujourd’hui est « à venir »', async () => {
    const rows = [ev({ start_date: '2027-03-08', end_date: '2027-03-10' })];
    expect((await get(build(rows))).tournaments).toEqual({ total: 1, upcoming: 1, past: 0 });
  });

  it('[T306] les événements en attente de l’appelant ne sont pas comptés', async () => {
    const rows = [ev({ status: 'pending', created_by: USER_A })];
    expect((await get(build(rows), USER_A)).tournaments.total).toBe(0);
  });

  it('[T307] forum et marché (pas encore livrés) valent null ; covoiturage et logement sont des nombres', async () => {
    const body = await get(build([ev()]));
    expect([body.carpools, body.housing, body.forum, body.market]).toEqual([{ total: 0, ongoing: 0, past: 0 }, { total: 0, ongoing: 0, past: 0 }, null, null]);
  });

  it('[T308] membres : comptes actifs seulement, et nouveaux sur 30 jours', async () => {
    const profiles = [
      prof({ created_at: '2027-03-05T10:00:00.000Z' }),
      prof({ created_at: '2027-02-15T10:00:00.000Z' }),
      prof({ created_at: '2026-06-01T10:00:00.000Z' }),
      prof({ created_at: '2027-03-06T10:00:00.000Z', status: 'suspended' }),
    ];
    expect((await get(build([], { profiles }))).users).toEqual({ total: 3, recent: 2 });
  });

  it('[T309] réponse mise en cache 15 secondes', async () => {
    const res = await call(build(), 'GET', '/stats');
    expect(res.headers.get('cache-control')).toBe('public, max-age=15');
  });

  it('[T312] covoiturages en cours (tournoi pas fini, clôturés compris) et passés (tournoi terminé) ; hébergements actifs', async () => {
    const future = ev({ id: '0e000000-0000-4000-8000-0000000000f1', start_date: '2027-03-12', end_date: '2027-03-14' });
    const past = ev({ id: '0e000000-0000-4000-8000-0000000000f2', start_date: '2027-02-27', end_date: '2027-03-01' });
    const today = ev({ id: '0e000000-0000-4000-8000-0000000000f3', start_date: '2027-03-09', end_date: '2027-03-10' });
    const pending = ev({ id: '0e000000-0000-4000-8000-0000000000f4', status: 'pending', end_date: '2027-03-01' });
    const events = new InMemoryEventRepository([future, past, today, pending]);
    const profiles = new InMemoryProfileRepository(seedProfiles());
    const listings = new InMemoryListingRepository(profiles, events);
    const base = { user_id: USER_A, mode: 'offer' as const, city: 'Lyon', district: null, stops: [] as string[], km_cost_cents: 15, legs_km: null, car_model: null, car_type: null, smoking_allowed: null, bedrooms: null, beds: null, area_m2: null, photos: [] as string[], date_from: '2027-03-10', date_to: null, depart_time: null, seats: 2, price_cents: null, description: null, status: 'active' as const };
    const add = (event: { id: string }, o: object = {}) => listings.create({ ...base, event_id: event.id, kind: 'carpool', ...o });
    await add(future); await add(future); await add(future, { status: 'closed' }); // en cours : 3 (un covoiturage clôturé, ex. voiture pleine, a toujours lieu)
    await add(today);                                                               // finit aujourd'hui : en cours
    await add(past); await add(past, { status: 'closed' });                          // passés : 2 (clôturé compris)
    await add(pending);                                                              // tournoi non publié : ignoré
    const home = (event: { id: string }, o: object = {}) => listings.create({ ...base, event_id: event.id, kind: 'housing', date_to: '2027-03-12', ...o });
    await home(future); await home(future, { status: 'closed' }); await home(past); await home(pending); // en cours : ouvert + tournoi pas fini ; passés : clôturé ou tournoi fini
    const body = await get(build([], { listings, events, profiles: seedProfiles() }));
    expect(body.carpools).toEqual({ total: 6, ongoing: 4, past: 2 });
    expect(body.housing).toEqual({ total: 3, ongoing: 1, past: 2 });
  });

  it('[T313] compteur d’annonces en panne : la page d’accueil reste servie (valeurs null)', async () => {
    const failing: ListingStatsRepository = { listingTotals: async () => { throw new Error('boom'); } };
    const res = await call(build([], { listings: failing }), 'GET', '/stats');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect([body.carpools, body.housing]).toEqual([null, null]);
    expect(body.users.total).toBeGreaterThan(0);
  });

  it('[T310] aucune donnée personnelle dans la réponse', async () => {
    const text = JSON.stringify(await get(build([ev({ created_by: USER_A })])));
    expect(text).not.toContain(USER_A);
    expect(text).not.toMatch(/@|email|created_by|username/);
  });

  it('[T311] erreur du dépôt : 500 générique sans détail', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const failing: EventStatsRepository = { eventTotals: async () => { throw new Error('secret db detail'); } };
    const res = await call(build([], { events: failing }), 'GET', '/stats');
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error.code).toBe('INTERNAL_ERROR');
    expect(JSON.stringify(body)).not.toContain('secret');
  });

  it('[T312] erreur du dépôt des membres : 500 générique', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const failing: UserStatsRepository = { userTotals: async () => { throw new Error('secret'); } };
    expect((await call(build([], { users: failing }), 'GET', '/stats')).status).toBe(500);
  });

  it('[T2111] annonces comptées selon le sport du tournoi ; membres : global', async () => {
    const chess = ev({ id: '0e000000-0000-4000-8000-0000000000f1', start_date: '2027-03-12', end_date: '2027-03-14' });
    const poker = ev({ id: '0e000000-0000-4000-8000-0000000000f2', sport: 'poker', start_date: '2027-03-12', end_date: '2027-03-14' });
    const events = new InMemoryEventRepository([chess, poker]);
    const profiles = new InMemoryProfileRepository(seedProfiles());
    const listings = new InMemoryListingRepository(profiles, events);
    const base = { user_id: USER_A, mode: 'offer' as const, city: 'Lyon', district: null, stops: [] as string[], km_cost_cents: 15, legs_km: null, car_model: null, car_type: null, smoking_allowed: null, bedrooms: null, beds: null, area_m2: null, photos: [] as string[], date_from: '2027-03-12', date_to: null, depart_time: null, seats: 2, price_cents: null, description: null, status: 'active' as const };
    await listings.create({ ...base, event_id: chess.id, kind: 'carpool' });
    await listings.create({ ...base, event_id: poker.id, kind: 'carpool' });
    await listings.create({ ...base, event_id: poker.id, kind: 'carpool' });
    const app = build([chess, poker], { listings, events: events, profiles: seedProfiles() });
    expect((await call(app, 'GET', '/stats')).status).toBe(200);
    expect((await (await call(app, 'GET', '/stats')).json()).carpools).toMatchObject({ ongoing: 1 });
    const poke = await (await call(app, 'GET', '/stats?sport=poker')).json();
    expect(poke.carpools).toMatchObject({ ongoing: 2 });
    expect(poke.users.total).toBe((await (await call(app, 'GET', '/stats')).json()).users.total);
  });
});
