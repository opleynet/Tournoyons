import { describe, expect, it, vi } from 'vitest';
import { ADMIN, SUSPENDED, USER_A, USER_B, call, ev, makeApp, prof, seedProfiles } from './helpers';
import { InMemoryEventRepository } from './inMemoryEventRepository';
import { InMemoryProfileRepository } from './inMemoryProfileRepository';
import { InMemoryListingRepository } from './inMemoryListingRepository';

const EVENT = ev({ id: '0e000000-0000-4000-8000-000000000001', city: 'Lyon', department: '69', start_date: '2027-03-10', end_date: '2027-03-12' });
const USER_C = '66666666-6666-4666-8666-666666666666';
const url = `/events/${EVENT.id}/listings`;
const offer = { kind: 'carpool', mode: 'offer', city: 'Paris (75)', stops: ['Dijon (21)'], date_from: '2027-03-10', seats: 2, km_cost_cents: 15 };

function setup(legs: number[] | null | ((l: string[]) => number[] | null) = (l) => l.slice(1).map(() => 100)) {
  const repo = new InMemoryEventRepository([EVENT]);
  const profiles = new InMemoryProfileRepository([...seedProfiles(), prof({ id: USER_C, username: 'carole', display_name: 'Carole', avatar_url: 'https://x.supabase.co/storage/v1/object/public/avatars/a/b.jpg' })]);
  const listings = new InMemoryListingRepository(profiles, repo);
  const legsKm = vi.fn(async (labels: string[]) => (typeof legs === 'function' ? legs(labels) : legs));
  const made = makeApp(repo, profiles, undefined, undefined, undefined, undefined, listings, { legsKm });
  return { ...made, legsKm };
}
async function newOffer(app: ReturnType<typeof setup>['app'], body: object = offer) {
  const res = await call(app, 'POST', url, USER_A, body);
  return (await res.json()) as { id: string };
}
const req = (app: ReturnType<typeof setup>['app'], id: string, as: string | undefined, body: object) => call(app, 'POST', `/listings/${id}/requests`, as, body);

describe('création : coût au km et distances', () => {
  it('[T1620] calcule les distances sur départ → étapes → ville du tournoi', async () => {
    const { app, legsKm } = setup((l) => (l.length === 3 ? [310, 190] : null));
    const res = await call(app, 'POST', url, USER_A, offer);
    expect(legsKm).toHaveBeenCalledWith(['Paris (75)', 'Dijon (21)', 'Lyon (69)']);
    expect(await res.json()).toMatchObject({ km_cost_cents: 15, legs_km: [310, 190] });
  });
  it('[T1621] coût au km par défaut 15 ; refus au-delà de 100 ou négatif', async () => {
    const { app } = setup();
    const { km_cost_cents: _k, ...sans } = offer;
    expect(await (await call(app, 'POST', url, USER_A, sans)).json()).toMatchObject({ km_cost_cents: 15 });
    expect((await call(app, 'POST', url, USER_A, { ...offer, km_cost_cents: 101 })).status).toBe(400);
    expect((await call(app, 'POST', url, USER_A, { ...offer, km_cost_cents: -1 })).status).toBe(400);
  });
  it('[T1622] routage en échec : annonce créée, distances nulles', async () => {
    const { app } = setup(null);
    expect(await (await call(app, 'POST', url, USER_A, offer)).json()).toMatchObject({ legs_km: null });
  });
  it('[T1623] demande de covoiturage et hébergement : pas de routage', async () => {
    const { app, legsKm } = setup();
    expect(await (await call(app, 'POST', url, USER_A, { ...offer, mode: 'request' })).json()).toMatchObject({ legs_km: null });
    await call(app, 'POST', url, USER_A, { kind: 'housing', mode: 'offer', city: 'Lyon', address: '12 rue de la République, 69002 Lyon', bedrooms: 1, beds: 2,  date_from: '2027-03-10', date_to: '2027-03-12', seats: 2 });
    expect(legsKm).not.toHaveBeenCalled();
  });
});

