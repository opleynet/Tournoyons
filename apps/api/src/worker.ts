import { createClient } from '@supabase/supabase-js';
import { createApp } from './app';
import { createSupabaseVerifier } from './middlewares/auth';
import { SupabaseEventRepository } from './repositories/supabaseEventRepository';
import { SupabaseProfileRepository } from './repositories/supabaseProfileRepository';
import { SupabaseListingRepository } from './repositories/supabaseListingRepository';
import { HistoryService } from './services/historyService';
import { SupabaseHistoryRepository } from './repositories/supabaseHistoryRepository';
import { ListingService } from './services/listingService';
import { EventService } from './services/eventService';
import { createFideClient } from './services/fideClient';
import { createFfeClient } from './services/ffeClient';
import { ProfileService } from './services/profileService';
import { createCityService } from './services/cityService';
import { createRoutingService } from './services/routingService';
import { StatsService } from './services/statsService';
import { SupabaseImportRepository } from './repositories/supabaseImportRepository';
import { ImportService } from './services/importService';
import { createFfeTournamentClient } from './services/ffeTournamentClient';

export interface Env {
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
  /** Origines autorisées (CORS), séparées par des virgules. Ex. : https://tournoyons.example.dev */
  ALLOWED_ORIGINS?: string;
  /** Secret de l'import hebdomadaire (`wrangler secret put IMPORT_TOKEN`) ; sa seule empreinte est en base. */
  IMPORT_TOKEN?: string;
}

/** Garde uniquement des origines complètes http(s) ; le joker « * » est refusé. */
export function parseOrigins(raw: string | undefined): string[] {
  return (raw ?? '')
    .split(',')
    .map((o) => o.trim())
    .filter((o) => /^https?:\/\/[^/*\s]+$/.test(o));
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

/** Point d'entrée testable : ne lève jamais d'exception, même si la configuration est incomplète. */
export async function handleRequest(req: Request, env: Env): Promise<Response> {
  // La santé ne dépend d'aucune configuration : utile pour diagnostiquer un déploiement.
  if (new URL(req.url).pathname === '/health') {
    return json(200, { status: 'ok' });
  }

  const { SUPABASE_URL: url, SUPABASE_ANON_KEY: anonKey } = env;
  if (!url?.startsWith('https://') || !anonKey) {
    console.error('Configuration manquante ou invalide : SUPABASE_URL (https://…) et SUPABASE_ANON_KEY sont requis');
    return json(500, { error: { code: 'CONFIG_ERROR', message: 'Service mal configuré' } });
  }

  // Client par requête, avec le jeton de l'appelant : la RLS fait foi. Jamais de clé service ici.
  const db = createClient(url, anonKey, {
    global: { headers: { Authorization: req.headers.get('authorization') ?? '' } },
    auth: { persistSession: false },
  });
  const profileService = new ProfileService(new SupabaseProfileRepository(db), { ...createFideClient(), ...createFfeClient() }, undefined, url);
  const listingRepo = new SupabaseListingRepository(db);
  const cities = createCityService();
  const app = createApp({
    eventService: new EventService(new SupabaseEventRepository(db)),
    profileService,
    historyService: new HistoryService(new SupabaseHistoryRepository(db), profileService),
    listingService: new ListingService(listingRepo, new SupabaseEventRepository(db), profileService, createRoutingService({ locate: (l) => cities.locate!(l) }), url),
    statsService: new StatsService(new SupabaseEventRepository(db), new SupabaseProfileRepository(db), undefined, listingRepo),
    cityService: cities,
    importService: new ImportService(new SupabaseImportRepository(db), createFfeTournamentClient()),
    verifyToken: createSupabaseVerifier(url),
    allowedOrigins: parseOrigins(env.ALLOWED_ORIGINS),
  });
  return app.fetch(req);
}

/** Numéro du pas de l'import planifié : 0 à 3 = listes ; au-delà = fiches (toutes les 5 min à partir de 04:00 UTC). */
export function scheduledSlot(at: Date): number {
  return (at.getUTCHours() - 4) * 12 + Math.floor(at.getUTCMinutes() / 5);
}

/** Déclencheur planifié (dimanche matin, toutes les 5 minutes) : un pas d'import avec le secret d'import. Ne lève jamais d'exception. */
export async function handleScheduled(env: Env, at: Date = new Date()): Promise<{ ok: boolean; reason?: string }> {
  const { SUPABASE_URL: url, SUPABASE_ANON_KEY: anonKey, IMPORT_TOKEN: token } = env;
  if (!url?.startsWith('https://') || !anonKey || !token) {
    console.error('Import planifié ignoré : SUPABASE_URL, SUPABASE_ANON_KEY et IMPORT_TOKEN sont requis');
    return { ok: false, reason: 'CONFIG' };
  }
  try {
    const db = createClient(url, anonKey, { auth: { persistSession: false } });
    const service = new ImportService(new SupabaseImportRepository(db, token), createFfeTournamentClient(), () => at);
    const result = await service.tick(scheduledSlot(at));
    console.log('Import FFE planifié', JSON.stringify(result));
    return { ok: true };
  } catch (e) {
    console.error('Import FFE planifié en échec', e instanceof Error ? e.message : e);
    return { ok: false, reason: 'FAILED' };
  }
}
