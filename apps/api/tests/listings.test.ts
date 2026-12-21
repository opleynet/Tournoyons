import { describe, expect, it } from 'vitest';
import { ADMIN, MOD, SUSPENDED, USER_A, USER_B, call, ev, makeApp, seedProfiles } from './helpers';
import { InMemoryEventRepository } from './inMemoryEventRepository';
import { InMemoryProfileRepository } from './inMemoryProfileRepository';

const EVENT = ev({ id: '0e000000-0000-4000-8000-000000000001', start_date: '2027-03-10', end_date: '2027-03-12' });
const HIDDEN = ev({ id: '0e000000-0000-4000-8000-000000000002', status: 'pending' });
const setup = () => {
  const repo = new InMemoryEventRepository([EVENT, HIDDEN]);
  const profiles = new InMemoryProfileRepository(seedProfiles());
  return makeApp(repo, profiles);
};
const carpool = { kind: 'carpool', mode: 'offer', city: 'Lyon', date_from: '2027-03-10', depart_time: '07:30', seats: 3, price_cents: 1500, description: 'Départ gare Part-Dieu' };
const housing = { kind: 'housing', mode: 'offer', city: 'Paris 11e', address: '12 rue de la République, 69002 Lyon', bedrooms: 1, beds: 2,  date_from: '2027-03-09', date_to: '2027-03-12', seats: 2, price_cents: 0 };
const url = `/events/${EVENT.id}/listings`;

describe('annonces : accès', () => {
  it('[T1200] sans jeton : 401 ; compte suspendu : 403', async () => {
    const { app } = setup();
    expect((await call(app, 'GET', url)).status).toBe(401);
    expect((await call(app, 'POST', url, undefined, carpool)).status).toBe(401);
    expect((await call(app, 'GET', url, SUSPENDED)).status).toBe(403);
    expect((await call(app, 'POST', url, SUSPENDED, carpool)).status).toBe(403);
  });
  it('[T1216] identifiants non UUID : 400', async () => {
    const { app } = setup();
    expect((await call(app, 'GET', '/events/xx/listings', USER_A)).status).toBe(400);
    expect((await call(app, 'GET', '/listings/xx', USER_A)).status).toBe(400);
    expect((await call(app, 'DELETE', '/replies/xx', USER_A)).status).toBe(400);
  });
});

