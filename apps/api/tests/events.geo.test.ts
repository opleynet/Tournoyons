import { describe, expect, it } from 'vitest';
import { InMemoryEventRepository } from './inMemoryEventRepository';
import { call, ev, makeApp } from './helpers';

const rows = () => [
  ev({ name: 'Open de Lyon', city: 'Lyon', department: '69', region: '84', start_date: '2027-03-12', end_date: '2027-03-12' }),
  ev({ name: 'Open de Grenoble', city: 'Grenoble', department: '38', region: '84', start_date: '2027-03-11', end_date: '2027-03-11' }),
  ev({ name: 'Open de Marseille', city: 'Marseille', department: '13', region: '93', start_date: '2027-03-10', end_date: '2027-03-10' }),
  ev({ name: 'Open sans zone', city: 'Ailleurs' }),
];
const names = async (qs: string) => {
  const { app } = makeApp(new InMemoryEventRepository(rows()));
  const res = await call(app, 'GET', `/events/search?${qs}`);
  expect(res.status).toBe(200);
  return (await res.json()).items.map((e: { name: string }) => e.name);
};

describe('GET /events/search — région et département', () => {
  it('T1010 : filtre par département', async () => {
    expect(await names('department=69')).toEqual(['Open de Lyon']);
  });
  it('T1011 : filtre par région (tous ses départements), trié du plus proche au plus lointain', async () => {
    expect(await names('region=84')).toEqual(['Open de Grenoble', 'Open de Lyon']);
  });
  it('T1012 : région + département combinés', async () => {
    expect(await names('region=84&department=38')).toEqual(['Open de Grenoble']);
    expect(await names('region=93&department=38')).toEqual([]);
  });
  it('T1013 : sans filtre, les tournois sans zone sont présents', async () => {
    expect(await names('')).toHaveLength(4);
  });
  it('T1014 : département en minuscules accepté (2a)', async () => {
    const { app } = makeApp(new InMemoryEventRepository([ev({ name: 'Open d’Ajaccio', department: '2A', region: '94' })]));
    expect((await (await call(app, 'GET', '/events/search?department=2a')).json()).items).toHaveLength(1);
  });
  it.each([['region=abc'], ['region=1'], ['department=x1'], ['department=1'], ['department=12345'], ['region=84%27%20or%201=1']])('T1015 : %s → 400', async (qs) => {
    const { app } = makeApp();
    expect((await call(app, 'GET', `/events/search?${qs}`)).status).toBe(400);
  });
});
