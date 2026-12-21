import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import ListingDetail from '../src/lib/components/ListingDetail.svelte';
import type { ListingItem, RequestItem } from '../src/lib/types';

const L: ListingItem = {
  id: 'l1', event_id: 'e1', user_id: 'owner', author_name: 'Alice', kind: 'carpool', mode: 'offer', city: 'Paris (75)', stops: ['Dijon (21)'],
  km_cost_cents: 15, legs_km: [310, 190], date_from: '2027-03-10', date_to: null, depart_time: '07:30', seats: 3, price_cents: null, description: null, status: 'active', created_at: '',
};
const route = ['Paris (75)', 'Dijon (21)', 'Lyon (69)'];
const fares = { rate_cents: 15, legs_km: [310, 190], full_car: [1880, 710], passengers: { bob: 1430 } as Record<string, number> };
const members = { owner: { name: 'Alice', avatar_url: null }, bob: { name: 'Bob Durand', avatar_url: null }, carl: { name: 'Carl', avatar_url: null } };
const pass = { request_id: 'r1', user_id: 'bob', name: 'Bob Durand', city: 'Dijon (21)', boarding_index: 1 };
const pending = (o: Partial<RequestItem> = {}): RequestItem => ({ id: 'q1', listing_id: 'l1', user_id: 'carl', author_name: 'Carl', city: 'Mâcon (71)', after_index: 1, message: 'Bonjour', status: 'pending', created_at: '', ...o });
const handlers = () => ({
  onreply: vi.fn().mockResolvedValue(undefined), onstatus: vi.fn().mockResolvedValue(undefined), ondelete: vi.fn().mockResolvedValue(undefined), ondeletereply: vi.fn().mockResolvedValue(undefined),
  onrequest: vi.fn().mockResolvedValue(undefined), onaccept: vi.fn().mockResolvedValue(undefined), ondecline: vi.fn().mockResolvedValue(undefined), onwithdraw: vi.fn().mockResolvedValue(undefined),
});
const base = (me: string, o: Record<string, unknown> = {}) => {
  const h = handlers();
  render(ListingDetail, { listing: L, replies: [], me: { id: me, role: 'user' }, route, fares, passengers: [], requests: [], members, searchCities: async () => [], ...h, ...o });
  return h;
};

describe('places en avatars', () => {
  it('T1730 : une pastille « + » par place libre pour un autre membre', () => {
    base('dave');
    expect(screen.getAllByRole('button', { name: /Proposer ma candidature/ })).toHaveLength(3);
  });
  it('T1731 : passager accepté = avatar (nom, ville de montée, frais) ; il reste 2 places libres', () => {
    base('dave', { passengers: [pass] });
    const list = screen.getByRole('list', { name: 'Places' });
    expect(within(list).getByText('Bob Durand')).toBeInTheDocument();
    expect(within(list).getByText(/Dijon \(21\)/)).toBeInTheDocument();
    expect(within(list).getByText('14,30 €')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /Proposer ma candidature/ })).toHaveLength(2);
  });
  it('T1732 : l’auteur voit les places libres sans bouton', () => {
    base('owner', { passengers: [pass] });
    expect(screen.queryByRole('button', { name: /Proposer ma candidature/ })).toBeNull();
    expect(screen.getByText('2 places libres')).toBeInTheDocument();
  });
  it('T1733 : annonce clôturée ou voiture pleine : pas de « + »', () => {
    base('dave', { listing: { ...L, status: 'closed' } });
    expect(screen.queryByRole('button', { name: /Proposer ma candidature/ })).toBeNull();
  });
  it('T1734 : annonce de recherche de place : pas de rangée de places', () => {
    base('dave', { listing: { ...L, mode: 'request' } });
    expect(screen.queryByRole('list', { name: 'Places' })).toBeNull();
  });
});

