import { describe, expect, it } from 'vitest';
import { InMemoryEventRepository } from './inMemoryEventRepository';
import { USER_A, USER_B, ev, makeApp, token } from './helpers';

const published = ev();
const pending = ev({ status: 'pending', created_by: USER_A });
const setup = () => makeApp(new InMemoryEventRepository([published, pending])).app;
const auth = async (u: string) => ({ headers: { authorization: `Bearer ${await token(u)}` } });

describe('GET /events/:id', () => {
  it('[T40] événement publié : 200', async () => {
    const res = await setup().request(`/events/${published.id}`);
    expect(res.status).toBe(200);
    expect((await res.json()).id).toBe(published.id);
  });
  it('[T41] UUID inconnu : 404', async () => {
    expect((await setup().request(`/events/${crypto.randomUUID()}`)).status).toBe(404);
  });
  it('[T42] id non UUID : 400', async () => {
    expect((await setup().request('/events/abc')).status).toBe(400);
  });
  it('[T43] pending invisible pour un anonyme', async () => {
    expect((await setup().request(`/events/${pending.id}`)).status).toBe(404);
  });
  it('[T44] pending visible pour son créateur', async () => {
    expect((await setup().request(`/events/${pending.id}`, await auth(USER_A))).status).toBe(200);
  });
  it('[T45] pending invisible pour un autre utilisateur', async () => {
    expect((await setup().request(`/events/${pending.id}`, await auth(USER_B))).status).toBe(404);
  });
});