describe('POST /events/:id/listings', () => {
  it('[T1201] covoiturage valide : 201, auteur = jeton, actif, nom d’auteur du profil', async () => {
    const { app } = setup();
    const res = await call(app, 'POST', url, USER_A, carpool);
    const b = await res.json();
    expect(res.status).toBe(201);
    expect(b).toMatchObject({ user_id: USER_A, event_id: EVENT.id, status: 'active', author_name: 'Alice', kind: 'carpool', seats: 3, price_cents: 1500, date_to: null });
  });
  it('[T1202] tournoi inconnu ou non publié : 404', async () => {
    const { app } = setup();
    expect((await call(app, 'POST', `/events/${HIDDEN.id}/listings`, USER_A, carpool)).status).toBe(404);
    expect((await call(app, 'POST', '/events/0e000000-0000-4000-8000-0000000000ff/listings', USER_A, carpool)).status).toBe(404);
    expect((await call(app, 'GET', `/events/${HIDDEN.id}/listings`, USER_A)).status).toBe(404);
  });
  it('[T1203] hébergement en demande : 400 ; covoiturage en demande : 201', async () => {
    const { app } = setup();
    expect((await call(app, 'POST', url, USER_A, { ...housing, mode: 'request' })).status).toBe(400);
    expect((await call(app, 'POST', url, USER_A, { ...carpool, mode: 'request' })).status).toBe(201);
  });
  it('[T1204] dates : hébergement sans fin ou fin avant début ; covoiturage avec fin', async () => {
    const { app } = setup();
    expect((await call(app, 'POST', url, USER_A, { ...housing, date_to: undefined })).status).toBe(400);
    expect((await call(app, 'POST', url, USER_A, { ...housing, date_to: '2027-03-08' })).status).toBe(400);
    expect((await call(app, 'POST', url, USER_A, { ...carpool, date_to: '2027-03-11' })).status).toBe(400);
    expect((await call(app, 'POST', url, USER_A, { ...housing, depart_time: '08:00' })).status).toBe(400);
    expect((await call(app, 'POST', url, USER_A, housing)).status).toBe(201);
  });
  it('[T1205] places hors limites', async () => {
    const { app } = setup();
    for (const seats of [0, 9, 1.5]) expect((await call(app, 'POST', url, USER_A, { ...carpool, seats })).status).toBe(400);
    for (const seats of [0, 21]) expect((await call(app, 'POST', url, USER_A, { ...housing, seats })).status).toBe(400);
    expect((await call(app, 'POST', url, USER_A, { ...carpool, seats: 8 })).status).toBe(201);
    expect((await call(app, 'POST', url, USER_A, { ...housing, seats: 20 })).status).toBe(201);
  });
  it('[T1206] prix et heure', async () => {
    const { app } = setup();
    for (const price_cents of [-1, 100001, 2.5]) expect((await call(app, 'POST', url, USER_A, { ...carpool, price_cents })).status).toBe(400);
    for (const depart_time of ['25:00', '7:30', '07:60', 'tôt']) expect((await call(app, 'POST', url, USER_A, { ...carpool, depart_time })).status).toBe(400);
    expect((await call(app, 'POST', url, USER_A, { ...carpool, price_cents: 0 })).status).toBe(201);
    const noPrice = await (await call(app, 'POST', url, USER_A, { ...carpool, price_cents: undefined, depart_time: undefined })).json();
    expect(noPrice).toMatchObject({ price_cents: null, depart_time: null });
  });
  it('[T1207] dates à plus de 7 jours du tournoi : 400', async () => {
    const { app } = setup();
    expect((await call(app, 'POST', url, USER_A, { ...carpool, date_from: '2027-03-02' })).status).toBe(400);
    expect((await call(app, 'POST', url, USER_A, { ...carpool, date_from: '2027-03-20' })).status).toBe(400);
    expect((await call(app, 'POST', url, USER_A, { ...carpool, date_from: '2027-03-03' })).status).toBe(201);
    expect((await call(app, 'POST', url, USER_A, { ...housing, date_to: '2027-03-20' })).status).toBe(400);
  });
  it('[T1208] balises retirées ; user_id, status, author_name du corps ignorés', async () => {
    const { app } = setup();
    const b = await (await call(app, 'POST', url, USER_A, { ...carpool, city: '<b>Lyon</b>', description: 'Salut <script>x</script>', user_id: USER_B, status: 'closed', author_name: 'Faux' })).json();
    expect(b).toMatchObject({ city: 'Lyon', description: 'Salut x', user_id: USER_A, status: 'active', author_name: 'Alice' });
  });
  it('[T1217] champ inconnu de type ou champs manquants : 400', async () => {
    const { app } = setup();
    expect((await call(app, 'POST', url, USER_A, { ...carpool, kind: 'taxi' })).status).toBe(400);
    expect((await call(app, 'POST', url, USER_A, { kind: 'carpool' })).status).toBe(400);
  });
});

