import { describe, expect, it } from 'vitest';
import { USER_A, json, makeApp, token } from './helpers';

const valid = {
  name: 'Open international de Lyon',
  start_date: '2027-06-01',
  end_date: '2027-06-03',
  country: 'fr',
  city: 'Lyon',
  cadence: 'classic',
  website_url: 'https://example.org/lyon',
};

const post = async (body: unknown) => {
  const { app, repo } = makeApp();
  const res = await app.request('/events', json(body, await token(USER_A)));
  return { res, app, repo };
};

describe('POST /events', () => {
  it('[T50] création valide : 201, pending, créateur = jeton', async () => {
    const { res } = await post(valid);
    const body = await res.json();
    expect(res.status).toBe(201);
    expect(body.status).toBe('pending');
    expect(body.created_by).toBe(USER_A);
    expect(body.country).toBe('FR');
    expect(body.sport).toBe('chess');
  });
  it('[T51] status et created_by du corps sont ignorés', async () => {
    const { res } = await post({ ...valid, status: 'published', created_by: '22222222-2222-4222-8222-222222222222' });
    const body = await res.json();
    expect(body.status).toBe('pending');
    expect(body.created_by).toBe(USER_A);
  });
  it('[T52] nom trop court : 400', async () => {
    expect((await post({ ...valid, name: 'ab' })).res.status).toBe(400);
  });
  it('[T53] fin avant début : 400', async () => {
    expect((await post({ ...valid, end_date: '2027-05-01' })).res.status).toBe(400);
  });
  it('[T54] URL http refusée : 400', async () => {
    expect((await post({ ...valid, website_url: 'http://example.org' })).res.status).toBe(400);
  });
  it('[T55] le HTML est supprimé du nom', async () => {
    const { res } = await post({ ...valid, name: 'Open <script>alert(1)</script>de Lyon' });
    expect((await res.json()).name).not.toMatch(/[<>]/);
  });
  it('[T56] cadence inconnue : 400', async () => {
    expect((await post({ ...valid, cadence: 'bullet' })).res.status).toBe(400);
  });
  it('[T57] corps non JSON : 400 INVALID_JSON', async () => {
    const { res } = await post('{pas du json');
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe('INVALID_JSON');
  });
  it('[T58] un événement créé est absent de la recherche', async () => {
    const { app } = await post(valid);
    const body = await (await app.request('/events/search')).json();
    expect(body.total).toBe(0);
  });
});
