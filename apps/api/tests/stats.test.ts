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

  it('[T302] total = à venir + passés (publiés, tous sports)', async () => {
    const rows = [ev(), ev(), ev({ sport: 'table_tennis' }), ev({ start_date: '2027-03-01', end_date: '2027-03-09' })];
    expect((await get(build(rows))).tournaments).toEqual({ total: 4, upcoming: 3, past: 1 });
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
    expect([body.carpools, body.housing, body.forum, body.market]).toEqual([0, 0, null, null]);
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

  it('[T312] annonces actives de covoiturage et d’hébergement comptées (clôturées exclues)', async () => {
    const profiles = new InMemoryProfileRepository(seedProfiles());
    const listings = new InMemoryListingRepository(profiles);
    const base = { event_id: 'e', user_id: USER_A, mode: 'offer' as const, city: 'Lyon', stops: [] as string[], km_cost_cents: 15, legs_km: null, date_from: '2027-03-10', date_to: null, depart_time: null, seats: 2, price_cents: null, description: null, status: 'active' as const };
    await listings.create({ ...base, kind: 'carpool' });
    await listings.create({ ...base, kind: 'carpool' });
    await listings.create({ ...base, kind: 'carpool', status: 'closed' });
    await listings.create({ ...base, kind: 'housing', date_to: '2027-03-12' });
    const body = await get(build([], { listings, profiles: seedProfiles() }));
    expect([body.carpools, body.housing]).toEqual([2, 1]);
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
});
