/**
 * Chemin de retour après connexion : uniquement un chemin interne (pas de redirection ouverte).
 * `fallback` est renvoyé quand la valeur est absente ou refusée.
 */
export function safeReturnPath(raw: string | null | undefined, fallback = '/'): string {
  if (!raw || typeof raw !== 'string') return fallback;
  if (!raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\')) return fallback;
  if (/[\u0000-\u001f]/.test(raw)) return fallback;
  if (raw === '/connexion' || raw.startsWith('/connexion?')) return fallback;
  return raw;
}

/** Où aller après une connexion réussie : la page demandée au départ, sinon l'accueil. */
export const afterLoginPath = (raw: string | null | undefined): string => safeReturnPath(raw, '/');
