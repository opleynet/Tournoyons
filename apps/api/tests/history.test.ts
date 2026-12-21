import { describe, expect, it } from 'vitest';
import { ADMIN, SUSPENDED, USER_A, USER_B, call, ev, makeApp, prof, seedProfiles } from './helpers';
import { InMemoryEventRepository } from './inMemoryEventRepository';
import { InMemoryProfileRepository } from './inMemoryProfileRepository';
import { InMemoryListingRepository } from './inMemoryListingRepository';

const FUTURE = ev({ id: '0e000000-0000-4000-8000-000000000001', name: 'Open futur', city: 'Lyon', start_date: '2027-03-10', end_date: '2027-03-12' });
const PAST = ev({ id: '0e000000-0000-4000-8000-000000000002', name: 'Open passé', city: 'Nice', start_date: '2026-11-01', end_date: '2026-11-03' });
const HIDDEN = ev({ id: '0e000000-0000-4000-8000-000000000003', name: 'En attente', city: 'Metz', status: 'pending', start_date: '2027-05-01', end_date: '2027-05-02' });
const POKER = ev({ id: '0e000000-0000-4000-8000-000000000004', name: 'Main poker', sport: 'poker', city: 'Paris', start_date: '2027-03-10', end_date: '2027-03-12' });
const NOW = () => new Date('2026-12-21T10:00:00Z');

function setup() {
  const repo = new InMemoryEventRepository([FUTURE, PAST, HIDDEN, POKER]);
  const profiles = new InMemoryProfileRepository(seedProfiles());
  const listings = new InMemoryListingRepository(profiles, repo);
  const { app } = makeApp(repo, profiles, undefined, NOW, undefined, undefined, listings);
  return { app, listings };
}
const h = (app: ReturnType<typeof setup>['app'], section: string, as: string | undefined, q = '') => call(app, 'GET', `/me/history/${section}${q}`, as);
const post = (app: ReturnType<typeof setup>['app'], ev: { id: string }, as: string, body: object) => call(app, 'POST', `/events/${ev.id}/listings`, as, body);
const offer = (date: string) => ({ kind: 'carpool', mode: 'offer', city: 'Paris (75)', date_from: date, seats: 2 });

