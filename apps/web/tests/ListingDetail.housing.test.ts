import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import ListingDetail from '../src/lib/components/ListingDetail.svelte';
import type { ListingItem, StayInfo, StayItem } from '../src/lib/types';

const H: ListingItem = {
  id: 'h1', event_id: 'e1', user_id: 'owner', author_name: 'Alice', kind: 'housing', mode: 'offer', city: 'Lyon 3e', date_from: '2027-03-09', date_to: '2027-03-13',
  depart_time: null, seats: 4, price_cents: 2000, description: null, status: 'active', created_at: '', bedrooms: 2, beds: 3, area_m2: 45,
  photos: ['https://x.supabase.co/a.jpg', 'https://x.supabase.co/b.jpg', 'https://x.supabase.co/c.jpg'],
};
const members = { owner: { name: 'Alice', avatar_url: null }, bob: { name: 'Bob Durand', avatar_url: null }, carl: { name: 'Carl', avatar_url: null } };
const guest = { request_id: 'r1', user_id: 'bob', name: 'Bob Durand', arrive: '2027-03-10', depart: '2027-03-12', guests: 2, nights: 2, total_cents: 8000 };
const pending = (o: Partial<StayItem> = {}): StayItem => ({ id: 'q1', listing_id: 'h1', user_id: 'carl', author_name: 'Carl', arrive: '2027-03-11', depart: '2027-03-13', guests: 1, message: 'Bonjour', status: 'pending', created_at: '', ...o });
const stay = (o: Partial<StayInfo> = {}): StayInfo => ({ address: null, guests: [], requests: [], full: false, ...o });
const handlers = () => ({
  onreply: vi.fn().mockResolvedValue(undefined), onstatus: vi.fn().mockResolvedValue(undefined), ondelete: vi.fn().mockResolvedValue(undefined), ondeletereply: vi.fn().mockResolvedValue(undefined),
  onrequeststay: vi.fn().mockResolvedValue(undefined), onacceptstay: vi.fn().mockResolvedValue(undefined), ondeclinestay: vi.fn().mockResolvedValue(undefined), onwithdrawstay: vi.fn().mockResolvedValue(undefined),
});
const view = (me: string, o: Record<string, unknown> = {}) => {
  const h = handlers();
  render(ListingDetail, { listing: H, replies: [], me: { id: me, role: 'user' }, members, stay: stay(), ...h, ...o });
  return h;
};
const plus = () => screen.queryByRole('button', { name: 'Proposer ma candidature pour un séjour' });

describe('fiche d’un hébergement : logement et photos', () => {
  it('T2130 : caractéristiques, prix par nuit et par personne, couchages', () => {
    view('dave');
    expect(screen.getByText('Logement').nextElementSibling).toHaveTextContent('2 chambres · 3 lits · 45 m²');
    expect(screen.getByText('Prix').nextElementSibling).toHaveTextContent('20 € par nuit et par personne');
    expect(screen.getByText('Couchages').nextElementSibling).toHaveTextContent('4 couchages');
    expect(screen.getByText('Quand').nextElementSibling).toHaveTextContent('9 mars 2027 au 13 mars 2027');
  });
  it('T2131 : galerie : photo principale, miniatures, changement de photo affichée', async () => {
    view('dave');
    expect(screen.getByRole('img', { name: 'Photo principale du logement' })).toHaveAttribute('src', 'https://x.supabase.co/a.jpg');
    expect(screen.getAllByRole('button', { name: /Voir la photo/ })).toHaveLength(3);
    await userEvent.click(screen.getByRole('button', { name: 'Voir la photo 3' }));
    expect(screen.getByRole('img', { name: 'Photo 3 du logement' })).toHaveAttribute('src', 'https://x.supabase.co/c.jpg');
  });
  it('T2132 : sans photo, pas de galerie ; ancienne annonce sans caractéristiques : pas de ligne « Logement »', () => {
    view('dave', { listing: { ...H, photos: [], bedrooms: null, beds: null, area_m2: null } });
    expect(screen.queryByRole('img', { name: /du logement/ })).toBeNull();
    expect(screen.queryByText('Logement')).toBeNull();
  });
  it('T2133 : adresse affichée à l’auteur et à l’invité validé ; sinon, une note', () => {
    const { unmount } = render(ListingDetail, { listing: H, replies: [], me: { id: 'owner', role: 'user' }, members, stay: stay({ address: '12 rue X, Lyon' }), ...handlers() });
    expect(screen.getByText('Adresse').nextElementSibling).toHaveTextContent('12 rue X, Lyon');
    unmount();
    view('dave');
    expect(screen.queryByText('Adresse')).toBeNull();
    expect(screen.getByText(/adresse précise est communiquée après validation/)).toBeInTheDocument();
  });
  it('T2134 : texte non interprété (description, message de candidature)', () => {
    const { container } = render(ListingDetail, { listing: { ...H, description: '<img src=x onerror=alert(1)>' }, replies: [], me: { id: 'owner', role: 'user' }, members, stay: stay({ requests: [pending({ message: '<b>gras</b>' })] }), ...handlers() });
    expect(container.querySelector('img[src="x"]')).toBeNull();
    expect(screen.getByText('<b>gras</b>')).toBeInTheDocument();
  });
});

