import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/svelte';
import ListingColumns from '../src/lib/components/ListingColumns.svelte';
import type { ListingItem } from '../src/lib/types';

const L = (o: Partial<ListingItem> = {}): ListingItem => ({
  id: '11111111-1111-4111-8111-111111111111', event_id: 'e1', user_id: 'u1', author_name: 'Alice', kind: 'carpool', mode: 'offer',
  city: 'Lyon', date_from: '2027-03-10', date_to: null, depart_time: '07:30', seats: 3, price_cents: 1500, description: null, status: 'active', created_at: '', ...o,
});
const H = (o: Partial<ListingItem> = {}) => L({ id: '22222222-2222-4222-8222-222222222222', kind: 'housing', city: 'Paris 11e', date_from: '2027-03-09', date_to: '2027-03-12', depart_time: null, seats: 2, price_cents: 0, ...o });
const base = { eventId: 'e1', signedIn: true, ready: true, loading: false, error: null, onretry: () => {} };

describe('ListingColumns', () => {
  it('T1400 : deux colonnes, covoiturages puis hébergements, bouton « Proposer » en tête de chacune', () => {
    render(ListingColumns, { ...base, listings: [L(), H()] });
    const regions = screen.getAllByRole('region');
    expect(regions).toHaveLength(2);
    expect(within(regions[0]!).getByRole('heading', { name: /Covoiturages/ })).toBeInTheDocument();
    expect(within(regions[1]!).getByRole('heading', { name: /Hébergements/ })).toBeInTheDocument();
    expect(within(regions[0]!).getByRole('link', { name: 'Proposer un covoiturage' })).toHaveAttribute('href', '/tournois/e1/covoiturage/nouveau');
    expect(within(regions[1]!).getByRole('link', { name: 'Proposer un hébergement' })).toHaveAttribute('href', '/tournois/e1/hebergement/nouveau');
    // le bouton précède la liste
    const first = regions[0]!.querySelector('a, ul')!;
    expect(first.tagName).toBe('A');
  });
  it('T1401 : chaque annonce dans sa colonne avec lien « Voir … »', () => {
    render(ListingColumns, { ...base, listings: [L(), H()] });
    const [cars, homes] = screen.getAllByRole('region');
    expect(within(cars!).getByText('Lyon')).toBeInTheDocument();
    expect(within(cars!).queryByText('Paris 11e')).toBeNull();
    expect(within(cars!).getByRole('link', { name: /Voir le covoiturage/ })).toHaveAttribute('href', '/annonces/11111111-1111-4111-8111-111111111111');
    expect(within(homes!).getByRole('link', { name: /Voir l’hébergement/ })).toHaveAttribute('href', '/annonces/22222222-2222-4222-8222-222222222222');
    expect(within(cars!).getByText(/3 places/)).toBeInTheDocument();
    expect(within(cars!).getByText('15 €')).toBeInTheDocument();
    expect(within(homes!).getByText(/2 couchages/)).toBeInTheDocument();
    expect(within(homes!).getByText('Gratuit')).toBeInTheDocument();
    expect(within(cars!).getByText(/Alice/)).toBeInTheDocument();
  });
  it('T1407 : les étapes du covoiturage s’affichent dans le trajet', () => {
    render(ListingColumns, { ...base, listings: [L({ stops: ['Dijon (21)', 'Mâcon (71)'], city: 'Paris (75)' })] });
    expect(screen.getByText('Paris (75) → Dijon (21) → Mâcon (71)')).toBeInTheDocument();
  });
  it('T1402 : compteurs et message de liste vide', () => {
    render(ListingColumns, { ...base, listings: [L(), L({ id: '33333333-3333-4333-8333-333333333333' })] });
    const [cars, homes] = screen.getAllByRole('region');
    expect(within(cars!).getByRole('heading')).toHaveTextContent('Covoiturages (2)');
    expect(within(homes!).getByRole('heading')).toHaveTextContent('Hébergements (0)');
    expect(within(homes!).getByText(/Aucun hébergement/)).toBeInTheDocument();
  });
  it('T1403 : demande et annonce clôturée signalées', () => {
    render(ListingColumns, { ...base, listings: [L({ mode: 'request' }), L({ id: '44444444-4444-4444-8444-444444444444', status: 'closed' })] });
    expect(screen.getByText('Je cherche une place')).toBeInTheDocument();
    expect(screen.getByText('Clôturée')).toBeInTheDocument();
  });
  it('T1404 : non connecté → invitation à se connecter, pas de liste', () => {
    render(ListingColumns, { ...base, signedIn: false, listings: [] });
    const link = screen.getByRole('link', { name: /Connectez-vous/ });
    expect(link).toHaveAttribute('href', expect.stringContaining('/connexion?retour='));
    expect(screen.queryByRole('link', { name: 'Proposer un covoiturage' })).toBeNull();
  });
  it('T1405 : chargement et erreur', async () => {
    const { rerender } = render(ListingColumns, { ...base, loading: true, listings: [] });
    expect(screen.getByRole('status')).toHaveTextContent('Chargement');
    await rerender({ ...base, loading: false, error: 'Impossible de joindre le serveur.', listings: [] });
    expect(screen.getByRole('alert')).toHaveTextContent('Impossible de joindre');
    expect(screen.getByRole('button', { name: 'Réessayer' })).toBeInTheDocument();
  });
  it('T1406 : un nom piégé reste du texte', () => {
    const { container } = render(ListingColumns, { ...base, listings: [L({ city: '<img src=x onerror=alert(1)>' })] });
    expect(container.querySelector('img')).toBeNull();
  });
});