describe('POST /listings/:id/requests — candidature', () => {
  it('[T1630] membre : 201, en attente, nom du profil', async () => {
    const { app } = setup();
    const l = await newOffer(app);
    const res = await req(app, l.id, USER_B, { city: 'Mâcon (71)', after: 1, message: 'Bonjour' });
    expect(res.status).toBe(201);
    expect(await res.json()).toMatchObject({ user_id: USER_B, city: 'Mâcon (71)', after_index: 1, message: 'Bonjour', status: 'pending', author_name: 'bob' });
  });
  it('[T1631] sans jeton 401 ; suspendu 403 ; annonce inconnue 404', async () => {
    const { app } = setup();
    const l = await newOffer(app);
    expect((await req(app, l.id, undefined, { city: 'X', after: 0 })).status).toBe(401);
    expect((await req(app, l.id, SUSPENDED, { city: 'Mâcon (71)', after: 0 })).status).toBe(403);
    expect((await req(app, '0a000000-0000-4000-8000-0000000000aa', USER_B, { city: 'Mâcon (71)', after: 0 })).status).toBe(404);
  });
  it('[T1632] l’auteur ne peut pas candidater à sa propre annonce (403)', async () => {
    const { app } = setup();
    const l = await newOffer(app);
    expect((await req(app, l.id, USER_A, { city: 'Mâcon (71)', after: 0 })).status).toBe(403);
  });
  it('[T1633] entrées invalides : ville vide, position hors trajet, message trop long, balises retirées → 400', async () => {
    const { app } = setup();
    const l = await newOffer(app);
    expect((await req(app, l.id, USER_B, { city: '', after: 0 })).status).toBe(400);
    expect((await req(app, l.id, USER_B, { city: 'Mâcon (71)', after: 2 })).status).toBe(400);
    expect((await req(app, l.id, USER_B, { city: 'Mâcon (71)', after: -1 })).status).toBe(400);
    expect((await req(app, l.id, USER_B, { city: 'Mâcon (71)', after: 0, message: 'x'.repeat(301) })).status).toBe(400);
    const ok = await req(app, l.id, USER_B, { city: '<b>Mâcon (71)</b>', after: 0 });
    expect((await ok.json()).city).toBe('Mâcon (71)');
  });
  it('[T1634] une seule candidature en cours par membre : 409', async () => {
    const { app } = setup();
    const l = await newOffer(app);
    await req(app, l.id, USER_B, { city: 'Mâcon (71)', after: 0 });
    expect((await req(app, l.id, USER_B, { city: 'Beaune (21)', after: 0 })).status).toBe(409);
  });
  it('[T1635] annonce clôturée, demande de covoiturage ou hébergement : 409', async () => {
    const { app } = setup();
    const closed = await newOffer(app);
    await call(app, 'PATCH', `/listings/${closed.id}`, USER_A, { status: 'closed' });
    expect((await req(app, closed.id, USER_B, { city: 'Mâcon (71)', after: 0 })).status).toBe(409);
    const demande = await newOffer(app, { ...offer, mode: 'request' });
    expect((await req(app, demande.id, USER_B, { city: 'Mâcon (71)', after: 0 })).status).toBe(409);
  });
  it('[T1636] voiture pleine : 409', async () => {
    const { app } = setup();
    const l = await newOffer(app, { ...offer, seats: 1 });
    const r = await (await req(app, l.id, USER_B, { city: 'Mâcon (71)', after: 1 })).json();
    await call(app, 'POST', `/requests/${r.id}/accept`, USER_A);
    expect((await req(app, l.id, USER_C, { city: 'Beaune (21)', after: 1 })).status).toBe(409);
  });
});

