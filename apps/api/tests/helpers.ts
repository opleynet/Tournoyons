import { SignJWT } from 'jose';
import { createApp } from '../src/app';
import { createJwtVerifier } from '../src/middlewares/auth';
import { EventService } from '../src/services/eventService';
import type { EventRecord, EventRepository } from '../src/types';
import { InMemoryEventRepository } from './inMemoryEventRepository';

export const SECRET = 'test-secret-of-at-least-32-characters!!';
export const USER_A = '11111111-1111-4111-8111-111111111111';
export const USER_B = '22222222-2222-4222-8222-222222222222';

export async function token(
  sub = USER_A,
  o: { secret?: string; aud?: string; exp?: string | number } = {},
) {
  return new SignJWT({ role: 'authenticated' })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(sub)
    .setAudience(o.aud ?? 'authenticated')
    .setIssuedAt()
    .setExpirationTime(o.exp ?? '1h')
    .sign(new TextEncoder().encode(o.secret ?? SECRET));
}

export function makeApp(repo: EventRepository = new InMemoryEventRepository()) {
  const app = createApp({
    eventService: new EventService(repo),
    verifyToken: createJwtVerifier(SECRET),
  });
  return { app, repo };
}

export function ev(o: Partial<EventRecord> = {}): EventRecord {
  return {
    id: crypto.randomUUID(),
    name: 'Open de Paris',
    sport: 'chess',
    description: null,
    start_date: '2027-03-10',
    end_date: '2027-03-12',
    country: 'FR',
    city: 'Paris',
    cadence: 'classic',
    website_url: null,
    status: 'published',
    created_by: USER_A,
    created_at: '2026-12-01T10:00:00.000Z',
    ...o,
  };
}

/** Jeu de données commun aux tests de recherche. */
export function fixtures() {
  return {
    paris: ev({ name: 'Open de Paris' }),
    lyon: ev({ name: 'Blitz de Lyon', city: 'Lyon', start_date: '2027-04-02', end_date: '2027-04-02', cadence: 'blitz' }),
    madrid: ev({ name: 'Open de Madrid', city: 'Madrid', country: 'ES', start_date: '2027-05-01', end_date: '2027-05-05' }),
    hidden: ev({ name: 'Tournoi caché', status: 'pending' }),
    pingpong: ev({ name: 'Open de ping-pong', sport: 'table_tennis' }),
  };
}

export const json = (body: unknown, tok?: string): RequestInit => ({
  method: 'POST',
  headers: { 'content-type': 'application/json', ...(tok ? { authorization: `Bearer ${tok}` } : {}) },
  body: typeof body === 'string' ? body : JSON.stringify(body),
});
