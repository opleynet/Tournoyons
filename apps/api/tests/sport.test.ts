import { describe, expect, it } from 'vitest';
import { USER_A, call, ev, makeApp, seedProfiles } from './helpers';
import { InMemoryEventRepository } from './inMemoryEventRepository';
import { InMemoryProfileRepository } from './inMemoryProfileRepository';
import { InMemoryListingRepository } from './inMemoryListingRepository';

const CHESS = ev({ id: '0e000000-0000-4000-8000-0000000000c1', name: 'Open d’échecs', city: 'Lyon', start_date: '2027-03-10', end_date: '2027-03-12' });
const POKER = ev({ id: '0e000000-0000-4000-8000-0000000000c2', name: 'Main event poker', sport: 'poker', city: 'Paris', start_date: '2027-03-10', end_date: '2027-03-12' });

function setup() {
  const events = new InMemoryEventRepository([CHESS, POKER]);
  const profiles = new InMemoryProfileRepository(seedProfiles());
  const listings = new InMemoryListingRepository(profiles, events);
  return makeApp(events, profiles, undefined, undefined, undefined, undefined, listings);
}
const offer = { kind: 'carpool', mode: 'offer', city: 'Dijon', date_from: '2027-03-10', seats: 3 };
const names = async (app: ReturnType<typeof setup>['app'], path: string) => (await (await call(app, 'GET', path, USER_A)).json()).items.map((i: { event?: { name: string }; name?: string }) => i.event?.name ?? i.name);

describe('sport : tournois et annonces', () => {
  it('[T2080] le poker est un sport de tournoi : recherche de tournois filtrée par sport (échecs par défaut)', async () => {
    const { app } = setup();
    expect(await names(app, '/events/search')).toEqual(['Open d’échecs']);
    expect(await names(app, '/events/search?sport=poker')).toEqual(['Main event poker']);
    expect((await call(app, 'GET', '/events/search?sport=golf', USER_A)).status).toBe(400);
  });
  it('[T2081] recherche d’annonces filtrée par le sport du tournoi (échecs par défaut)', async () => {
    const { app } = setup();
    await call(app, 'POST', `/events/${CHESS.id}/listings`, USER_A, offer);
    await call(app, 'POST', `/events/${POKER.id}/listings`, USER_A, offer);
    expect(await names(app, '/listings?kind=carpool')).toEqual(['Open d’échecs']);
    expect(await names(app, '/listings?kind=carpool&sport=chess')).toEqual(['Open d’échecs']);
    expect(await names(app, '/listings?kind=carpool&sport=poker')).toEqual(['Main event poker']);
    expect((await call(app, 'GET', '/listings?kind=carpool&sport=golf', USER_A)).status).toBe(400);
  });
});
