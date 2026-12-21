/** Sports proposables sur le site : ceux qu'un membre peut cocher dans son profil. */
export type SiteSport = 'chess' | 'poker';
export const SPORT_OPTIONS: { id: SiteSport; label: string; glyph: string }[] = [
  { id: 'chess', label: 'Échecs', glyph: '♞' },
  { id: 'poker', label: 'Poker', glyph: '♠' },
];
const IDS = SPORT_OPTIONS.map((o) => o.id) as string[];

/** Valeur du cookie « sport » lue côté serveur : valeurs connues seulement, échecs par défaut. */
export const sportFromCookie = (v: string | undefined): SiteSport => (v && IDS.includes(v) ? (v as SiteSport) : 'chess');

/** Sport affiché : le choix courant s'il est coché dans le profil, sinon le premier sport coché. */
export function effectiveSport(current: string, mine: string[]): SiteSport {
  if (!mine.length || mine.includes(current)) return sportFromCookie(current);
  return sportFromCookie(SPORT_OPTIONS.find((o) => mine.includes(o.id))?.id);
}

/** Nouvelle liste après une case cochée/décochée (ordre canonique) ; null si elle ne laisserait aucun sport. */
export function nextSports(mine: string[], id: string, on: boolean): SiteSport[] | null {
  const set = new Set(mine);
  if (on) set.add(id); else set.delete(id);
  const next = SPORT_OPTIONS.filter((o) => set.has(o.id)).map((o) => o.id);
  return next.length ? next : null;
}

/** Cookie d'affichage : permet au serveur de lister les tournois du bon sport dès le premier rendu. */
export const sportCookie = (s: SiteSport): string => `sport=${s}; Path=/; Max-Age=31536000; SameSite=Lax; Secure`;
