import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import ListingSearchBar from '../src/lib/components/ListingSearchBar.svelte';
import ListingResults from '../src/lib/components/ListingResults.svelte';
import { EMPTY_LISTING_FILTERS } from '../src/lib/services/listingFilters';
import type { FranceGeo, ListingWithEvent } from '../src/lib/types';

const geo: FranceGeo = { regions: [
  { code: '84', name: 'Auvergne-Rhône-Alpes', departments: [{ code: '69', name: 'Rhône' }, { code: '38', name: 'Isère' }] },
  { code: '93', name: 'Provence-Alpes-Côte d’Azur', departments: [{ code: '13', name: 'Bouches-du-Rhône' }] },
] };
const item = (o: Partial<ListingWithEvent> = {}): ListingWithEvent => ({
  id: '11111111-1111-4111-8111-111111111111', event_id: 'e1', user_id: 'u1', author_name: 'Alice', kind: 'carpool', mode: 'offer', city: 'Dijon',
  date_from: '2027-03-11', date_to: null, depart_time: '07:30', seats: 3, price_cents: 1500, description: null, status: 'active', created_at: '',
  event: { id: 'e1', name: 'Open de Lyon', city: 'Lyon', country: 'FR', start_date: '2027-03-10', end_date: '2027-03-12', department: '69', region: '84' }, ...o,
});

describe('ListingSearchBar', () => {
  it('T1460 : champs Région, Département, Tournoi, À partir du', () => {
    render(ListingSearchBar, { filters: EMPTY_LISTING_FILTERS, geo, onsearch: vi.fn() });
    for (const l of ['Région', 'Département', 'Tournoi', 'À partir du']) expect(screen.getByLabelText(l)).toBeInTheDocument();
  });
  it('T1461 : département filtré par région ; département choisi → région remplie', async () => {
    render(ListingSearchBar, { filters: EMPTY_LISTING_FILTERS, geo, onsearch: vi.fn() });
    await userEvent.selectOptions(screen.getByLabelText('Région'), '84');
    expect(screen.queryByRole('option', { name: '13 – Bouches-du-Rhône' })).toBeNull();
    await userEvent.selectOptions(screen.getByLabelText('Région'), '');
    await userEvent.selectOptions(screen.getByLabelText('Département'), '13');
    expect(screen.getByLabelText('Région')).toHaveValue('93');
  });
  it('T1462 : changer de région efface un département incompatible', async () => {
    render(ListingSearchBar, { filters: { ...EMPTY_LISTING_FILTERS, region: '84', department: '69' }, geo, onsearch: vi.fn() });
    await userEvent.selectOptions(screen.getByLabelText('Région'), '93');
    expect(screen.getByLabelText('Département')).toHaveValue('');
  });
  it('T1463 : la recherche renvoie les critères, page remise à 1', async () => {
    const onsearch = vi.fn();
    render(ListingSearchBar, { filters: { ...EMPTY_LISTING_FILTERS, page: 4 }, geo, onsearch });
    await userEvent.selectOptions(screen.getByLabelText('Région'), '84');
    await userEvent.selectOptions(screen.getByLabelText('Département'), '38');
    await userEvent.type(screen.getByLabelText('Tournoi'), 'open');
    await userEvent.click(screen.getByRole('button', { name: 'Rechercher' }));
    expect(onsearch).toHaveBeenCalledWith(expect.objectContaining({ region: '84', department: '38', q: 'open', page: 1 }));
  });
  it('T1464 : géographie indisponible → recherche par tournoi et date seulement', () => {
    render(ListingSearchBar, { filters: EMPTY_LISTING_FILTERS, geo: null, onsearch: vi.fn() });
    expect(screen.queryByLabelText('Région')).toBeNull();
    expect(screen.getByLabelText('Tournoi')).toBeInTheDocument();
  });
});

describe('ListingResults', () => {
  const base = { kind: 'carpool' as const, loading: false, error: null, onretry: () => {}, pageHref: (p: number) => `/covoiturage?page=${p}` };
  it('T1470 : annonces dans l’ordre reçu, avec tournoi, date et lien vers l’annonce', () => {
    render(ListingResults, { ...base, result: { items: [item(), item({ id: '22222222-2222-4222-8222-222222222222', city: 'Nice' })], page: 1, pageSize: 20, total: 2 } });
    const rows = screen.getAllByRole('listitem');
    expect(rows).toHaveLength(2);
    expect(within(rows[0]!).getByText('Dijon')).toBeInTheDocument();
    expect(within(rows[0]!).getByRole('link', { name: /Open de Lyon/ })).toHaveAttribute('href', '/tournois/e1');
    expect(within(rows[0]!).getByText('11 mars 2027 à 07:30')).toBeInTheDocument();
    expect(within(rows[0]!).getByText(/3 places/)).toBeInTheDocument();
    expect(within(rows[0]!).getByRole('link', { name: /Voir le covoiturage/ })).toHaveAttribute('href', '/annonces/11111111-1111-4111-8111-111111111111');
  });
  it('T1470b : trajet avec étapes', () => {
    render(ListingResults, { ...base, result: { items: [item({ city: 'Paris (75)', stops: ['Dijon (21)'] })], page: 1, pageSize: 20, total: 1 } });
    expect(screen.getByText('Paris (75) → Dijon (21)')).toBeInTheDocument();
  });
  it('T1471 : total, aucun résultat, clôturée, demande', () => {
    const { rerender } = render(ListingResults, { ...base, result: { items: [item({ status: 'closed', mode: 'request' })], page: 1, pageSize: 20, total: 41 } });
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('41 covoiturages');
    expect(screen.getByText('Clôturée')).toBeInTheDocument();
    expect(screen.getByText('Je cherche une place')).toBeInTheDocument();
    void rerender({ ...base, result: { items: [], page: 1, pageSize: 20, total: 0 } });
  });
  it('T1472 : aucun résultat', () => {
    render(ListingResults, { ...base, kind: 'housing', result: { items: [], page: 1, pageSize: 20, total: 0 } });
    expect(screen.getByText(/Aucun hébergement/)).toBeInTheDocument();
  });
  it('T1473 : pagination par numéros', () => {
    render(ListingResults, { ...base, result: { items: [item()], page: 2, pageSize: 20, total: 100 } });
    expect(screen.getByRole('link', { name: 'Page 3' })).toHaveAttribute('href', '/covoiturage?page=3');
  });
  it('T1474 : chargement, erreur et nouvelle tentative', async () => {
    const onretry = vi.fn();
    const { rerender } = render(ListingResults, { ...base, result: null, loading: true });
    expect(screen.getByRole('status')).toHaveTextContent('Chargement');
    await rerender({ ...base, result: null, error: 'Impossible de joindre le serveur.', onretry });
    await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(onretry).toHaveBeenCalled();
  });
  it('T1475 : texte piégé non interprété', () => {
    const { container } = render(ListingResults, { ...base, result: { items: [item({ city: '<img src=x onerror=alert(1)>', event: { ...item().event, name: '<b>x</b>' } })], page: 1, pageSize: 20, total: 1 } });
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('b')).toBeNull();
  });
});