describe('validation, refus, retrait', () => {
  it('[T1640] valider : étape ajoutée à la bonne position, distances recalculées, candidature acceptée', async () => {
    const { app, legsKm } = setup((l) => l.slice(1).map((_, i) => 100 + i));
    const l = await newOffer(app);
    const r = await (await req(app, l.id, USER_B, { city: 'Mâcon (71)', after: 1 })).json();
    const res = await call(app, 'POST', `/requests/${r.id}/accept`, USER_A);
    expect(res.status).toBe(200);
    expect(legsKm).toHaveBeenLastCalledWith(['Paris (75)', 'Dijon (21)', 'Mâcon (71)', 'Lyon (69)']);
    const d = await (await call(app, 'GET', `/listings/${l.id}`, USER_A)).json();
    expect(d.listing.stops).toEqual(['Dijon (21)', 'Mâcon (71)']);
    expect(d.listing.legs_km).toEqual([100, 101, 102]);
    expect(d.passengers).toEqual([expect.objectContaining({ user_id: USER_B, city: 'Mâcon (71)', boarding_index: 2 })]);
  });
  it('[T1641] insertion au début du trajet (after = 0)', async () => {
    const { app } = setup();
    const l = await newOffer(app);
    const r = await (await req(app, l.id, USER_B, { city: 'Sens (89)', after: 0 })).json();
    await call(app, 'POST', `/requests/${r.id}/accept`, USER_A);
    expect((await (await call(app, 'GET', `/listings/${l.id}`, USER_A)).json()).listing.stops).toEqual(['Sens (89)', 'Dijon (21)']);
  });
  it('[T1642] ville déjà sur le trajet : pas de doublon, monte à cette étape', async () => {
    const { app } = setup();
    const l = await newOffer(app);
    const r = await (await req(app, l.id, USER_B, { city: 'dijon (21)', after: 0 })).json();
    await call(app, 'POST', `/requests/${r.id}/accept`, USER_A);
    const d = await (await call(app, 'GET', `/listings/${l.id}`, USER_A)).json();
    expect(d.listing.stops).toEqual(['Dijon (21)']);
    expect(d.passengers[0].boarding_index).toBe(1);
  });
  it('[T1643] ville de départ : monte au départ (index 0)', async () => {
    const { app } = setup();
    const l = await newOffer(app);
    const r = await (await req(app, l.id, USER_B, { city: 'Paris (75)', after: 0 })).json();
    await call(app, 'POST', `/requests/${r.id}/accept`, USER_A);
    const d = await (await call(app, 'GET', `/listings/${l.id}`, USER_A)).json();
    expect(d.listing.stops).toEqual(['Dijon (21)']);
    expect(d.passengers[0].boarding_index).toBe(0);
  });
  it('[T1644] seul l’auteur valide (403) ; l’admin n’a pas ce droit', async () => {
    const { app } = setup();
    const l = await newOffer(app);
    const r = await (await req(app, l.id, USER_B, { city: 'Mâcon (71)', after: 1 })).json();
    expect((await call(app, 'POST', `/requests/${r.id}/accept`, USER_B)).status).toBe(403);
    expect((await call(app, 'POST', `/requests/${r.id}/accept`, ADMIN)).status).toBe(403);
    expect((await call(app, 'POST', `/requests/${r.id}/accept`, undefined)).status).toBe(401);
  });
  it('[T1645] déjà traitée : 409 ; inconnue : 404 ; identifiant invalide : 400', async () => {
    const { app } = setup();
    const l = await newOffer(app);
    const r = await (await req(app, l.id, USER_B, { city: 'Mâcon (71)', after: 1 })).json();
    await call(app, 'POST', `/requests/${r.id}/accept`, USER_A);
    expect((await call(app, 'POST', `/requests/${r.id}/accept`, USER_A)).status).toBe(409);
    expect((await call(app, 'POST', `/requests/${r.id}/decline`, USER_A)).status).toBe(409);
    expect((await call(app, 'POST', '/requests/0a000000-0000-4000-8000-0000000000aa/accept', USER_A)).status).toBe(404);
    expect((await call(app, 'POST', '/requests/xx/accept', USER_A)).status).toBe(400);
  });
  it('[T1646] plus de place : 409, la candidature reste en attente', async () => {
    const { app } = setup();
    const l = await newOffer(app, { ...offer, seats: 1 });
    const a = await (await req(app, l.id, USER_B, { city: 'Mâcon (71)', after: 1 })).json();
    const b = await (await req(app, l.id, USER_C, { city: 'Beaune (21)', after: 1 })).json();
    await call(app, 'POST', `/requests/${a.id}/accept`, USER_A);
    expect((await call(app, 'POST', `/requests/${b.id}/accept`, USER_A)).status).toBe(409);
  });
  it('[T1647] plus de 5 étapes : 409', async () => {
    const { app } = setup();
    const l = await newOffer(app, { ...offer, stops: ['A (01)', 'B (02)', 'C (03)', 'D (04)', 'E (05)'] });
    const r = await (await req(app, l.id, USER_B, { city: 'Mâcon (71)', after: 1 })).json();
    expect((await call(app, 'POST', `/requests/${r.id}/accept`, USER_A)).status).toBe(409);
  });
  it('[T1648] routage en échec à la validation : étape ajoutée, distances nulles', async () => {
    let fail = false;
    const { app } = setup((l) => (fail ? null : l.slice(1).map(() => 100)));
    const l = await newOffer(app);
    const r = await (await req(app, l.id, USER_B, { city: 'Mâcon (71)', after: 1 })).json();
    fail = true;
    expect((await call(app, 'POST', `/requests/${r.id}/accept`, USER_A)).status).toBe(200);
    const d = await (await call(app, 'GET', `/listings/${l.id}`, USER_A)).json();
    expect(d.listing.stops).toHaveLength(2);
    expect(d.listing.legs_km).toBeNull();
    expect(d.fares).toBeNull();
  });
  it('[T1649] refuser : réservé à l’auteur, la candidature disparaît pour les autres', async () => {
    const { app } = setup();
    const l = await newOffer(app);
    const r = await (await req(app, l.id, USER_B, { city: 'Mâcon (71)', after: 1 })).json();
    expect((await call(app, 'POST', `/requests/${r.id}/decline`, USER_B)).status).toBe(403);
    expect((await call(app, 'POST', `/requests/${r.id}/decline`, USER_A)).status).toBe(200);
    expect((await (await call(app, 'GET', `/listings/${l.id}`, USER_A)).json()).requests).toEqual([]);
    expect((await (await call(app, 'GET', `/listings/${l.id}`, USER_B)).json()).requests).toEqual([expect.objectContaining({ status: 'declined' })]);
    expect((await call(app, 'POST', `/requests/${r.id}/accept`, USER_A)).status).toBe(409);
  });
  it('[T1650] retirer : le candidat seulement, tant que c’est en attente ; il peut ensuite recandidater', async () => {
    const { app } = setup();
    const l = await newOffer(app);
    const r = await (await req(app, l.id, USER_B, { city: 'Mâcon (71)', after: 1 })).json();
    expect((await call(app, 'DELETE', `/requests/${r.id}`, USER_C)).status).toBe(403);
    expect((await call(app, 'DELETE', `/requests/${r.id}`, USER_A)).status).toBe(403);
    expect((await call(app, 'DELETE', `/requests/${r.id}`, USER_B)).status).toBe(204);
    expect((await call(app, 'DELETE', `/requests/${r.id}`, USER_B)).status).toBe(409);
    expect((await req(app, l.id, USER_B, { city: 'Beaune (21)', after: 1 })).status).toBe(201);
  });
});