describe('étapes du covoiturage', () => {
  it('[T1220] étapes enregistrées dans l’ordre ; absentes = liste vide', async () => {
    const { app } = setup();
    const a = await (await call(app, 'POST', url, USER_A, { ...carpool, stops: ['Mâcon (71)', ' Dijon (21) ', '<b>Beaune</b>'] })).json();
    expect(a.stops).toEqual(['Mâcon (71)', 'Dijon (21)', 'Beaune']);
    const b = await (await call(app, 'POST', url, USER_A, carpool)).json();
    expect(b.stops).toEqual([]);
  });
  it('[T1221] au plus 5 étapes, chacune de 1 à 100 caractères', async () => {
    const { app } = setup();
    expect((await call(app, 'POST', url, USER_A, { ...carpool, stops: ['a', 'b', 'c', 'd', 'e'] })).status).toBe(201);
    expect((await call(app, 'POST', url, USER_A, { ...carpool, stops: ['a', 'b', 'c', 'd', 'e', 'f'] })).status).toBe(400);
    expect((await call(app, 'POST', url, USER_A, { ...carpool, stops: [''] })).status).toBe(400);
    expect((await call(app, 'POST', url, USER_A, { ...carpool, stops: ['x'.repeat(101)] })).status).toBe(400);
    expect((await call(app, 'POST', url, USER_A, { ...carpool, stops: 'Dijon' })).status).toBe(400);
  });
  it('[T1222] pas d’étapes pour un hébergement', async () => {
    const { app } = setup();
    expect((await call(app, 'POST', url, USER_A, { ...housing, stops: ['Dijon'] })).status).toBe(400);
    expect((await call(app, 'POST', url, USER_A, { ...housing, stops: [] })).status).toBe(201);
  });
  it('[T1223] étapes visibles dans la liste et le détail', async () => {
    const { app } = setup();
    const l = await (await call(app, 'POST', url, USER_A, { ...carpool, stops: ['Dijon'] })).json();
    expect((await (await call(app, 'GET', url, USER_B)).json()).items[0].stops).toEqual(['Dijon']);
    expect((await (await call(app, 'GET', `/listings/${l.id}`, USER_B)).json()).listing.stops).toEqual(['Dijon']);
  });
});

describe('GET /events/:id/listings et /listings/:id', () => {
  it('[T1209] filtre par type, tri par date, limité au tournoi', async () => {
    const { app, repo } = setup();
    (repo as InMemoryEventRepository).rows.push(ev({ id: '0e000000-0000-4000-8000-000000000003' }));
    await call(app, 'POST', url, USER_A, { ...carpool, date_from: '2027-03-12', city: 'Nice' });
    await call(app, 'POST', url, USER_B, carpool);
    await call(app, 'POST', url, USER_A, housing);
    await call(app, 'POST', '/events/0e000000-0000-4000-8000-000000000003/listings', USER_A, carpool);
    const all = (await (await call(app, 'GET', url, USER_B)).json()).items;
    expect(all).toHaveLength(3);
    const cars = (await (await call(app, 'GET', `${url}?kind=carpool`, USER_B)).json()).items;
    expect(cars.map((l: { city: string }) => l.city)).toEqual(['Lyon', 'Nice']);
    expect((await (await call(app, 'GET', `${url}?kind=housing`, USER_B)).json()).items).toHaveLength(1);
    expect((await call(app, 'GET', `${url}?kind=autre`, USER_B)).status).toBe(400);
  });
  it('[T1210] détail avec réponses ; inconnu : 404', async () => {
    const { app } = setup();
    const l = await (await call(app, 'POST', url, USER_A, carpool)).json();
    await call(app, 'POST', `/listings/${l.id}/replies`, USER_B, { body: 'Une place ?' });
    const d = await (await call(app, 'GET', `/listings/${l.id}`, USER_B)).json();
    expect(d.listing.id).toBe(l.id);
    expect(d.replies).toHaveLength(1);
    expect(d.replies[0]).toMatchObject({ body: 'Une place ?', user_id: USER_B });
    expect((await call(app, 'GET', '/listings/0e000000-0000-4000-8000-0000000000ff', USER_B)).status).toBe(404);
  });
});