describe('fiche d’un hébergement : invités et candidature', () => {
  it('T2135 : invité validé = avatar, nom, dates, couchages, total du séjour', () => {
    view('dave', { stay: stay({ guests: [guest] }) });
    const list = screen.getByRole('list', { name: 'Invités' });
    expect(within(list).getByText('Bob Durand')).toBeInTheDocument();
    expect(within(list).getByText('10 mars 2027 au 12 mars 2027')).toBeInTheDocument();
    expect(within(list).getByText('2 couchages')).toBeInTheDocument();
    expect(within(list).getByText('80 €')).toBeInTheDocument();
  });
  it('T2136 : « + » pour un autre membre ; ni pour l’auteur, ni annonce clôturée, ni complet, ni déjà invité ou candidat', () => {
    const { unmount } = render(ListingDetail, { listing: H, replies: [], me: { id: 'dave', role: 'user' }, members, stay: stay(), ...handlers() });
    expect(plus()).toBeInTheDocument();
    unmount();
    for (const [me, o] of [
      ['owner', {}], ['dave', { listing: { ...H, status: 'closed' } }], ['dave', { stay: stay({ full: true }) }],
      ['bob', { stay: stay({ guests: [guest] }) }], ['carl', { stay: stay({ requests: [pending()] }) }],
    ] as const) {
      const r = render(ListingDetail, { listing: H, replies: [], me: { id: me, role: 'user' }, members, stay: stay(), ...handlers(), ...o });
      expect(plus(), `${me} ${JSON.stringify(Object.keys(o))}`).toBeNull();
      r.unmount();
    }
  });
  it('T2137 : complet : note « Complet. »', () => {
    view('dave', { stay: stay({ full: true }) });
    expect(screen.getByText('Complet.')).toBeInTheDocument();
  });
  it('T2138 : formulaire : arrivée et départ de l’annonce par défaut, un couchage ; envoi', async () => {
    const h = view('dave');
    await userEvent.click(plus()!);
    const form = screen.getByRole('form', { name: 'Candidature' });
    expect(within(form).getByLabelText('Arrivée')).toHaveValue('2027-03-09');
    expect(within(form).getByLabelText('Départ')).toHaveValue('2027-03-13');
    expect(within(form).getByLabelText('Couchages')).toHaveValue(1);
    await userEvent.type(within(form).getByLabelText('Message (facultatif)'), 'Bonjour');
    await userEvent.click(within(form).getByRole('button', { name: 'Envoyer ma candidature' }));
    expect(h.onrequeststay).toHaveBeenCalledWith({ arrive: '2027-03-09', depart: '2027-03-13', guests: 1, message: 'Bonjour' });
  });
  it('T2139 : pas de total estimé avant validation (ni dates, ni prix à discuter)', async () => {
    view('dave');
    await userEvent.click(plus()!);
    fireEvent.input(screen.getByLabelText('Arrivée'), { target: { value: '2027-03-10' } });
    fireEvent.input(screen.getByLabelText('Départ'), { target: { value: '2027-03-12' } });
    fireEvent.input(screen.getByLabelText('Couchages'), { target: { value: '2' } });
    expect(screen.queryByText(/Total/)).toBeNull();
    expect(screen.queryByText(/80 €/)).toBeNull();
  });
  it('T2139b : invité dont le total n’est pas visible (null) : aucun montant affiché', () => {
    view('dave', { stay: stay({ guests: [{ ...guest, total_cents: null }] }) });
    const list = screen.getByRole('list', { name: 'Invités' });
    expect(within(list).getByText('2 couchages')).toBeInTheDocument();
    expect(within(list).queryByText(/€|Gratuit|Prix à discuter/)).toBeNull();
  });
  it('T2140 : dates hors annonce, départ non postérieur, couchages invalides → erreur, aucun envoi', async () => {
    const h = view('dave');
    await userEvent.click(plus()!);
    const send = () => userEvent.click(screen.getByRole('button', { name: 'Envoyer ma candidature' }));
    const set = (label: string, v: string) => fireEvent.input(screen.getByLabelText(label), { target: { value: v } });
    set('Arrivée', '2027-03-08'); await send();
    expect(screen.getByRole('alert')).toHaveTextContent('dates de l’annonce');
    set('Arrivée', '2027-03-09'); set('Départ', '2027-03-14'); await send();
    expect(screen.getByRole('alert')).toHaveTextContent('dates de l’annonce');
    set('Départ', '2027-03-09'); await send();
    expect(screen.getByRole('alert')).toHaveTextContent('au moins une nuit');
    set('Départ', '2027-03-13');
    for (const g of ['0', '5', 'x']) { set('Couchages', g); await send(); expect(screen.getByRole('alert'), g).toHaveTextContent('Couchages'); }
    expect(h.onrequeststay).not.toHaveBeenCalled();
  });
  it('T2141 : erreur renvoyée par le serveur affichée', async () => {
    const h = view('dave');
    h.onrequeststay.mockRejectedValue(new Error('Plus de couchage disponible sur ces nuits'));
    await userEvent.click(plus()!);
    await userEvent.click(screen.getByRole('button', { name: 'Envoyer ma candidature' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Plus de couchage disponible');
  });
  it('T2142 : ma candidature en attente : texte et retrait ; refusée : message', async () => {
    const h = view('carl', { stay: stay({ requests: [pending()] }) });
    expect(screen.getByText(/Votre candidature du 11 mars 2027 au 13 mars 2027 \(1 couchage\) est en attente/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Retirer ma candidature' }));
    expect(h.onwithdrawstay).toHaveBeenCalledWith('q1');
  });
  it('T2142b : candidature refusée', () => {
    view('carl', { stay: stay({ requests: [pending({ status: 'declined' })] }) });
    expect(screen.getByText(/n’a pas été retenue/)).toBeInTheDocument();
  });
  it('T2143 : l’auteur voit les candidatures en attente et valide ou refuse', async () => {
    const h = view('owner', { stay: stay({ requests: [pending()] }) });
    const box = screen.getByRole('region', { name: 'Candidatures en attente (1)' });
    expect(within(box).getByText('Carl')).toBeInTheDocument();
    expect(within(box).getByText(/11 mars 2027 au 13 mars 2027/)).toBeInTheDocument();
    expect(within(box).getByText('Bonjour')).toBeInTheDocument();
    await userEvent.click(within(box).getByRole('button', { name: 'Valider la candidature de Carl' }));
    await userEvent.click(within(box).getByRole('button', { name: 'Refuser la candidature de Carl' }));
    expect(h.onacceptstay).toHaveBeenCalledWith('q1');
    expect(h.ondeclinestay).toHaveBeenCalledWith('q1');
  });
  it('T2144 : un autre membre ne voit pas le panneau des candidatures de l’auteur', () => {
    view('dave', { stay: stay({ requests: [] }) });
    expect(screen.queryByRole('region', { name: /Candidatures en attente/ })).toBeNull();
  });
  it('T2145 : le covoiturage n’affiche rien de tout cela', () => {
    render(ListingDetail, { listing: { ...H, kind: 'carpool', city: 'Paris', date_to: null, photos: [], bedrooms: null, beds: null, area_m2: null }, replies: [], me: { id: 'dave', role: 'user' }, members, ...handlers() });
    expect(screen.queryByRole('list', { name: 'Invités' })).toBeNull();
    expect(plus()).toBeNull();
  });
});

describe('coordonnées après validation (E3h2)', () => {
  it('T2075 : section Coordonnées : téléphone et e-mail en liens, par membre', () => {
    view('bob', { contacts: { owner: { phone: '06 12 34 56 78', email: 'alice@c.fr' } } });
    const sec = screen.getByRole('region', { name: 'Coordonnées' });
    expect(within(sec).getByText('Alice')).toBeInTheDocument();
    expect(within(sec).getByRole('link', { name: '06 12 34 56 78' })).toHaveAttribute('href', 'tel:0612345678');
    expect(within(sec).getByRole('link', { name: 'alice@c.fr' })).toHaveAttribute('href', 'mailto:alice@c.fr');
  });
  it('T2076 : un seul des deux ; ou aucune coordonnée : pas de section', () => {
    const { unmount } = render(ListingDetail, { listing: H, replies: [], me: { id: 'bob', role: 'user' }, members, stay: stay(), contacts: { owner: { phone: null, email: 'alice@c.fr' } }, ...handlers() });
    const sec = screen.getByRole('region', { name: 'Coordonnées' });
    expect(within(sec).queryByText(/Téléphone/)).toBeNull();
    unmount();
    view('dave');
    expect(screen.queryByRole('region', { name: 'Coordonnées' })).toBeNull();
  });
});
