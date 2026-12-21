import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair } from 'jose';
import { createApp } from '../src/app';
import { createJwtVerifier } from '../src/middlewares/auth';
import { EventService } from '../src/services/eventService';
import { createCityService, type CityService } from '../src/services/cityService';
import { StatsService } from '../src/services/statsService';
import { ProfileService } from '../src/services/profileService';
import type { EventRecord, EventRepository, FederationClient } from '../src/types';
import type { ImportService } from '../src/services/importService';
import { InMemoryProfileRepository, type ProfileRow } from './inMemoryProfileRepository';
import { InMemoryEventRepository } from './inMemoryEventRepository';
import { InMemoryListingRepository } from './inMemoryListingRepository';
import { HistoryService } from '../src/services/historyService';
import { InMemoryHistoryRepository } from './inMemoryHistoryRepository';
import { ListingService } from '../src/services/listingService';
import type { RoutingService } from '../src/services/routingService';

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
export const ADMIN = '33333333-3333-4333-8333-333333333333';
export const MOD = '44444444-4444-4444-8444-444444444444';
export const SUSPENDED = '55555555-5555-4555-8555-555555555555';
export const GHOST = '99999999-9999-4999-8999-999999999999'; // jeton valide, aucun profil

export async function token(
  sub = USER_A,
  o: { signWith?: 'main' | 'other' | 'hs256'; aud?: string; iss?: string; exp?: string | number; claims?: Record<string, unknown> } = {},
) {
  const jwt = new SignJWT({ role: 'authenticated', ...o.claims })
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

export function prof(o: Partial<ProfileRow> = {}): ProfileRow {
  return {
    id: crypto.randomUUID(),
    username: `user_${Math.random().toString(36).slice(2, 10)}`,
    display_name: null,
    city: null,
    avatar_url: null,
    theme: null,
    first_name: null,
    last_name: null,
    fide_id: null,
    ffe_licence: null,
    chessbar_username: null,
    phone: null,
    contact_email: null,
    show_federation: true,
    show_chessbar: true,
    federation_data: null,
    role: 'user',
    status: 'active',
    created_at: '2026-12-01T10:00:00.000Z',
    email: 'someone@example.org',
    ...o,
  };
}

export function seedProfiles(): ProfileRow[] {
  return [
    prof({ id: USER_A, username: 'alice', email: 'alice@example.org', display_name: 'Alice', city: 'Paris', created_at: '2026-12-01T10:00:00.000Z' }),
    prof({ id: USER_B, username: 'bob', email: 'bob@example.org', created_at: '2026-12-02T10:00:00.000Z' }),
    prof({ id: ADMIN, username: 'root', email: 'root@example.org', role: 'admin', created_at: '2026-12-03T10:00:00.000Z' }),
    prof({ id: MOD, username: 'modo', email: 'modo@example.org', role: 'moderator', created_at: '2026-12-04T10:00:00.000Z' }),
    prof({ id: SUSPENDED, username: 'banni', email: 'banni@example.org', status: 'suspended', created_at: '2026-12-05T10:00:00.000Z' }),
  ];
}

export function makeApp(
  repo: EventRepository = new InMemoryEventRepository(),
  profiles: InMemoryProfileRepository = new InMemoryProfileRepository(seedProfiles()),
  federation?: FederationClient,
  now?: () => Date,
  cityService: CityService = createCityService(async () => new Response('[]')),
  importService?: ImportService,
  listings: InMemoryListingRepository = new InMemoryListingRepository(profiles, repo),
  routing?: RoutingService,
) {
  const profileService = new ProfileService(profiles, federation, now, 'https://test.supabase.co');
  const app = createApp({
    eventService: new EventService(repo),
    profileService,
    historyService: new HistoryService(new InMemoryHistoryRepository(listings, repo), profileService, now),
    listingService: new ListingService(listings, repo, profileService, routing, 'https://test.supabase.co'),
    cityService,
    importService,
    statsService: new StatsService(repo instanceof InMemoryEventRepository ? repo : new InMemoryEventRepository(), profiles, undefined, listings),
    verifyToken: createJwtVerifier(jwks, ISSUER),
  });
  return { app, repo, profiles, listings };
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

export async function call(
  app: ReturnType<typeof makeApp>['app'],
  method: string,
  path: string,
  as?: string,
  body?: unknown,
  claims?: Record<string, unknown>,
) {
  const headers: Record<string, string> = {};
  if (as) headers.authorization = `Bearer ${await token(as, { claims })}`;
  if (body !== undefined) headers['content-type'] = 'application/json';
  return app.request(path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
}
