import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import ListingDetail from '../src/lib/components/ListingDetail.svelte';
import type { ListingItem, ReplyItem } from '../src/lib/types';

const listing = (o: Partial<ListingItem> = {}): ListingItem => ({
  id: 'l1', event_id: 'e1', user_id: 'owner', author_name: 'Alice', kind: 'carpool', mode: 'offer', city: 'Lyon', date_from: '2027-03-10', date_to: null,
  depart_time: '07:30', seats: 3, price_cents: 1500, description: 'Départ gare Part-Dieu', status: 'active', created_at: '', ...o,
});
const reply = (o: Partial<ReplyItem> = {}): ReplyItem => ({ id: 'r1', listing_id: 'l1', user_id: 'bob', author_name: 'Bob', body: 'Une place ?', created_at: '2027-03-01T10:00:00Z', ...o });
const handlers = () => ({ onreply: vi.fn().mockResolvedValue(undefined), onstatus: vi.fn().mockResolvedValue(undefined), ondelete: vi.fn().mockResolvedValue(undefined), ondeletereply: vi.fn().mockResolvedValue(undefined) });
const as = (userId: string, role = 'user') => ({ id: userId, role });

describe('ListingDetail', () => {
  it('T1420 : détail de l’annonce', () => {
    render(ListingDetail, { listing: listing(), replies: [], me: as('bob'), ...handlers() });
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Covoiturage au départ de Lyon');
    expect(screen.getByText('10 mars 2027 à 07:30')).toBeInTheDocument();
    expect(screen.getByText(/3 places/)).toBeInTheDocument();
    expect(screen.getByText('15 €')).toBeInTheDocument();
    expect(screen.getByText('Départ gare Part-Dieu')).toBeInTheDocument();
    expect(screen.getByText(/Alice/)).toBeInTheDocument();
  });
  it('T1420b : trajet avec étapes', () => {
    render(ListingDetail, { listing: listing({ city: 'Paris (75)', stops: ['Dijon (21)'] }), replies: [], me: as('bob'), ...handlers() });
    expect(screen.getByText('Paris (75) → Dijon (21)')).toBeInTheDocument();
    expect(screen.getByText('Trajet')).toBeInTheDocument();
  });
  it('T1421 : hébergement — titre et période', () => {
    render(ListingDetail, { listing: listing({ kind: 'housing', city: 'Paris 11e', date_from: '2027-03-09', date_to: '2027-03-12', depart_time: null, seats: 2, price_cents: 0 }), replies: [], me: as('bob'), ...handlers() });
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Hébergement à Paris 11e');
    expect(screen.getByText('9 mars 2027 au 12 mars 2027')).toBeInTheDocument();
    expect(screen.getByText(/2 couchages/)).toBeInTheDocument();
  });
  it('T1422 : réponses affichées, texte non interprété', () => {
    const { container } = render(ListingDetail, { listing: listing(), replies: [reply(), reply({ id: 'r2', body: '<img src=x onerror=alert(1)>' })], me: as('bob'), ...handlers() });
    expect(screen.getByText('Une place ?')).toBeInTheDocument();
    expect(container.querySelector('img')).toBeNull();
  });
  it('T1423 : envoyer une réponse, champ vidé', async () => {
    const h = handlers();
    render(ListingDetail, { listing: listing(), replies: [], me: as('bob'), ...h });
    await userEvent.type(screen.getByLabelText('Votre réponse'), 'Je suis intéressé');
    await userEvent.click(screen.getByRole('button', { name: 'Répondre' }));
    expect(h.onreply).toHaveBeenCalledWith('Je suis intéressé');
    expect(screen.getByLabelText('Votre réponse')).toHaveValue('');
  });
  it('T1424 : réponse vide refusée', async () => {
    const h = handlers();
    render(ListingDetail, { listing: listing(), replies: [], me: as('bob'), ...h });
    await userEvent.click(screen.getByRole('button', { name: 'Répondre' }));
    expect(h.onreply).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });
  it('T1425 : l’auteur peut clôturer et supprimer ; un autre membre non', async () => {
    const h = handlers();
    const { unmount } = render(ListingDetail, { listing: listing(), replies: [], me: as('owner'), ...h });
    await userEvent.click(screen.getByRole('button', { name: 'Clôturer l’annonce' }));
    expect(h.onstatus).toHaveBeenCalledWith('closed');
    await userEvent.click(screen.getByRole('button', { name: 'Supprimer l’annonce' }));
    await userEvent.click(screen.getByRole('button', { name: 'Confirmer la suppression' }));
    expect(h.ondelete).toHaveBeenCalled();
    unmount();
    render(ListingDetail, { listing: listing(), replies: [], me: as('bob'), ...handlers() });
    expect(screen.queryByRole('button', { name: 'Clôturer l’annonce' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Supprimer l’annonce' })).toBeNull();
  });
  it('T1426 : admin peut supprimer ; annonce clôturée → rouvrir, plus de formulaire de réponse', async () => {
    render(ListingDetail, { listing: listing({ status: 'closed' }), replies: [], me: as('admin1', 'admin'), ...handlers() });
    expect(screen.getByRole('button', { name: 'Supprimer l’annonce' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Rouvrir l’annonce' })).toBeNull();
    expect(screen.queryByLabelText('Votre réponse')).toBeNull();
    expect(screen.getByText(/plus de réponses possibles/)).toBeInTheDocument();
  });
  it('T1427 : l’auteur rouvre une annonce clôturée', async () => {
    const h = handlers();
    render(ListingDetail, { listing: listing({ status: 'closed' }), replies: [], me: as('owner'), ...h });
    await userEvent.click(screen.getByRole('button', { name: 'Rouvrir l’annonce' }));
    expect(h.onstatus).toHaveBeenCalledWith('active');
  });
  it('T1428 : supprimer une réponse — sienne, ou en tant qu’auteur de l’annonce', async () => {
    const h = handlers();
    render(ListingDetail, { listing: listing(), replies: [reply(), reply({ id: 'r2', user_id: 'carl', author_name: 'Carl', body: 'Moi aussi' })], me: as('bob'), ...h });
    const btns = screen.getAllByRole('button', { name: /Supprimer la réponse/ });
    expect(btns).toHaveLength(1);
    await userEvent.click(btns[0]!);
    expect(h.ondeletereply).toHaveBeenCalledWith('r1');
  });
  it('T1429 : l’auteur de l’annonce peut supprimer toutes les réponses', () => {
    render(ListingDetail, { listing: listing(), replies: [reply(), reply({ id: 'r2', user_id: 'carl', body: 'Moi aussi' })], me: as('owner'), ...handlers() });
    expect(screen.getAllByRole('button', { name: /Supprimer la réponse/ })).toHaveLength(2);
  });
  it('T1430 : échec d’une action → message d’erreur', async () => {
    const h = handlers();
    h.onreply.mockRejectedValue(new Error('Cette annonce est clôturée'));
    render(ListingDetail, { listing: listing(), replies: [], me: as('bob'), ...h });
    await userEvent.type(screen.getByLabelText('Votre réponse'), 'Salut');
    await userEvent.click(screen.getByRole('button', { name: 'Répondre' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('clôturée');
  });
});
