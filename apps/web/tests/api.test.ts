import { describe, it, expect, vi } from 'vitest';
import { createApiClient, ApiError } from '../src/lib/api/client';

const json = (status: number, body: unknown) =>
  new Response(status === 204 ? null : JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const make = (res: Response, token: string | null = 'tok') => {
  const fetchMock = vi.fn().mockResolvedValue(res);
  const api = createApiClient({ baseUrl: 'https://api.test', getToken: async () => token, fetch: fetchMock });
  return { api, fetchMock };
};

describe('client API', () => {
  it('search : appelle /events/search avec les filtres non vides', async () => {
    const { api, fetchMock } = make(json(200, { items: [], page: 1, pageSize: 20, total: 0 }));
    await api.searchEvents({ q: 'paris', country: 'FR', region: '84', department: '69', from: '', to: '', cadence: 'rapid', page: 2 });
    const url = new URL(fetchMock.mock.calls[0]![0]);
    expect(url.origin + url.pathname).toBe('https://api.test/events/search');
    expect(url.searchParams.get('q')).toBe('paris');
    expect(url.searchParams.get('cadence')).toBe('rapid');
    expect(url.searchParams.get('page')).toBe('2');
    expect(url.searchParams.get('country')).toBe('FR');
    expect(url.searchParams.get('region')).toBe('84');
    expect(url.searchParams.get('department')).toBe('69');
    expect(url.searchParams.has('from')).toBe(false);
  });
  it('T1139 : getGeoFrance appelle /geo/france', async () => {
    const { api, fetchMock } = make(json(200, { regions: [] }));
    await api.getGeoFrance();
    expect(new URL(fetchMock.mock.calls[0]![0]).pathname).toBe('/geo/france');
  });
  it('T238 : envoie le jeton en Authorization: Bearer', async () => {
    const { api, fetchMock } = make(json(200, { id: 'x' }));
    await api.getMe();
    expect(fetchMock.mock.calls[0]![1].headers.Authorization).toBe('Bearer tok');
  });
  it('sans session : pas d’en-tête Authorization', async () => {
    const { api, fetchMock } = make(json(200, { id: 'x' }), null);
    await api.getEvent('abc');
    expect(fetchMock.mock.calls[0]![1].headers.Authorization).toBeUndefined();
  });
  it('T222 : 404 → ApiError avec statut et code', async () => {
    const { api } = make(json(404, { error: { code: 'NOT_FOUND', message: 'Introuvable' } }));
    await expect(api.getEvent('abc')).rejects.toMatchObject({ status: 404, code: 'NOT_FOUND' });
  });
  it('T214 : erreur réseau → ApiError NETWORK', async () => {
    const api = createApiClient({ baseUrl: 'https://api.test', getToken: async () => null, fetch: vi.fn().mockRejectedValue(new TypeError('x')) });
    await expect(api.searchEvents({ q: '', country: '', region: '', department: '', from: '', to: '', cadence: '', page: 1 })).rejects.toMatchObject({ code: 'NETWORK' });
  });
  it('réponse non JSON (500 HTML) → ApiError générique', async () => {
    const { api } = make(new Response('<html>', { status: 500 }));
    const err = await api.getMe().catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(500);
  });
  it('T241 : patchMe envoie un PATCH JSON', async () => {
    const { api, fetchMock } = make(json(200, { id: 'x' }));
    await api.patchMe({ theme: null });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('https://api.test/me');
    expect(init.method).toBe('PATCH');
    expect(JSON.parse(init.body)).toEqual({ theme: null });
    expect(init.headers['Content-Type']).toBe('application/json');
  });
  it('T423 : deleteMe envoie DELETE /me avec le jeton et accepte le 204', async () => {
    const { api, fetchMock } = make(json(204, null));
    await expect(api.deleteMe()).resolves.toBeUndefined();
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('https://api.test/me');
    expect(init.method).toBe('DELETE');
    expect(init.headers.Authorization).toBe('Bearer tok');
    expect(init.body).toBeUndefined();
  });
  it('T423 : deleteMe 409 → ApiError LAST_ADMIN', async () => {
    const { api } = make(json(409, { error: { code: 'LAST_ADMIN', message: 'dernier' } }));
    await expect(api.deleteMe()).rejects.toMatchObject({ status: 409, code: 'LAST_ADMIN' });
  });
  it('T320 : getStats appelle /stats', async () => {
    const { api, fetchMock } = make(json(200, { sports: [], totals: {}, generatedAt: 'x' }));
    await api.getStats();
    expect(new URL(fetchMock.mock.calls[0]![0]).pathname).toBe('/stats');
  });
  it('T2112 : getStats(sport) envoie le sport ; sans sport, aucun paramètre', async () => {
    const { api, fetchMock } = make(json(200, {}));
    await api.getStats('poker');
    expect(new URL(fetchMock.mock.calls[0]![0]).searchParams.get('sport')).toBe('poker');
    await api.getStats();
    expect(new URL(fetchMock.mock.calls[1]![0]).searchParams.has('sport')).toBe(false);
  });
  it('T2114 : getHistory envoie la page et le sport', async () => {
    const { api, fetchMock } = make(json(200, { items: [], page: 2, pageSize: 20, total: 0 }));
    await api.getHistory('annonces', 2, 'poker');
    const u = new URL(fetchMock.mock.calls[0]![0]);
    expect(u.pathname).toBe('/me/history/annonces');
    expect([u.searchParams.get('page'), u.searchParams.get('sport')]).toEqual(['2', 'poker']);
  });
  it('T252 : liste admin avec filtres', async () => {
    const { api, fetchMock } = make(json(200, { items: [], page: 1, pageSize: 20, total: 0 }));
    await api.adminListUsers({ q: 'al', role: 'user', status: '', page: 1 });
    const url = new URL(fetchMock.mock.calls[0]![0]);
    expect(url.pathname).toBe('/admin/users');
    expect(url.searchParams.get('role')).toBe('user');
    expect(url.searchParams.has('status')).toBe(false);
  });
  it('T253–T256 : patch et suppression admin (204)', async () => {
    const { api, fetchMock } = make(json(204, null));
    await api.adminDeleteUser('11111111-1111-1111-1111-111111111111');
    expect(fetchMock.mock.calls[0]![1].method).toBe('DELETE');
    const r = make(json(200, { id: 'u' }));
    await r.api.adminPatchUser('u', { status: 'suspended' });
    expect(JSON.parse(r.fetchMock.mock.calls[0]![1].body)).toEqual({ status: 'suspended' });
  });
  it('T560 : refreshFederation appelle POST /me/federation/refresh avec le jeton', async () => {
    const { api, fetchMock } = make(json(200, { source: 'FIDE' }));
    expect(await api.refreshFederation()).toEqual({ source: 'FIDE' });
    expect(fetchMock.mock.calls[0]![0]).toBe('https://api.test/me/federation/refresh');
    expect(fetchMock.mock.calls[0]![1].method).toBe('POST');
  });
  it('T719 : searchCities appelle GET /cities?q=', async () => {
    const { api, fetchMock } = make(json(200, [{ label: 'Lyon (69)' }]));
    expect(await api.searchCities('lyo n')).toEqual([{ label: 'Lyon (69)' }]);
    const u = new URL(fetchMock.mock.calls[0]![0]);
    expect(u.origin + u.pathname).toBe('https://api.test/cities');
    expect(u.searchParams.get('q')).toBe('lyo n');
  });
});

describe('adresse de l’API absente', () => {
  it('T016b : message clair (ApiError CONFIG) au lieu d’une erreur « inattendue »', async () => {
    const { createApiClient, ApiError } = await import('../src/lib/api/client');
    const api = createApiClient({ baseUrl: '', getToken: async () => null, fetch: vi.fn() as unknown as typeof fetch });
    const e = await api.getStats().catch((x) => x);
    expect(e).toBeInstanceOf(ApiError);
    expect(e.code).toBe('CONFIG');
    expect(e.message).toContain('adresse de l’API');
  });

  it('T1431 : annonces — routes et corps', async () => {
    const { api, fetchMock } = make(json(200, { items: [] }));
    await api.listListings('e1', 'carpool');
    expect(new URL(fetchMock.mock.calls[0]![0]).pathname + new URL(fetchMock.mock.calls[0]![0]).search).toBe('/events/e1/listings?kind=carpool');
    await api.createListing('e1', { kind: 'carpool', mode: 'offer', city: 'Lyon', date_from: '2027-03-10', seats: 2 });
    expect(fetchMock.mock.calls[1]![1].method).toBe('POST');
    expect(JSON.parse(fetchMock.mock.calls[1]![1].body)).toMatchObject({ city: 'Lyon' });
    await api.getListing('l1');
    expect(new URL(fetchMock.mock.calls[2]![0]).pathname).toBe('/listings/l1');
    await api.setListingStatus('l1', 'closed');
    expect(fetchMock.mock.calls[3]![1].method).toBe('PATCH');
    expect(JSON.parse(fetchMock.mock.calls[3]![1].body)).toEqual({ status: 'closed' });
    await api.replyToListing('l1', 'Salut');
    expect(new URL(fetchMock.mock.calls[4]![0]).pathname).toBe('/listings/l1/replies');
    await api.deleteListing('l1');
    expect(fetchMock.mock.calls[5]![1].method).toBe('DELETE');
    await api.deleteReply('r1');
    expect(new URL(fetchMock.mock.calls[6]![0]).pathname).toBe('/replies/r1');
  });

  it('T1432 : recherche d’annonces — paramètres envoyés', async () => {
    const { api, fetchMock } = make(json(200, { items: [], page: 1, pageSize: 20, total: 0 }));
    await api.searchListings({ kind: 'housing', region: '84', department: '69', q: 'open', event: '', from: '2027-03-10', page: 2 });
    const u = new URL(fetchMock.mock.calls[0]![0]);
    expect(u.pathname).toBe('/listings');
    expect(Object.fromEntries(u.searchParams)).toEqual({ kind: 'housing', region: '84', department: '69', q: 'open', from: '2027-03-10', page: '2' });
  });
  it('T2134 : recherche d’annonces — période et jour de référence envoyés seulement si fournis', async () => {
    const { api, fetchMock } = make(json(200, { items: [], page: 1, pageSize: 20, total: 0 }));
    await api.searchListings({ kind: 'housing', region: '', department: '', q: '', event: '', from: '', page: 1, period: 'past', today: '2027-03-10' });
    const u = new URL(fetchMock.mock.calls[0]![0]);
    expect(Object.fromEntries(u.searchParams)).toMatchObject({ kind: 'housing', period: 'past', today: '2027-03-10' });
  });
});
