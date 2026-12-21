import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/svelte';
import HistoryTabs from '../src/lib/components/HistoryTabs.svelte';
import HistoryList from '../src/lib/components/HistoryList.svelte';
import { HISTORY_TABS, historyTitle, isHistorySection, itemStatus } from '../src/lib/services/history';
import type { HistoryItem, HistorySection, Page } from '../src/lib/types';

const base = (o: Partial<HistoryItem> = {}): HistoryItem => ({
  at: '2026-12-01T10:00:00Z',
  listing: { id: 'l1', kind: 'carpool', mode: 'offer', city: 'Paris (75)', date_from: '2027-03-10', date_to: null, seats: 3, status: 'active' },
  event: { id: 'e1', name: 'Open de Lyon', city: 'Lyon', country: 'FR', start_date: '2027-03-10', end_date: '2027-03-12' },
  ...o,
});
const page = (items: HistoryItem[], total = items.length): Page<HistoryItem> => ({ items, page: 1, pageSize: 20, total });
const props = (o: Record<string, unknown> = {}) => ({ section: 'annonces' as HistorySection, result: page([base()]), loading: false, error: null, onretry: vi.fn(), pageHref: (p: number) => `?page=${p}`, today: '2026-12-21', ...o });

describe('services historique', () => {
  it('T1900 : quatre rubriques dans l’ordre, avec leur adresse', () => {
    expect(HISTORY_TABS.map((t) => [t.section, t.href, t.label])).toEqual([
      ['annonces', '/historique/annonces', 'Mes annonces'],
      ['candidatures', '/historique/candidatures', 'Mes candidatures'],
      ['reponses', '/historique/reponses', 'Mes réponses'],
      ['trajets', '/historique/trajets', 'Mes trajets passés'],
    ]);
    expect(isHistorySection('trajets')).toBe(true);
    expect(isHistorySection('admin')).toBe(false);
  });
  it('T1901 : titre de la ligne', () => {
    expect(historyTitle(base().listing)).toBe('Covoiturage au départ de Paris (75)');
    expect(historyTitle({ ...base().listing, mode: 'request' })).toBe('Recherche de place depuis Paris (75)');
    expect(historyTitle({ ...base().listing, kind: 'housing', city: 'Lyon' })).toBe('Hébergement à Lyon');
  });
  it('T1902 : statut — candidature, annonce, tournoi terminé', () => {
    expect(itemStatus(base({ request: { id: 'r', status: 'pending', city: 'X' } }), '2026-12-21')).toBe('En attente');
    expect(itemStatus(base({ request: { id: 'r', status: 'accepted', city: 'X' } }), '2026-12-21')).toBe('Acceptée');
    expect(itemStatus(base({ request: { id: 'r', status: 'declined', city: 'X' } }), '2026-12-21')).toBe('Refusée');
    expect(itemStatus(base({ request: { id: 'r', status: 'withdrawn', city: 'X' } }), '2026-12-21')).toBe('Retirée');
    expect(itemStatus(base(), '2026-12-21')).toBe('En cours');
    expect(itemStatus(base({ listing: { ...base().listing, status: 'closed' } }), '2026-12-21')).toBe('Clôturée');
    expect(itemStatus(base({ event: { ...base().event, end_date: '2026-11-01' } }), '2026-12-21')).toBe('Tournoi terminé');
    expect(itemStatus(base({ event: { ...base().event, end_date: '2026-12-21' } }), '2026-12-21')).toBe('En cours');
  });
});

describe('HistoryTabs', () => {
  it('T1910 : quatre onglets, l’onglet courant est marqué', () => {
    render(HistoryTabs, { path: '/historique/candidatures' });
    const nav = screen.getByRole('navigation', { name: 'Historique' });
    expect(within(nav).getAllByRole('link')).toHaveLength(4);
    expect(within(nav).getByRole('link', { name: 'Mes candidatures' })).toHaveAttribute('aria-current', 'page');
    expect(within(nav).getByRole('link', { name: 'Mes annonces' })).not.toHaveAttribute('aria-current');
  });
});

describe('HistoryList', () => {
  it('T1920 : chargement, erreur avec « Réessayer »', async () => {
    const { unmount } = render(HistoryList, props({ loading: true, result: null }));
    expect(screen.getByRole('status')).toHaveTextContent('Chargement');
    unmount();
    const p = props({ error: 'Chargement impossible', result: null });
    render(HistoryList, p);
    expect(screen.getByRole('alert')).toHaveTextContent('Chargement impossible');
    screen.getByRole('button', { name: 'Réessayer' }).click();
    expect(p.onretry).toHaveBeenCalled();
  });
  it('T1921 : vide → message propre à la rubrique et lien vers les tournois', () => {
    render(HistoryList, props({ result: page([]), section: 'candidatures' }));
    expect(screen.getByText(/Aucune candidature/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /tournois/i })).toHaveAttribute('href', '/tournois');
  });
  it('T1922 : annonce → titre, quand, tournoi, statut, lien vers l’annonce', () => {
    render(HistoryList, props());
    const li = screen.getByRole('listitem');
    expect(within(li).getByText('Covoiturage au départ de Paris (75)')).toBeInTheDocument();
    expect(within(li).getByText('En cours')).toBeInTheDocument();
    expect(within(li).getByRole('link', { name: 'Open de Lyon' })).toHaveAttribute('href', '/tournois/e1');
    expect(within(li).getByRole('link', { name: /Voir l’annonce/ })).toHaveAttribute('href', '/annonces/l1');
    expect(within(li).getByText(/10 mars 2027/)).toBeInTheDocument();
  });
  it('T1923 : candidature → ville de montée et statut', () => {
    render(HistoryList, props({ section: 'candidatures', result: page([base({ request: { id: 'r', status: 'accepted', city: 'Mâcon (71)' } })]) }));
    expect(screen.getByText(/Je monte à Mâcon \(71\)/)).toBeInTheDocument();
    expect(screen.getByText('Acceptée')).toBeInTheDocument();
  });
  it('T1924 : réponse → texte affiché tel quel (jamais interprété comme du HTML)', () => {
    const { container } = render(HistoryList, props({ section: 'reponses', result: page([base({ reply: { id: 'p', body: '<img src=x onerror=alert(1)> Bonjour' } })]) }));
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByText(/Bonjour/)).toBeInTheDocument();
  });
  it('T1925 : trajet passé → rôle', () => {
    render(HistoryList, props({ section: 'trajets', result: page([base({ role: 'author' }), base({ role: 'passenger', listing: { ...base().listing, id: 'l2' } })]) }));
    expect(screen.getByText('Conducteur')).toBeInTheDocument();
    expect(screen.getByText('Passager')).toBeInTheDocument();
  });
  it('T1926 : total et pagination numérotée', () => {
    render(HistoryList, props({ result: { items: [base()], page: 2, pageSize: 20, total: 45 } }));
    expect(screen.getByText('45 annonces')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Pagination' })).toBeInTheDocument();
  });
});