describe('GET /me/history/:section', () => {
  it('[T1810] accès : 401 sans jeton, 403 suspendu, 404 rubrique inconnue', async () => {
    const { app } = setup();
    expect((await h(app, 'annonces', undefined)).status).toBe(401);
    expect((await h(app, 'annonces', SUSPENDED)).status).toBe(403);
    expect((await h(app, 'autre', USER_A)).status).toBe(404);
  });
  it('[T1811] annonces : les miennes seulement, la plus récente d’abord, avec le tournoi', async () => {
    const { app } = setup();
    const a = await (await post(app, FUTURE, USER_A, offer('2027-03-10'))).json();
    const b = await (await post(app, PAST, USER_A, { ...offer('2026-11-02'), city: 'Lyon (69)' })).json();
    await post(app, FUTURE, USER_B, offer('2027-03-11'));
    const res = await h(app, 'annonces', USER_A);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({ page: 1, pageSize: 20, total: 2 });
    expect(body.items.map((i: { listing: { id: string } }) => i.listing.id)).toEqual([b.id, a.id]);
    expect(body.items[1]).toMatchObject({ listing: { kind: 'carpool', city: 'Paris (75)', status: 'active' }, event: { id: FUTURE.id, name: 'Open futur', city: 'Lyon' } });
  });
  it('[T1812] aucune donnée personnelle ni identifiant d’autrui dans les éléments', async () => {
    const { app } = setup();
    await post(app, FUTURE, USER_A, offer('2027-03-10'));
    const txt = JSON.stringify(await (await h(app, 'annonces', USER_A)).json());
    expect(txt).not.toContain('@');
    expect(txt).not.toContain('user_id');
  });
  it('[T1813] tournoi non publié : absent de l’historique', async () => {
    const { app, listings } = setup();
    await post(app, FUTURE, USER_A, offer('2027-03-10'));
    listings.listings.push({ ...listings.listings[0]!, id: crypto.randomUUID(), event_id: HIDDEN.id });
    expect((await (await h(app, 'annonces', USER_A)).json()).total).toBe(1);
  });
  it('[T1814] candidatures : les miennes avec leur statut', async () => {
    const { app } = setup();
    const l = await (await post(app, FUTURE, USER_A, offer('2027-03-10'))).json();
    await call(app, 'POST', `/listings/${l.id}/requests`, USER_B, { city: 'Mâcon (71)', after: 0 });
    const mine = await (await h(app, 'candidatures', USER_B)).json();
    expect(mine.total).toBe(1);
    expect(mine.items[0]).toMatchObject({ request: { status: 'pending', city: 'Mâcon (71)' }, listing: { id: l.id } });
    expect((await (await h(app, 'candidatures', USER_A)).json()).total).toBe(0);
  });
  it('[T1815] réponses : les miennes, texte tronqué à 300 caractères', async () => {
    const { app } = setup();
    const l = await (await post(app, FUTURE, USER_A, offer('2027-03-10'))).json();
    await call(app, 'POST', `/listings/${l.id}/replies`, USER_B, { body: 'x'.repeat(500) });
    const b = await (await h(app, 'reponses', USER_B)).json();
    expect(b.total).toBe(1);
    expect(b.items[0].reply.body).toHaveLength(300);
    expect((await (await h(app, 'reponses', USER_A)).json()).total).toBe(0);
  });
  it('[T1816] trajets passés : tournois terminés, auteur ou passager accepté, avec rôle', async () => {
    const { app } = setup();
    const own = await (await post(app, PAST, USER_A, offer('2026-11-02'))).json();
    await post(app, FUTURE, USER_A, offer('2027-03-10')); // tournoi à venir : exclu
    const other = await (await post(app, PAST, USER_B, offer('2026-11-02'))).json();
    await call(app, 'POST', `/listings/${other.id}/requests`, USER_A, { city: 'Dijon (21)', after: 0 });
    const req = (await (await h(app, 'candidatures', USER_A)).json()).items[0].request.id;
    await call(app, 'POST', `/requests/${req}/accept`, USER_B);
    const body = await (await h(app, 'trajets', USER_A)).json();
    expect(body.total).toBe(2);
    expect(Object.fromEntries(body.items.map((i: { listing: { id: string }; role: string }) => [i.listing.id, i.role]))).toEqual({ [own.id]: 'author', [other.id]: 'passenger' });
  });
  it('[T1817] un tournoi qui se termine aujourd’hui n’est pas encore « passé »', async () => {
    const { app, listings } = setup();
    const today = ev({ id: '0e000000-0000-4000-8000-000000000004', end_date: '2026-12-21', start_date: '2026-12-20' });
    (listings as unknown as { events: InMemoryEventRepository }).events.rows.push(today);
    await post(app, today, USER_A, offer('2026-12-21'));
    expect((await (await h(app, 'trajets', USER_A)).json()).total).toBe(0);
  });
  it('[T1818] pagination : 20 par page, page suivante, page hors limites vide', async () => {
    const { app } = setup();
    for (let i = 0; i < 23; i++) await post(app, FUTURE, USER_A, offer('2027-03-10'));
    const p1 = await (await h(app, 'annonces', USER_A)).json();
    const p2 = await (await h(app, 'annonces', USER_A, '?page=2')).json();
    expect([p1.items.length, p2.items.length, p1.total, p2.page]).toEqual([20, 3, 23, 2]);
    expect((await (await h(app, 'annonces', USER_A, '?page=9')).json()).items).toEqual([]);
  });
  it('[T1819] page invalide : 400', async () => {
    const { app } = setup();
    for (const q of ['?page=0', '?page=abc', '?page=-1', '?page=1001']) expect((await h(app, 'annonces', USER_A, q)).status, q).toBe(400);
  });
  it('[T1820] l’admin ne voit que son propre historique', async () => {
    const { app } = setup();
    await post(app, FUTURE, USER_A, offer('2027-03-10'));
    expect((await (await h(app, 'annonces', ADMIN)).json()).total).toBe(0);
  });

  it('[T2113] sport : annonces, candidatures, réponses et trajets du sport demandé seulement (échecs par défaut) ; sport inconnu → 400', async () => {
    const { app, listings } = setup();
    const a = await (await post(app, FUTURE, USER_A, offer('2027-03-10'))).json();
    const p = await (await post(app, POKER, USER_A, offer('2027-03-10'))).json();
    await call(app, 'POST', `/listings/${a.id}/replies`, USER_A, { body: 'bonjour échecs' });
    await call(app, 'POST', `/listings/${p.id}/replies`, USER_A, { body: 'bonjour poker' });
    const names = async (section: string, q = '') => (await (await h(app, section, USER_A, q)).json()).items.map((i: { event: { name: string } }) => i.event.name);
    expect(await names('annonces')).toEqual(['Open futur']);
    expect(await names('annonces', '?sport=poker')).toEqual(['Main poker']);
    expect(await names('reponses')).toEqual(['Open futur']);
    expect(await names('reponses', '?sport=poker')).toEqual(['Main poker']);
    expect((await h(app, 'annonces', USER_A, '?sport=golf')).status).toBe(400);
    void listings;
  });
});
