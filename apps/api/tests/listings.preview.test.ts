import { describe, expect, it, vi } from 'vitest';
import { SUSPENDED, USER_A, call, ev, makeApp, seedProfiles } from './helpers';
import { InMemoryEventRepository } from './inMemoryEventRepository';
import { InMemoryProfileRepository } from './inMemoryProfileRepository';
import { InMemoryListingRepository } from './inMemoryListingRepository';

const EVENT = ev({ id: '0e000000-0000-4000-8000-000000000001', city: 'Lyon', department: '69' });
function setup(legs: number[] | null = [310, 190]) {
  const repo = new InMemoryEventRepository([EVENT]);
  const profiles = new InMemoryProfileRepository(seedProfiles());
  const legsKm = vi.fn(async () => legs);
  const { app } = makeApp(repo, profiles, undefined, undefined, undefined, undefined, new InMemoryListingRepository(profiles, repo), { legsKm });
  return { app, legsKm };
}
const url = (q: string) => `/events/${EVENT.id}/fare-preview?${q}`;

describe('GET /events/:id/fare-preview — prix par place avant publication', () => {
  it('[T1680] distances départ → étapes → tournoi, prix par point de montée (voiture pleine)', async () => {
    const { app, legsKm } = setup();
    const res = await call(app, 'GET', url('city=Paris%20(75)&stop=Dijon%20(21)&seats=3&km=15'), USER_A);
    expect(res.status).toBe(200);
    expect(legsKm).toHaveBeenCalledWith(['Paris (75)', 'Dijon (21)', 'Lyon (69)']);
    expect(await res.json()).toEqual({ route: ['Paris (75)', 'Dijon (21)', 'Lyon (69)'], legs_km: [310, 190], full_car: [1880, 710] });
  });
  it('[T1681] sans étape ; coût au km par défaut 15', async () => {
    const { app } = setup([200]);
    const b = await (await call(app, 'GET', url('city=Paris&seats=1'), USER_A)).json();
    expect(b).toMatchObject({ legs_km: [200], full_car: [1500] });
  });
  it('[T1682] routage indisponible : legs_km et full_car nuls', async () => {
    const { app } = setup(null);
    expect(await (await call(app, 'GET', url('city=Paris&seats=2'), USER_A)).json()).toMatchObject({ legs_km: null, full_car: null });
  });
  it('[T1683] accès : 401 sans jeton, 403 suspendu, 404 tournoi inconnu, 400 ville vide / places / coût / trop d’étapes', async () => {
    const { app } = setup();
    expect((await call(app, 'GET', url('city=Paris&seats=2'), undefined)).status).toBe(401);
    expect((await call(app, 'GET', url('city=Paris&seats=2'), SUSPENDED)).status).toBe(403);
    expect((await call(app, 'GET', '/events/0e000000-0000-4000-8000-0000000000ff/fare-preview?city=Paris&seats=2', USER_A)).status).toBe(404);
    expect((await call(app, 'GET', url('city=&seats=2'), USER_A)).status).toBe(400);
    expect((await call(app, 'GET', url('city=Paris&seats=9'), USER_A)).status).toBe(400);
    expect((await call(app, 'GET', url('city=Paris&seats=2&km=101'), USER_A)).status).toBe(400);
    expect((await call(app, 'GET', url('city=Paris&seats=2' + '&stop=A'.repeat(6)), USER_A)).status).toBe(400);
  });
});
