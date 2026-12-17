import type { SupabaseClient } from '@supabase/supabase-js';
import { safeReturnPath } from './safeReturn';

export function createAuthService(supabase: Pick<SupabaseClient, 'auth'>, origin: string) {
  const callback = (retour: string) => `${origin}/auth/callback?retour=${encodeURIComponent(safeReturnPath(retour))}`;
  return {
    async signInWithGoogle(retour: string) {
      const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: callback(retour) } });
      if (error) throw error;
    },
    async sendMagicLink(email: string, retour: string) {
      const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: callback(retour) } });
      if (error) throw error;
    },
    async signOut() {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    },
    async getToken(): Promise<string | null> {
      const { data } = await supabase.auth.getSession();
      return data.session?.access_token ?? null;
    },
  };
}
