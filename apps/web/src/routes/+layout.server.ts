import { sportFromCookie } from '$lib/services/sport';

// Le sport choisi (liste de l'en-tête) vient d'un cookie d'affichage : le serveur liste ainsi les bons tournois dès le premier rendu.
export const load = ({ cookies }) => ({ sport: sportFromCookie(cookies.get('sport')) });
