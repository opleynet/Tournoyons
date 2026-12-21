import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import FederationCard from '../src/lib/components/FederationCard.svelte';
import { ApiError } from '../src/lib/api/client';
import type { FederationData, FfeRecord, FideRecord, Profile } from '../src/lib/types';

const FIDE: FideRecord = {
  source: 'FIDE', source_url: 'https://ratings.fide.com/profile/4123456', name: 'Dupont, Marie', federation: 'France',
  title: 'Candidate Master', birth_year: 1985, ratings: { standard: 1723, rapid: 1675, blitz: null },
};
const FFE: FfeRecord = {
  source: 'FFE', source_url: 'https://www.echecs.asso.fr/FicheJoueur.aspx?Id=555123', licence: 'K12345', name: 'DUPONT Marie',
  affiliation: 'A', category: 'SenF', club: 'CE Vitrolles',
  ratings: { standard: 1889, rapid: 1948, blitz: 2140 }, rating_status: { standard: 'F', rapid: 'F', blitz: 'N' },
};
const data = (o: Partial<FederationData> = {}): FederationData => ({
  fetched_at: '2026-12-20T13:00:00.000Z', key: 'k', fide: FIDE, ffe: null, warnings: [], ...o,
});
const profile = (o: Partial<Profile> = {}): Profile => ({
  id: 'u1', username: 'alice_m', display_name: null, city: null, avatar_url: null, theme: null,
  first_name: null, last_name: null, fide_id: null, ffe_licence: null, chessbar_username: null, phone: null, contact_email: null, show_federation: true, show_chessbar: true, federation_data: null,
  role: 'user', status: 'active', created_at: '2026-01-01T00:00:00Z', ...o,
});
const btn = () => screen.getByRole('button', { name: 'Enregistrer et récupérer mes infos' });

