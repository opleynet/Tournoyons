import type { SupabaseClient } from '@supabase/supabase-js';
import { safeReturnPath } from './safeReturn';

export function createAuthService(supabase: Pick<SupabaseClient, 'auth'>, origin: string) {
  const callback = (retour: string) => `${origin}/auth/callback?retour=${encodeURIComponent(safeReturnPath(retour))}`;
  return {
    async signInWithGoogle(retour: string) {
      const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: callback(retour), queryParams: { prompt: 'select_account' } } });
      if (error) throw error;
    },
    /** `creer` = true pour l'inscription ; false pour la connexion (aucun compte n'est créé). */
    async sendMagicLink(email: string, retour: string, creer = true) {
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: { emailRedirectTo: callback(retour), shouldCreateUser: creer },
      });
      if (error) throw error;
    },
    async signOut() {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    },
    /** Après suppression du compte : la session serveur n'existe plus, on n'efface que la session locale. */
    async forgetSession() {
      await supabase.auth.signOut({ scope: 'local' }); // l'erreur éventuelle est sans importance ici
    },
    async getToken(): Promise<string | null> {
      const { data } = await supabase.auth.getSession();
      return data.session?.access_token ?? null;
    },
  };
}

/**
 * Termine la connexion au retour de Google ou du lien e-mail.
 * Le client Supabase échange déjà le code de l'URL tout seul (detectSessionInUrl) : un second échange
 * échouerait (code à usage unique). On regarde donc d'abord la session, et on n'échange qu'en secours.
 */
export async function completeSignIn(supabase: Pick<SupabaseClient, 'auth'>, code: string | null): Promise<boolean> {
  const first = await supabase.auth.getSession();
  if (first.data.session) return true;
  if (!code) return false;
  await supabase.auth.exchangeCodeForSession(code);
  const second = await supabase.auth.getSession();
  return !!second.data.session;
}
