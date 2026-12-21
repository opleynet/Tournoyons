import { describe, expect, it } from 'vitest';
import { USER_A, USER_B, call, ev, makeApp } from './helpers';
import { InMemoryEventRepository } from './inMemoryEventRepository';

const EVENT = ev({ id: '0e000000-0000-4000-8000-000000000001', start_date: '2027-03-10', end_date: '2027-03-12' });
const url = `/events/${EVENT.id}/listings`;
const offer = { kind: 'carpool', mode: 'offer', city: 'Paris (75)', date_from: '2027-03-10', seats: 2 };
const setup = () => makeApp(new InMemoryEventRepository([EVENT])).app;

describe('fiche covoiturage : voiture, motorisation, fumeur', () => {
  it('[T1830] valeurs fournies : enregistrées et renvoyées (création et détail)', async () => {
    const app = setup();
    const res = await call(app, 'POST', url, USER_A, { ...offer, car_model: 'Renault Zoé', car_type: 'electric', smoking_allowed: false });
    expect(res.status).toBe(201);
    const l = await res.json();
    expect(l).toMatchObject({ car_model: 'Renault Zoé', car_type: 'electric', smoking_allowed: false });
    const d = await (await call(app, 'GET', `/listings/${l.id}`, USER_B)).json();
    expect(d.listing).toMatchObject({ car_model: 'Renault Zoé', car_type: 'electric', smoking_allowed: false });
  });
  it('[T1831] valeurs par défaut d’une offre : thermique, non-fumeur, modèle vide', async () => {
    const l = await (await call(setup(), 'POST', url, USER_A, offer)).json();
    expect(l).toMatchObject({ car_model: null, car_type: 'thermal', smoking_allowed: false });
  });
  it('[T1832] fumeur accepté et hybride', async () => {
    const l = await (await call(setup(), 'POST', url, USER_A, { ...offer, car_type: 'hybrid', smoking_allowed: true })).json();
    expect(l).toMatchObject({ car_type: 'hybrid', smoking_allowed: true });
  });
  it('[T1833] motorisation inconnue, modèle trop long, fumeur non booléen : 400', async () => {
    const app = setup();
    expect((await call(app, 'POST', url, USER_A, { ...offer, car_type: 'diesel' })).status).toBe(400);
    expect((await call(app, 'POST', url, USER_A, { ...offer, car_model: 'x'.repeat(61) })).status).toBe(400);
    expect((await call(app, 'POST', url, USER_A, { ...offer, smoking_allowed: 'oui' })).status).toBe(400);
  });
  it('[T1834] modèle : balises retirées, espaces rognés, vide → null', async () => {
    const app = setup();
    expect((await (await call(app, 'POST', url, USER_A, { ...offer, car_model: '  <b>Tesla</b> Model 3 ' })).json()).car_model).toBe('Tesla Model 3');
    expect((await (await call(app, 'POST', url, USER_A, { ...offer, car_model: '   ' })).json()).car_model).toBeNull();
  });
  it('[T1835] demande de place et hébergement : pas de champs voiture (400), valeurs nulles sinon', async () => {
    const app = setup();
    expect((await call(app, 'POST', url, USER_A, { ...offer, mode: 'request', car_type: 'electric' })).status).toBe(400);
    expect((await call(app, 'POST', url, USER_A, { ...offer, mode: 'request', smoking_allowed: true })).status).toBe(400);
    const h = { kind: 'housing', mode: 'offer', city: 'Lyon', address: '12 rue de la République, 69002 Lyon', bedrooms: 1, beds: 2,  date_from: '2027-03-10', date_to: '2027-03-12', seats: 2 };
    expect((await call(app, 'POST', url, USER_A, { ...h, car_model: 'x' })).status).toBe(400);
    expect(await (await call(app, 'POST', url, USER_A, h)).json()).toMatchObject({ car_model: null, car_type: null, smoking_allowed: null });
    expect(await (await call(app, 'POST', url, USER_A, { ...offer, mode: 'request' })).json()).toMatchObject({ car_type: null, smoking_allowed: null });
  });
});
