const LABELS: Record<string, string> = { chess: 'Échecs', poker: 'Poker', table_tennis: 'Tennis de table', badminton: 'Badminton' };
export const sportLabel = (sport: string): string => LABELS[sport] ?? sport;

/** Un compteur null signifie « module pas encore disponible ». */
export const formatCount = (n: number | null): string => (n === null ? 'Bientôt' : new Intl.NumberFormat('fr-FR').format(n));

export const pluralTournaments = (n: number): string => `${formatCount(n)} tournoi${n > 1 ? 's' : ''} à venir`;
