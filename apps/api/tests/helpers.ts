import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair } from 'jose';
import { createApp } from '../src/app';
import { createJwtVerifier } from '../src/middlewares/auth';
import { EventService } from '../src/services/eventService';
import type { EventRecord, EventRepository } from '../src/types';
import { InMemoryEventRepository } from './inMemoryEventRepository';

export const ISSUER = 'https://test.supabase.co/auth/v1';
const KID = 'test-key-1';

// Même schéma que Supabase : clés asymétriques ES256 publiées via JWKS.
const main = await generateKeyPair('ES256');
const other = await generateKeyPair('ES256');
export const jwks = createLocalJWKSet({
  keys: [{ ...(await exportJWK(main.publicKey)), kid: KID, alg: 'ES256', use: 'sig' }],
});

export const USER_A = '11111111-1111-4111-8111-111111111111';
export const USER_B = '22222222-2222-4222-8222-222222222222';

export async function token(
  sub = USER_A,
  o: { signWith?: 'main' | 'other' | 'hs256'; aud?: string; iss?: string; exp?: string | number } = {},
) {
  const jwt = new SignJWT({ role: 'authenticated' })
    .setSubject(sub)
    .setAudience(o.aud ?? 'authenticated')
    .setIssuer(o.iss ?? ISSUER)
    .setIssuedAt()
    .setExpirationTime(o.exp ?? '1h');
  if (o.signWith === 'hs256') {
    return jwt
      .setProtectedHeader({ alg: 'HS256', kid: KID })
      .sign(new TextEncoder().encode('legacy-secret-of-at-least-32-characters!!'));
  }
  const key = o.signWith === 'other' ? other.privateKey : main.privateKey;
  return jwt.setProtectedHeader({ alg: 'ES256', kid: KID }).sign(key);
}

export function makeApp(repo: EventRepository = new InMemoryEventRepository()) {
  const app = createApp({
    eventService: new EventService(repo),
    verifyToken: createJwtVerifier(jwks, ISSUER),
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
