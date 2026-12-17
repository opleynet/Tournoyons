import { createClient } from '@supabase/supabase-js';
import { createApp } from './app';
import { createSupabaseVerifier } from './middlewares/auth';
import { SupabaseEventRepository } from './repositories/supabaseEventRepository';
import { SupabaseProfileRepository } from './repositories/supabaseProfileRepository';
import { EventService } from './services/eventService';
import { ProfileService } from './services/profileService';

export interface Env {
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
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
    profileService: new ProfileService(new SupabaseProfileRepository(db)),
    verifyToken: createSupabaseVerifier(url),
  });
  return app.fetch(req);
}
