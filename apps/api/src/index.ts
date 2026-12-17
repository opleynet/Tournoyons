import { createClient } from '@supabase/supabase-js';
import { createApp } from './app';
import { createJwtVerifier } from './middlewares/auth';
import { SupabaseEventRepository } from './repositories/supabaseEventRepository';
import { EventService } from './services/eventService';

interface Env {
  SUPABASE_URL: string;
  SUPABASE_ANON_KEY: string;
  SUPABASE_JWT_SECRET: string;
}

export default {
  fetch(req: Request, env: Env) {
    // Client Supabase par requête, avec le jeton de l'appelant : la RLS fait foi. Jamais de clé service ici.
    const db = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: req.headers.get('authorization') ?? '' } },
      auth: { persistSession: false },
    });
    const app = createApp({
      eventService: new EventService(new SupabaseEventRepository(db)),
      verifyToken: createJwtVerifier(env.SUPABASE_JWT_SECRET),
    });
    return app.fetch(req);
  },
};
