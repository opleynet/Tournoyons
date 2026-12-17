/** Chemin de retour après connexion : uniquement un chemin interne (pas de redirection ouverte). */
export function safeReturnPath(raw: string | null | undefined): string {
  if (!raw || typeof raw !== 'string') return '/';
  if (!raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\')) return '/';
  if (/[\u0000-\u001f]/.test(raw)) return '/';
  if (raw === '/connexion' || raw.startsWith('/connexion?')) return '/';
  return raw;
}