describe('FederationCard', () => {
  it('T540 : champs préremplis', () => {
    render(FederationCard, { profile: profile({ fide_id: '4123456', ffe_licence: 'K12345' }), onsave: vi.fn(), onrefresh: vi.fn() });
    expect(screen.getByLabelText('Numéro FIDE')).toHaveValue('4123456');
    expect(screen.getByLabelText('Licence FFE')).toHaveValue('K12345');
  });
  it('T541 : sans donnée → message clair', () => {
    render(FederationCard, { profile: profile(), onsave: vi.fn(), onrefresh: vi.fn() });
    expect(screen.getByText(/Aucune donnée récupérée/)).toBeInTheDocument();
  });
  it('T542 : fiche FIDE → classements, titre et SOURCE avec lien et date', () => {
    render(FederationCard, { profile: profile({ fide_id: '4123456', federation_data: data() }), onsave: vi.fn(), onrefresh: vi.fn() });
    const bloc = screen.getByRole('region', { name: 'Fiche FIDE' });
    expect(within(bloc).getByText(/Classique/)).toHaveTextContent('1723');
    expect(within(bloc).getByText(/Rapide/)).toHaveTextContent('1675');
    expect(within(bloc).getByText(/Blitz/)).toHaveTextContent('—');
    expect(within(bloc).getByText(/Candidate Master/)).toBeInTheDocument();
    const src = within(bloc).getByRole('link', { name: /ratings\.fide\.com/ });
    expect(src).toHaveAttribute('href', 'https://ratings.fide.com/profile/4123456');
    expect(src.closest('p')).toHaveTextContent('Source : FIDE');
    expect(src.closest('p')).toHaveTextContent('20 décembre 2026');
  });
  it('T543 : fiche FFE → classements nationaux, club, catégorie, licence et SOURCE', () => {
    render(FederationCard, { profile: profile({ ffe_licence: 'K12345', federation_data: data({ fide: null, ffe: FFE }) }), onsave: vi.fn(), onrefresh: vi.fn() });
    const bloc = screen.getByRole('region', { name: 'Fiche FFE' });
    expect(within(bloc).getByText(/Classique/)).toHaveTextContent('1889');
    expect(within(bloc).getByText(/Blitz/)).toHaveTextContent('2140');
    expect(within(bloc).getByText(/CE Vitrolles/)).toBeInTheDocument();
    expect(within(bloc).getByText(/K12345/)).toBeInTheDocument();
    const src = within(bloc).getByRole('link', { name: /echecs\.asso\.fr/ });
    expect(src).toHaveAttribute('href', 'https://www.echecs.asso.fr/FicheJoueur.aspx?Id=555123');
    expect(src.closest('p')).toHaveTextContent('Source : FFE');
  });
  it('T544 : FIDE et FFE présentes → les deux fiches, chacune avec sa source', () => {
    render(FederationCard, { profile: profile({ federation_data: data({ ffe: FFE }) }), onsave: vi.fn(), onrefresh: vi.fn() });
    expect(screen.getByRole('region', { name: 'Fiche FIDE' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Fiche FFE' })).toBeInTheDocument();
  });
  it('T545 : numéro FIDE → enregistre puis récupère, et affiche le résultat', async () => {
    const onsave = vi.fn().mockResolvedValue(undefined);
    const onrefresh = vi.fn().mockResolvedValue(data());
    render(FederationCard, { profile: profile(), onsave, onrefresh });
    await userEvent.type(screen.getByLabelText('Numéro FIDE'), '4123456');
    await userEvent.click(btn());
    expect(onsave).toHaveBeenCalledWith({ fide_id: '4123456', ffe_licence: null });
    expect(onrefresh).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole('status')).toHaveTextContent('Infos FIDE récupérées');
    expect(screen.getByRole('region', { name: 'Fiche FIDE' })).toBeInTheDocument();
  });
  it('T546 : licence FFE seule, joueur aussi à la FIDE → récupère tout et remplit le numéro FIDE trouvé', async () => {
    const onsave = vi.fn().mockResolvedValue(undefined);
    const onrefresh = vi.fn().mockResolvedValue(data({ ffe: FFE }));
    render(FederationCard, { profile: profile(), onsave, onrefresh });
    await userEvent.type(screen.getByLabelText('Licence FFE'), 'k12345');
    await userEvent.click(btn());
    expect(onsave).toHaveBeenCalledWith({ fide_id: null, ffe_licence: 'K12345' });
    expect(await screen.findByRole('status')).toHaveTextContent('FIDE et FFE récupérées');
    expect(screen.getByLabelText('Numéro FIDE')).toHaveValue('4123456');
    expect(screen.getByRole('status')).toHaveTextContent('Numéro FIDE trouvé');
  });
  it('T547 : licence FFE seule, pas de fiche FIDE liée → FFE seulement, explication', async () => {
    const onrefresh = vi.fn().mockResolvedValue(data({ fide: null, ffe: FFE }));
    render(FederationCard, { profile: profile(), onsave: vi.fn().mockResolvedValue(undefined), onrefresh });
    await userEvent.type(screen.getByLabelText('Licence FFE'), 'K12345');
    await userEvent.click(btn());
    expect(await screen.findByRole('status')).toHaveTextContent('Infos FFE récupérées');
    expect(screen.getByRole('status')).toHaveTextContent('Aucune fiche FIDE liée');
    expect(screen.queryByRole('region', { name: 'Fiche FIDE' })).toBeNull();
    expect(screen.getByLabelText('Numéro FIDE')).toHaveValue('');
  });
  it('T548 : une source a échoué (avertissement) → l’autre est affichée et le problème expliqué', async () => {
    const onrefresh = vi.fn().mockResolvedValue(data({ fide: null, ffe: FFE, warnings: ['FIDE_UNAVAILABLE'] }));
    render(FederationCard, { profile: profile({ fide_id: '4123456', ffe_licence: 'K12345' }), onsave: vi.fn().mockResolvedValue(undefined), onrefresh });
    await userEvent.click(btn());
    expect(await screen.findByRole('note')).toHaveTextContent('FIDE ne répond pas');
    expect(screen.getByRole('region', { name: 'Fiche FFE' })).toBeInTheDocument();
  });
  it('T549 : numéro FIDE invalide → erreur avant tout appel', async () => {
    const onsave = vi.fn();
    render(FederationCard, { profile: profile(), onsave, onrefresh: vi.fn() });
    await userEvent.type(screen.getByLabelText('Numéro FIDE'), '12ab');
    await userEvent.click(btn());
    expect(onsave).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('chiffres');
  });
  it('T550 : licence FFE invalide → erreur avant tout appel', async () => {
    const onsave = vi.fn();
    render(FederationCard, { profile: profile(), onsave, onrefresh: vi.fn() });
    await userEvent.type(screen.getByLabelText('Licence FFE'), 'a b');
    await userEvent.click(btn());
    expect(onsave).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('licence');
  });
  it.each([
    ['FIDE_NOT_FOUND', 'Aucune fiche FIDE'],
    ['FIDE_UNAVAILABLE', 'FIDE ne répond pas'],
    ['FIDE_UNREADABLE', 'fiche FIDE n’a pas pu être lue'],
    ['FFE_NOT_FOUND', 'Aucune licence FFE'],
    ['FFE_UNAVAILABLE', 'FFE ne répond pas'],
    ['FFE_UNREADABLE', 'fiche FFE n’a pas pu être lue'],
    ['TOO_SOON', 'une minute'],
  ])('T551 : erreur %s → message lisible', async (code, text) => {
    const onrefresh = vi.fn().mockRejectedValue(new ApiError(502, code, 'x'));
    render(FederationCard, { profile: profile({ fide_id: '4123456' }), onsave: vi.fn().mockResolvedValue(undefined), onrefresh });
    await userEvent.click(btn());
    expect(await screen.findByRole('alert')).toHaveTextContent(text);
  });
  it('T552 : aucun numéro → efface les deux, aucune récupération', async () => {
    const onsave = vi.fn().mockResolvedValue(undefined);
    const onrefresh = vi.fn();
    render(FederationCard, { profile: profile({ fide_id: '1', ffe_licence: 'K12345' }), onsave, onrefresh });
    await userEvent.clear(screen.getByLabelText('Numéro FIDE'));
    await userEvent.clear(screen.getByLabelText('Licence FFE'));
    await userEvent.click(btn());
    expect(onsave).toHaveBeenCalledWith({ fide_id: null, ffe_licence: null });
    expect(onrefresh).not.toHaveBeenCalled();
  });
  it('T553 : explication des deux champs', () => {
    render(FederationCard, { profile: profile(), onsave: vi.fn(), onrefresh: vi.fn() });
    expect(screen.getByText(/licence FFE suffit/)).toBeInTheDocument();
  });
  it('T554 : compte suspendu → formulaire désactivé', () => {
    render(FederationCard, { profile: profile({ status: 'suspended' }), onsave: vi.fn(), onrefresh: vi.fn() });
    expect(btn()).toBeDisabled();
    expect(screen.getByLabelText('Numéro FIDE')).toBeDisabled();
  });
});
