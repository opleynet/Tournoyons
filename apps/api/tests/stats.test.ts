import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { StatsService } from '../src/services/statsService';
import { InMemoryEventRepository } from './inMemoryEventRepository';
import { InMemoryProfileRepository } from './inMemoryProfileRepository';
import { EventService } from '../src/services/eventService';
import { ProfileService } from '../src/services/profileService';
import { ISSUER, USER_A, call, ev, jwks, seedProfiles } from './helpers';
import { createJwtVerifier } from '../src/middlewares/auth';
import type { StatsRepository } from '../src/types';

const TODAY = new Date('2027-03-10T12:00:00Z');

function build(rows = [] as ReturnType<typeof ev>[], statsRepo?: StatsRepository) {
  const repo = new InMemoryEventRepository(rows);
  const app = createApp({
    eventService: new EventService(repo),
    profileService: new ProfileService(new InMemoryProfileRepository(seedProfiles())),
    statsService: new StatsService(statsRepo ?? repo, () => TODAY),
    cityService: { search: async () => [] },
    verifyToken: createJwtVerifier(jwks, ISSUER),
  });
  return app;
}
const sport = (body: any, s: string) => body.sports.find((x: any) => x.sport === s);

describe('GET /stats', () => {
  it('[T300] public : 200 avec sports, totals et generatedAt', async () => {
    const res = await call(build(), 'GET', '/stats');
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(Array.isArray(body.sports)).toBe(true);
    expect(body.totals).toBeDefined();
    expect(Number.isNaN(Date.parse(body.generatedAt))).toBe(false);
  });

  it('[T301] aucun événement : trois sports, dans l’ordre, à zéro', async () => {
    const body = await (await call(build(), 'GET', '/stats')).json();
    expect(body.sports.map((s: any) => s.sport)).toEqual(['chess', 'table_tennis', 'badminton']);
    expect(body.sports.map((s: any) => s.tournaments)).toEqual([0, 0, 0]);
  });

  it('[T302] compte les publiés à venir, par sport', async () => {
    const rows = [ev(), ev(), ev({ sport: 'table_tennis' })];
    const body = await (await call(build(rows), 'GET', '/stats')).json();
    expect(sport(body, 'chess').tournaments).toBe(2);
    expect(sport(body, 'table_tennis').tournaments).toBe(1);
    expect(sport(body, 'badminton').tournaments).toBe(0);
  });

  it('[T303] ignore les événements en attente ou refusés', async () => {
    const rows = [ev(), ev({ status: 'pending' }), ev({ status: 'rejected' })];
    expect(sport(await (await call(build(rows), 'GET', '/stats')).json(), 'chess').tournaments).toBe(1);
  });

  it('[T304] ignore les événements terminés', async () => {
    const rows = [ev({ start_date: '2027-03-01', end_date: '2027-03-09' }), ev()];
    expect(sport(await (await call(build(rows), 'GET', '/stats')).json(), 'chess').tournaments).toBe(1);
  });

  it('[T305] un événement qui se termine aujourd’hui est compté', async () => {
    const rows = [ev({ start_date: '2027-03-08', end_date: '2027-03-10' })];
    expect(sport(await (await call(build(rows), 'GET', '/stats')).json(), 'chess').tournaments).toBe(1);
  });

  it('[T306] les événements en attente de l’appelant ne sont pas comptés', async () => {
    const rows = [ev({ status: 'pending', created_by: USER_A })];
    const body = await (await call(build(rows), 'GET', '/stats', USER_A)).json();
    expect(sport(body, 'chess').tournaments).toBe(0);
  });

  it('[T307] les modules pas encore livrés valent null', async () => {
    const body = await (await call(build([ev()]), 'GET', '/stats')).json();
    for (const s of body.sports) {
      expect([s.carpools, s.housing, s.forum, s.market]).toEqual([null, null, null, null]);
    }
  });

  it('[T308] totaux : somme des tournois, modules absents à null', async () => {
    const rows = [ev(), ev({ sport: 'badminton' }), ev({ sport: 'table_tennis' })];
    const { totals } = await (await call(build(rows), 'GET', '/stats')).json();
    expect(totals).toEqual({ tournaments: 3, carpools: null, housing: null, forum: null, market: null });
  });

  it('[T309] réponse mise en cache 60 secondes', async () => {
    const res = await call(build(), 'GET', '/stats');
    expect(res.headers.get('cache-control')).toBe('public, max-age=60');
  });

  it('[T310] aucune donnée personnelle dans la réponse', async () => {
    const text = JSON.stringify(await (await call(build([ev({ created_by: USER_A })]), 'GET', '/stats')).json());
    expect(text).not.toContain(USER_A);
    expect(text).not.toMatch(/@|email|created_by/);
  });

  it('[T311] erreur du dépôt : 500 générique sans détail', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const failing: StatsRepository = { countPublishedBySport: async () => { throw new Error('secret db detail'); } };
    const res = await call(build([], failing), 'GET', '/stats');
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error.code).toBe('INTERNAL_ERROR');
    expect(JSON.stringify(body)).not.toContain('secret');
  });
});