describe('PATCH et DELETE d’une annonce', () => {
  it('[T1211] l’auteur ferme et rouvre ; un autre membre : 403 ; statut invalide : 400', async () => {
    const { app } = setup();
    const l = await (await call(app, 'POST', url, USER_A, carpool)).json();
    expect((await call(app, 'PATCH', `/listings/${l.id}`, USER_B, { status: 'closed' })).status).toBe(403);
    expect((await call(app, 'PATCH', `/listings/${l.id}`, USER_A, { status: 'zzz' })).status).toBe(400);
    expect((await (await call(app, 'PATCH', `/listings/${l.id}`, USER_A, { status: 'closed' })).json()).status).toBe('closed');
    expect((await (await call(app, 'PATCH', `/listings/${l.id}`, USER_A, { status: 'active' })).json()).status).toBe('active');
    expect((await call(app, 'PATCH', '/listings/0e000000-0000-4000-8000-0000000000ff', USER_A, { status: 'closed' })).status).toBe(404);
  });
  it('[T1214] suppression : auteur et admin ; autre membre : 403', async () => {
    const { app, listings } = setup();
    const a = await (await call(app, 'POST', url, USER_A, carpool)).json();
    const b = await (await call(app, 'POST', url, USER_A, housing)).json();
    expect((await call(app, 'DELETE', `/listings/${a.id}`, USER_B)).status).toBe(403);
    expect((await call(app, 'DELETE', `/listings/${a.id}`, USER_A)).status).toBe(204);
    expect((await call(app, 'DELETE', `/listings/${b.id}`, ADMIN)).status).toBe(204);
    expect(listings.listings).toHaveLength(0);
    expect((await call(app, 'DELETE', `/listings/${a.id}`, USER_A)).status).toBe(404);
  });
});

describe('réponses', () => {
  const mk = async () => {
    const ctx = setup();
    const l = await (await call(ctx.app, 'POST', url, USER_A, carpool)).json();
    return { ...ctx, l };
  };
  it('[T1212] réponse valide : 201 ; vide, trop longue : 400 ; balises retirées', async () => {
    const { app, l } = await mk();
    const ok = await call(app, 'POST', `/listings/${l.id}/replies`, USER_B, { body: '<i>Bonjour</i> !' });
    expect(ok.status).toBe(201);
    expect(await ok.json()).toMatchObject({ body: 'Bonjour !', user_id: USER_B, author_name: 'bob' });
    expect((await call(app, 'POST', `/listings/${l.id}/replies`, USER_B, { body: '  ' })).status).toBe(400);
    expect((await call(app, 'POST', `/listings/${l.id}/replies`, USER_B, { body: 'x'.repeat(1001) })).status).toBe(400);
    expect((await call(app, 'POST', '/listings/0e000000-0000-4000-8000-0000000000ff/replies', USER_B, { body: 'a' })).status).toBe(404);
  });
  it('[T1213] annonce clôturée : 409', async () => {
    const { app, l } = await mk();
    await call(app, 'PATCH', `/listings/${l.id}`, USER_A, { status: 'closed' });
    expect((await call(app, 'POST', `/listings/${l.id}/replies`, USER_B, { body: 'Trop tard ?' })).status).toBe(409);
  });
  it('[T1215] suppression : auteur, auteur de l’annonce et admin ; autre : 403', async () => {
    const { app, l, listings } = await mk();
    const add = async () => (await (await call(app, 'POST', `/listings/${l.id}/replies`, USER_B, { body: 'Bonjour' })).json()).id as string;
    let id = await add();
    expect((await call(app, 'DELETE', `/replies/${id}`, SUSPENDED)).status).toBe(403);
    expect((await call(app, 'DELETE', `/replies/${id}`, MOD)).status).toBe(403);
    expect((await call(app, 'DELETE', `/replies/${id}`, USER_B)).status).toBe(204);
    id = await add();
    expect((await call(app, 'DELETE', `/replies/${id}`, USER_A)).status).toBe(204);
    id = await add();
    expect((await call(app, 'DELETE', `/replies/${id}`, ADMIN)).status).toBe(204);
    expect(listings.replies).toHaveLength(0);
    expect((await call(app, 'DELETE', `/replies/${id}`, ADMIN)).status).toBe(404);
  });
});
