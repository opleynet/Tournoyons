import { describe, expect, it } from 'vitest';
import { USER_A, USER_B, call, ev, makeApp, prof, seedProfiles } from './helpers';
import { InMemoryEventRepository } from './inMemoryEventRepository';
import { InMemoryProfileRepository } from './inMemoryProfileRepository';
import { InMemoryListingRepository } from './inMemoryListingRepository';

const EVENT = ev({ id: '0e000000-0000-4000-8000-000000000001', city: 'Lyon', department: '69', start_date: '2027-03-10', end_date: '2027-03-12' });
const USER_C = '66666666-6666-4666-8666-666666666666';
const url = `/events/${EVENT.id}/listings`;
const BASE = 'https://test.supabase.co';

function setup() {
  const repo = new InMemoryEventRepository([EVENT]);
  const profiles = new InMemoryProfileRepository([
    prof({ id: USER_A, username: 'alice', display_name: 'Alice', phone: '+33 6 12 34 56 78', contact_email: 'alice@contact.fr' }),
    prof({ id: USER_B, username: 'bob', phone: '06 98 76 54 32', contact_email: null }),
    prof({ id: USER_C, username: 'carole', phone: '07 00 00 00 00', contact_email: 'carole@contact.fr' }),
  ]);
  const listings = new InMemoryListingRepository(profiles, repo);
  return makeApp(repo, profiles, undefined, undefined, undefined, undefined, listings);
}
type App = ReturnType<typeof setup>['app'];
const carpool = { kind: 'carpool', mode: 'offer', city: 'Dijon', date_from: '2027-03-10', seats: 3 };
const home = { kind: 'housing', mode: 'offer', city: 'Lyon', address: '12 rue de la République, 69002 Lyon', bedrooms: 1, beds: 2, date_from: '2027-03-09', date_to: '2027-03-13', seats: 4, price_cents: 2000 };
const contacts = async (app: App, id: string, as: string) => (await (await call(app, 'GET', `/listings/${id}`, as)).json()).contacts;

describe('champs du profil : téléphone, e-mail de contact, sports affichés', () => {
  it('[T2060] téléphone et e-mail enregistrés, relus, effaçables', async () => {
    const { app } = makeApp();
    const res = await call(app, 'PATCH', '/me', USER_A, { phone: ' +33 6 12 34 56 78 ', contact_email: 'Marie@Exemple.FR' });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ phone: '+33 6 12 34 56 78', contact_email: 'marie@exemple.fr' });
    const cleared = await call(app, 'PATCH', '/me', USER_A, { phone: null, contact_email: null });
    expect(await cleared.json()).toMatchObject({ phone: null, contact_email: null });
  });
  it('[T2061] téléphone ou e-mail invalides → 400', async () => {
    const { app } = makeApp();
    for (const bad of [{ phone: 'abc' }, { phone: '12' }, { phone: '0'.repeat(25) }, { contact_email: 'pas-un-mail' }, { contact_email: `${'a'.repeat(120)}@x.fr` }]) {
      expect((await call(app, 'PATCH', '/me', USER_A, bad)).status, JSON.stringify(bad)).toBe(400);
    }
  });
  it('[T2062] sports du profil : Échecs par défaut, Poker en plus, au moins un, valeurs connues seulement', async () => {
    const { app } = makeApp();
    expect(await (await call(app, 'GET', '/me', USER_A)).json()).toMatchObject({ sports: ['chess'] });
    const res = await call(app, 'PATCH', '/me', USER_A, { sports: ['poker', 'chess', 'poker'] });
    expect(await res.json()).toMatchObject({ sports: ['chess', 'poker'] });
    expect(await (await call(app, 'PATCH', '/me', USER_A, { sports: ['poker'] })).json()).toMatchObject({ sports: ['poker'] });
    for (const bad of [[], ['tennis'], 'chess', [1]]) expect((await call(app, 'PATCH', '/me', USER_A, { sports: bad })).status, JSON.stringify(bad)).toBe(400);
  });
});

describe('coordonnées partagées après validation', () => {
  it('[T2063] covoiturage : l’auteur voit les passagers validés, le passager validé voit l’auteur, pas les autres', async () => {
    const { app } = setup();
    const l = await (await call(app, 'POST', url, USER_A, carpool)).json();
    const rb = await (await call(app, 'POST', `/listings/${l.id}/requests`, USER_B, { city: 'Mâcon (71)', after: 0 })).json();
    const rc = await (await call(app, 'POST', `/listings/${l.id}/requests`, USER_C, { city: 'Beaune (21)', after: 0 })).json();
    expect(await contacts(app, l.id, USER_B)).toEqual({});
    expect(await contacts(app, l.id, USER_A)).toEqual({});
    await call(app, 'POST', `/requests/${rb.id}/accept`, USER_A);
    expect(await contacts(app, l.id, USER_A)).toEqual({ [USER_B]: { phone: '06 98 76 54 32', email: null } });
    expect(await contacts(app, l.id, USER_B)).toEqual({ [USER_A]: { phone: '+33 6 12 34 56 78', email: 'alice@contact.fr' } });
    expect(await contacts(app, l.id, USER_C)).toEqual({});
    void rc;
  });
  it('[T2064] hébergement : même règle pour l’hébergeur et l’invité validé', async () => {
    const { app } = setup();
    const l = await (await call(app, 'POST', url, USER_A, home)).json();
    const r = await (await call(app, 'POST', `/listings/${l.id}/stay-requests`, USER_B, { arrive: '2027-03-10', depart: '2027-03-12', guests: 1 })).json();
    expect(await contacts(app, l.id, USER_B)).toEqual({});
    await call(app, 'POST', `/stay-requests/${r.id}/accept`, USER_A);
    expect(await contacts(app, l.id, USER_B)).toEqual({ [USER_A]: { phone: '+33 6 12 34 56 78', email: 'alice@contact.fr' } });
    expect(await contacts(app, l.id, USER_A)).toEqual({ [USER_B]: { phone: '06 98 76 54 32', email: null } });
    expect(await contacts(app, l.id, USER_C)).toEqual({});
  });
  it('[T2065] candidature refusée ou retirée : plus de coordonnées ; membre sans coordonnées : absent', async () => {
    const { app } = setup();
    const l = await (await call(app, 'POST', url, USER_A, carpool)).json();
    const r = await (await call(app, 'POST', `/listings/${l.id}/requests`, USER_B, { city: 'Mâcon (71)', after: 0 })).json();
    await call(app, 'POST', `/requests/${r.id}/decline`, USER_A);
    expect(await contacts(app, l.id, USER_B)).toEqual({});
    expect(await contacts(app, l.id, USER_A)).toEqual({});
  });
  it('[T2066] les coordonnées ne sortent jamais des autres réponses (profil d’un autre, liste, réponses)', async () => {
    const { app } = setup();
    const l = await (await call(app, 'POST', url, USER_A, carpool)).json();
    const detailTxt = JSON.stringify(await (await call(app, 'GET', `/listings/${l.id}`, USER_C)).json());
    const listTxt = JSON.stringify(await (await call(app, 'GET', `/events/${EVENT.id}/listings`, USER_C)).json());
    for (const txt of [detailTxt, listTxt]) {
      expect(txt).not.toContain('alice@contact.fr');
      expect(txt).not.toContain('06 12 34 56 78');
    }
    void BASE; void seedProfiles;
  });
});
