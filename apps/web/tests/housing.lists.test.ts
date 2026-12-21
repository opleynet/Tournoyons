import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/svelte';
import ListingResults from '../src/lib/components/ListingResults.svelte';
import ListingColumns from '../src/lib/components/ListingColumns.svelte';
import HistoryList from '../src/lib/components/HistoryList.svelte';
import type { HistoryItem, ListingItem, ListingWithEvent } from '../src/lib/types';

const home = (o: Partial<ListingItem> = {}): ListingItem => ({
  id: '22222222-2222-4222-8222-222222222222', event_id: 'e1', user_id: 'u1', author_name: 'Alice', kind: 'housing', mode: 'offer', city: 'Lyon 3e',
  date_from: '2027-03-09', date_to: '2027-03-13', depart_time: null, seats: 4, price_cents: 2000, description: null, status: 'active', created_at: '',
  bedrooms: 2, beds: 3, area_m2: 45, photos: ['https://x.supabase.co/a.jpg', 'https://x.supabase.co/b.jpg'], ...o,
});
const withEvent = (l: ListingItem): ListingWithEvent => ({ ...l, event: { id: 'e1', name: 'Open de Lyon', city: 'Lyon', country: 'FR', start_date: '2027-03-10', end_date: '2027-03-12', department: '69', region: '84' } });
const results = (items: ListingItem[], kind: 'housing' | 'carpool' = 'housing') =>
  render(ListingResults, { kind, result: { items: items.map(withEvent), page: 1, pageSize: 20, total: items.length }, loading: false, error: null, onretry: () => {}, pageHref: () => '#' });
const columns = (items: ListingItem[]) => render(ListingColumns, { eventId: 'e1', listings: items, signedIn: true, ready: true, loading: false, error: null, onretry: () => {} });

describe('liste des hébergements (page Hébergement)', () => {
  it('T2150 : vignette de la photo principale, résumé du logement, prix par nuit', () => {
    results([home()]);
    expect(screen.getByRole('img', { name: 'Photo de l’hébergement à Lyon 3e' })).toHaveAttribute('src', 'https://x.supabase.co/a.jpg');
    expect(screen.getByText('2 chambres · 3 lits · 45 m²')).toBeInTheDocument();
    expect(screen.getByText('20 € par nuit et par personne')).toBeInTheDocument();
  });
  it('T2150b : ville et quartier affichés ensemble dans la liste', () => {
    results([home({ district: 'Part-Dieu' })]);
    expect(screen.getByText('Lyon 3e (Part-Dieu)')).toBeInTheDocument();
  });
  it('T2151 : sans photo : pas d’image ; ancienne annonce : pas de résumé', () => {
    results([home({ photos: [], bedrooms: null, beds: null, area_m2: null })]);
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.queryByText(/chambre/)).toBeNull();
  });
  it('T2152 : une seule vignette par annonce (la principale), image chargée à la demande', () => {
    const { container } = results([home()]);
    expect(container.querySelectorAll('img')).toHaveLength(1);
    expect(container.querySelector('img')).toHaveAttribute('loading', 'lazy');
  });
  it('T2153 : covoiturage : aucune vignette', () => {
    results([home({ kind: 'carpool', date_to: null, depart_time: '07:30', photos: [], bedrooms: null, beds: null, area_m2: null, price_cents: 1500 })], 'carpool');
    expect(screen.queryByRole('img')).toBeNull();
  });
});

describe('liste des hébergements (fiche du tournoi)', () => {
  it('T2154 : colonne Hébergements : vignette, résumé, prix par nuit', () => {
    columns([home()]);
    const col = screen.getAllByRole('region')[1]!;
    expect(within(col).getByRole('img', { name: 'Photo de l’hébergement à Lyon 3e' })).toHaveAttribute('src', 'https://x.supabase.co/a.jpg');
    expect(within(col).getByText('2 chambres · 3 lits · 45 m²')).toBeInTheDocument();
    expect(within(col).getByText('20 € par nuit et par personne')).toBeInTheDocument();
  });
});

describe('historique : hébergements', () => {
  const item = (o: Partial<HistoryItem> = {}): HistoryItem => ({
    at: '2027-03-01T10:00:00Z',
    listing: { id: 'l1', kind: 'housing', mode: 'offer', city: 'Lyon 3e', date_from: '2027-03-09', date_to: '2027-03-13', seats: 4, status: 'active' },
    event: { id: 'e1', name: 'Open de Lyon', city: 'Lyon', country: 'FR', start_date: '2027-03-10', end_date: '2027-03-12' }, ...o,
  });
  const list = (items: HistoryItem[], section: 'candidatures' | 'trajets') =>
    render(HistoryList, { section, result: { items, page: 1, pageSize: 20, total: items.length }, loading: false, error: null, onretry: () => {}, pageHref: () => '#', today: '2027-04-01' });
  it('T2155 : candidature d’hébergement : statut, pas de « Je monte à »', () => {
    list([item({ request: { id: 'q1', status: 'pending', city: 'Lyon 3e' } })], 'candidatures');
    expect(screen.getByText('En attente')).toBeInTheDocument();
    expect(screen.queryByText(/Je monte à/)).toBeNull();
  });
  it('T2156 : rôles « Hébergeur » et « Invité » pour un hébergement ; « Conducteur » et « Passager » pour un covoiturage', () => {
    list([item({ role: 'author' }), item({ role: 'passenger', listing: { ...item().listing, id: 'l2' } }),
      item({ role: 'author', listing: { ...item().listing, id: 'l3', kind: 'carpool' } }), item({ role: 'passenger', listing: { ...item().listing, id: 'l4', kind: 'carpool' } })], 'trajets');
    for (const t of ['Hébergeur', 'Invité', 'Conducteur', 'Passager']) expect(screen.getAllByText(t)).toHaveLength(1);
  });
  it('T2157 : candidature de covoiturage : « Je monte à » conservé', () => {
    list([item({ listing: { ...item().listing, kind: 'carpool' }, request: { id: 'q1', status: 'accepted', city: 'Mâcon (71)' } })], 'candidatures');
    expect(screen.getByText('Je monte à Mâcon (71)')).toBeInTheDocument();
  });
});