describe('candidature', () => {
  it('T1740 : formulaire → onrequest(ville, position, message)', async () => {
    const h = base('dave', { searchCities: async () => [{ code: '1', name: 'Mâcon', department_code: '71', department_name: 'S', postcodes: [], label: 'Mâcon (71)' }] });
    await userEvent.click(screen.getAllByRole('button', { name: /Proposer ma candidature/ })[0]!);
    await userEvent.type(screen.getByRole('combobox', { name: /Votre ville de montée/ }), 'Mâcon (71)');
    await userEvent.selectOptions(screen.getByLabelText('Je monte après'), 'Dijon (21)');
    await userEvent.type(screen.getByLabelText(/Message/), 'Bonjour');
    await userEvent.click(screen.getByRole('button', { name: 'Envoyer ma candidature' }));
    expect(h.onrequest).toHaveBeenCalledWith({ city: 'Mâcon (71)', after: 1, message: 'Bonjour' });
  });
  it('T1741 : ville vide → message, rien n’est envoyé', async () => {
    const h = base('dave');
    await userEvent.click(screen.getAllByRole('button', { name: /Proposer ma candidature/ })[0]!);
    await userEvent.click(screen.getByRole('button', { name: 'Envoyer ma candidature' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/ville de montée/);
    expect(h.onrequest).not.toHaveBeenCalled();
  });
  it('T1742 : candidature en attente → mention + retrait ; plus de « + »', async () => {
    const h = base('carl', { requests: [pending()] });
    expect(screen.getByText(/Votre candidature à Mâcon \(71\) est en attente/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Proposer ma candidature/ })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Retirer ma candidature' }));
    expect(h.onwithdraw).toHaveBeenCalledWith('q1');
  });
  it('T1743 : candidature refusée → mention', () => {
    base('carl', { requests: [pending({ status: 'declined' })] });
    expect(screen.getByText(/n’a pas été retenue/)).toBeInTheDocument();
  });
});

describe('validation par l’auteur', () => {
  it('T1750 : l’auteur voit les candidatures et valide', async () => {
    const h = base('owner', { requests: [pending()] });
    const box = screen.getByRole('region', { name: /Candidatures en attente/ });
    expect(within(box).getByText('Carl')).toBeInTheDocument();
    expect(within(box).getByText(/Mâcon \(71\)/)).toBeInTheDocument();
    expect(within(box).getByText(/après Dijon \(21\)/)).toBeInTheDocument();
    expect(within(box).getByText('Bonjour')).toBeInTheDocument();
    await userEvent.click(within(box).getByRole('button', { name: /Valider la candidature de Carl/ }));
    expect(h.onaccept).toHaveBeenCalledWith('q1');
  });
  it('T1751 : refuser', async () => {
    const h = base('owner', { requests: [pending()] });
    await userEvent.click(screen.getByRole('button', { name: /Refuser la candidature de Carl/ }));
    expect(h.ondecline).toHaveBeenCalledWith('q1');
  });
  it('T1752 : un autre membre ne voit pas la zone de validation', () => {
    base('dave', { requests: [] });
    expect(screen.queryByRole('region', { name: /Candidatures en attente/ })).toBeNull();
  });
  it('T1753 : échec de validation → message près du bouton', async () => {
    base('owner', { requests: [pending()], onaccept: vi.fn().mockRejectedValue(new Error('Plus de place disponible')) });
    await userEvent.click(screen.getByRole('button', { name: /Valider la candidature de Carl/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Plus de place disponible');
  });
});

describe('frais', () => {
  it('T1760 : tableau « voiture pleine » par point de départ + frais des passagers', () => {
    base('dave', { passengers: [pass] });
    const box = screen.getByRole('region', { name: 'Frais par personne' });
    expect(within(box).getByText(/0,15 € par km/)).toBeInTheDocument();
    expect(within(box).getByText(/Depuis Paris \(75\)/)).toBeInTheDocument();
    expect(within(box).getByText('18,80 €')).toBeInTheDocument();
    expect(within(box).getByText(/Depuis Dijon \(21\)/)).toBeInTheDocument();
    expect(within(box).getByText('7,10 €')).toBeInTheDocument();
    expect(within(box).getByText(/Bob Durand/)).toBeInTheDocument();
    expect(within(box).getByText('14,30 €')).toBeInTheDocument();
  });
  it('T1761 : sans distances → « Frais à discuter »', () => {
    base('dave', { fares: null });
    expect(screen.getByText('Frais à discuter')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Frais par personne' })).toBeNull();
  });
  it('T1762 : le conducteur est affiché avec son avatar (initiales)', () => {
    base('dave');
    expect(screen.getByRole('img', { name: 'Alice' })).toBeInTheDocument();
  });
});

describe('fiche de la voiture', () => {
  it('T1770 : voiture, motorisation et fumeur affichés', () => {
    base('dave', { listing: { ...L, car_model: 'Renault Zoé', car_type: 'electric', smoking_allowed: false } });
    expect(screen.getByText('Voiture').nextElementSibling).toHaveTextContent('Renault Zoé · Électrique');
    expect(screen.getByText('Fumeur').nextElementSibling).toHaveTextContent('Non-fumeur');
  });
  it('T1771 : fumeur accepté, sans modèle → motorisation seule', () => {
    base('dave', { listing: { ...L, car_model: null, car_type: 'hybrid', smoking_allowed: true } });
    expect(screen.getByText('Voiture').nextElementSibling).toHaveTextContent('Hybride');
    expect(screen.getByText('Fumeur').nextElementSibling).toHaveTextContent('Fumeur accepté');
  });
  it('T1772 : annonces anciennes (champs absents ou null) → aucune ligne', () => {
    base('dave');
    expect(screen.queryByText('Voiture')).toBeNull();
    expect(screen.queryByText('Fumeur')).toBeNull();
  });
  it('T1773 : le modèle est du texte, jamais du HTML', () => {
    const { container } = render(ListingDetail, { listing: { ...L, car_model: '<img src=x onerror=alert(1)>' }, replies: [], me: { id: 'dave', role: 'user' }, ...handlers() });
    expect(container.querySelector('img[src="x"]')).toBeNull();
  });
});
