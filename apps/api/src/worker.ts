import { createClient } from '@supabase/supabase-js';
import { createApp } from './app';
import { createSupabaseVerifier } from './middlewares/auth';
import { SupabaseEventRepository } from './repositories/supabaseEventRepository';
import { SupabaseProfileRepository } from './repositories/supabaseProfileRepository';
import { EventService } from './services/eventService';
import { createFideClient } from './services/fideClient';
import { createFfeClient } from './services/ffeClient';
import { ProfileService } from './services/profileService';
import { createCityService } from './services/cityService';
import { StatsService } from './services/statsService';

export interface Env {
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
  /** Origines autorisées (CORS), séparées par des virgules. Ex. : https://tournoyons.example.dev */
  ALLOWED_ORIGINS?: string;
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
  const app = createApp({
    eventService: new EventService(new SupabaseEventRepository(db)),
    profileService: new ProfileService(new SupabaseProfileRepository(db), { ...createFideClient(), ...createFfeClient() }),
    statsService: new StatsService(new SupabaseEventRepository(db)),
    cityService: createCityService(),
    verifyToken: createSupabaseVerifier(url),
    allowedOrigins: parseOrigins(env.ALLOWED_ORIGINS),
  });
  return app.fetch(req);
}