describe('GET /listings/:id — frais, passagers, candidatures, avatars', () => {
  it('[T1660] frais « voiture pleine » par point de montée, itinéraire complet', async () => {
    const { app } = setup((l) => (l.length === 3 ? [310, 190] : null));
    const l = await newOffer(app, { ...offer, seats: 3 });
    const d = await (await call(app, 'GET', `/listings/${l.id}`, USER_B)).json();
    expect(d.route).toEqual(['Paris (75)', 'Dijon (21)', 'Lyon (69)']);
    expect(d.fares).toMatchObject({ rate_cents: 15, legs_km: [310, 190], full_car: [1880, 710], passengers: {} });
  });
  it('[T1661] frais des passagers recalculés selon l’occupation réelle', async () => {
    const { app } = setup((l) => (l.length === 3 ? [310, 190] : l.length === 4 ? [310, 100, 90] : null));
    const l = await newOffer(app, { ...offer, seats: 3 });
    const r = await (await req(app, l.id, USER_B, { city: 'Dijon (21)', after: 0 })).json();
    await call(app, 'POST', `/requests/${r.id}/accept`, USER_A);
    const d = await (await call(app, 'GET', `/listings/${l.id}`, USER_A)).json();
    expect(d.fares.passengers[USER_B]).toBe(1430);
  });
  it('[T1662] sans distances : pas de frais (null)', async () => {
    const { app } = setup(null);
    const l = await newOffer(app);
    expect((await (await call(app, 'GET', `/listings/${l.id}`, USER_B)).json()).fares).toBeNull();
  });
  it('[T1663] l’auteur voit les candidatures en attente ; un autre membre voit seulement la sienne ; passagers acceptés visibles de tous', async () => {
    const { app } = setup();
    const l = await newOffer(app);
    const b = await (await req(app, l.id, USER_B, { city: 'Mâcon (71)', after: 1 })).json();
    await req(app, l.id, USER_C, { city: 'Beaune (21)', after: 1, message: 'privé' });
    const seen = async (as: string) => (await (await call(app, 'GET', `/listings/${l.id}`, as)).json());
    expect((await seen(USER_A)).requests.map((x: { user_id: string }) => x.user_id).sort()).toEqual([USER_B, USER_C].sort());
    expect((await seen(USER_B)).requests.map((x: { user_id: string }) => x.user_id)).toEqual([USER_B]);
    expect((await seen(ADMIN)).requests).toEqual([]);
    await call(app, 'POST', `/requests/${b.id}/accept`, USER_A);
    expect((await seen(ADMIN)).passengers).toHaveLength(1);
    expect((await seen(USER_C)).requests.map((x: { user_id: string }) => x.user_id)).toEqual([USER_C]);
  });
  it('[T1664] cartes de membres : nom et avatar de l’auteur et des passagers', async () => {
    const { app } = setup();
    const l = await newOffer(app);
    const r = await (await req(app, l.id, USER_C, { city: 'Mâcon (71)', after: 1 })).json();
    await call(app, 'POST', `/requests/${r.id}/accept`, USER_A);
    const d = await (await call(app, 'GET', `/listings/${l.id}`, USER_B)).json();
    expect(d.members[USER_A]).toEqual({ name: 'Alice', avatar_url: null });
    expect(d.members[USER_C]).toEqual({ name: 'Carole', avatar_url: 'https://x.supabase.co/storage/v1/object/public/avatars/a/b.jpg' });
    expect(JSON.stringify(d)).not.toContain('@');
  });
  it('[T1665] hébergement : aucun champ de covoiturage', async () => {
    const { app } = setup();
    const res = await call(app, 'POST', url, USER_A, { kind: 'housing', mode: 'offer', city: 'Lyon', address: '12 rue de la République, 69002 Lyon', bedrooms: 1, beds: 2,  date_from: '2027-03-10', date_to: '2027-03-12', seats: 2 });
    const d = await (await call(app, 'GET', `/listings/${(await res.json()).id}`, USER_B)).json();
    expect(d.fares).toBeNull();
    expect(d.passengers).toEqual([]);
    expect(d.route).toEqual([]);
  });
});

