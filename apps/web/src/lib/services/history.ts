import type { HistoryItem, HistorySection } from '../types';

export const HISTORY_TABS: { section: HistorySection; href: string; label: string; noun: [string, string]; empty: string }[] = [
  { section: 'annonces', href: '/historique/annonces', label: 'Mes annonces', noun: ['annonce', 'annonces'], empty: 'Aucune annonce publiée pour l’instant.' },
  { section: 'candidatures', href: '/historique/candidatures', label: 'Mes candidatures', noun: ['candidature', 'candidatures'], empty: 'Aucune candidature pour l’instant.' },
  { section: 'reponses', href: '/historique/reponses', label: 'Mes réponses', noun: ['réponse', 'réponses'], empty: 'Aucune réponse publiée pour l’instant.' },
  { section: 'trajets', href: '/historique/trajets', label: 'Mes trajets passés', noun: ['trajet', 'trajets'], empty: 'Aucun trajet passé pour l’instant.' },
];

export const isHistorySection = (s: string): s is HistorySection => HISTORY_TABS.some((t) => t.section === s);

export function historyTitle(l: HistoryItem['listing']): string {
  if (l.kind === 'housing') return `Hébergement à ${l.city}`;
  return l.mode === 'request' ? `Recherche de place depuis ${l.city}` : `Covoiturage au départ de ${l.city}`;
}

const REQUEST_LABELS = { pending: 'En attente', accepted: 'Acceptée', declined: 'Refusée', withdrawn: 'Retirée' } as const;

/** Statut affiché : celui de la candidature, sinon « Clôturée » / « Tournoi terminé » / « En cours ». */
export function itemStatus(i: HistoryItem, today: string): string {
  if (i.request) return REQUEST_LABELS[i.request.status];
  if (i.listing.status === 'closed') return 'Clôturée';
  return i.event.end_date < today ? 'Tournoi terminé' : 'En cours';
}
