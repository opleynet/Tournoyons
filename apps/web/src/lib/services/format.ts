import type { Cadence } from '../types';

const fmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

export const formatDate = (iso: string): string => fmt.format(new Date(`${iso}T00:00:00Z`));
export const formatRange = (from: string, to: string): string =>
  from === to ? formatDate(from) : `${formatDate(from)} au ${formatDate(to)}`;

export function safeHttpsUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' ? u.href : null;
  } catch {
    return null;
  }
}

const CADENCE: Record<Cadence, string> = { blitz: 'Blitz', rapid: 'Rapide', classic: 'Classique' };
export const cadenceLabel = (c: Cadence | null | undefined): string => (c ? CADENCE[c] : '');

export const dayAndMonth = (iso: string) => {
  const d = new Date(`${iso}T00:00:00Z`);
  return {
    day: String(d.getUTCDate()),
    month: new Intl.DateTimeFormat('fr-FR', { month: 'short', timeZone: 'UTC' }).format(d).replace('.', ''),
  };
};
