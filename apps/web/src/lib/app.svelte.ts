import { browser } from '$app/environment';
// Valeurs figées à la construction : les pages en ssr=false n'ont pas d'env dynamique côté navigateur.
import * as pub from '$env/static/public';
const env = pub as Record<string, string | undefined>;
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { createApiClient, type ApiClient } from './api/client';
import { createAuthService } from './services/auth';
import { createThemeManager, isTheme, resolveTheme, THEME_STORAGE_KEY, DEFAULT_THEME } from './services/theme';
import type { Profile, Theme } from './types';

export const app = $state<{ ready: boolean; signedIn: boolean; profile: Profile | null; theme: Theme }>({
  ready: false, signedIn: false, profile: null, theme: DEFAULT_THEME,
});

let supabase: SupabaseClient | null = null;
let auth: ReturnType<typeof createAuthService> | null = null;
let api: ApiClient | null = null;

export function getSupabase(): SupabaseClient {
  supabase ??= createClient(env.PUBLIC_SUPABASE_URL ?? '', env.PUBLIC_SUPABASE_ANON_KEY ?? '', {
    auth: { flowType: 'pkce', persistSession: true, detectSessionInUrl: true },
  });
  return supabase;
}
export const getAuth = () => (auth ??= createAuthService(getSupabase(), window.location.origin));
export const getApi = () =>
  (api ??= createApiClient({ baseUrl: env.PUBLIC_API_URL ?? '', getToken: () => getAuth().getToken(), fetch: (...a) => fetch(...a) }));

const storage = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* stockage indisponible */ } },
};

function apply(theme: Theme) {
  app.theme = theme;
  document.documentElement.dataset.theme = theme;
  // Cookie d'affichage uniquement : permet au serveur de poser le bon thème dès le premier rendu.
  document.cookie = `theme=${theme}; Path=/; Max-Age=31536000; SameSite=Lax; Secure`;
}

export const chooseTheme = (t: Theme) =>
  createThemeManager({
    initial: app.theme,
    isLoggedIn: () => app.signedIn && !!app.profile,
    saveRemote: async (theme) => { app.profile = await getApi().patchMe({ theme }); },
    storage,
    apply,
  }).choose(t);
export const previewTheme = (t: Theme | null) => apply(t ?? resolveTheme({ profileTheme: null, stored: storage.get(THEME_STORAGE_KEY) }));

export async function refreshProfile() {
  try {
    app.profile = await getApi().getMe();
  } catch {
    app.profile = null;
  }
  apply(resolveTheme({ profileTheme: app.profile?.theme, stored: storage.get(THEME_STORAGE_KEY) }));
}

let started = false;
export async function initSession() {
  if (!browser || started) return;
  started = true;
  const initial = document.documentElement.dataset.theme;
  if (isTheme(initial)) app.theme = initial;
  const { data } = await getSupabase().auth.getSession();
  app.signedIn = !!data.session;
  if (app.signedIn) await refreshProfile();
  app.ready = true;
  getSupabase().auth.onAuthStateChange((_event, session) => {
    // Ne pas appeler Supabase directement dans le callback (risque de blocage).
    setTimeout(async () => {
      app.signedIn = !!session;
      if (session) await refreshProfile();
      else app.profile = null;
    }, 0);
  });
}

export async function signOut() {
  await getAuth().signOut();
  app.signedIn = false;
  app.profile = null;
}

/** Après suppression du compte : on oublie la session locale et le profil, sans appel réseau fragile. */
export async function afterAccountDeleted() {
  await getAuth().forgetSession();
  app.signedIn = false;
  app.profile = null;
  previewTheme(null);
}