describe('PATCH /me — avatar', () => {
  const ok = (id: string, file = 'a1.jpg') => `https://test.supabase.co/storage/v1/object/public/avatars/${id}/${file}`;
  it('[T1670] adresse du stockage dans son dossier : enregistrée', async () => {
    const { app } = setup();
    const res = await call(app, 'PATCH', '/me', USER_A, { avatar_url: ok(USER_A) });
    expect(res.status).toBe(200);
    expect((await res.json()).avatar_url).toBe(ok(USER_A));
  });
  it('[T1671] adresse externe, http, dossier d’un autre membre, chemin tordu : 400', async () => {
    const { app } = setup();
    for (const bad of ['https://evil.example/p.png', ok(USER_B), ok(USER_A).replace('https', 'http'), ok(USER_A, '..%2Fx.jpg'), ok(USER_A) + '?x=1', 'javascript:alert(1)', `https://test.supabase.co/storage/v1/object/public/avatars/${USER_A}/a/b.jpg`]) {
      expect((await call(app, 'PATCH', '/me', USER_A, { avatar_url: bad })).status, bad).toBe(400);
    }
  });
  it('[T1672] null : retire l’avatar', async () => {
    const { app } = setup();
    await call(app, 'PATCH', '/me', USER_A, { avatar_url: ok(USER_A) });
    const res = await call(app, 'PATCH', '/me', USER_A, { avatar_url: null });
    expect((await res.json()).avatar_url).toBeNull();
  });
});
