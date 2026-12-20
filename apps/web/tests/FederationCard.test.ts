import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import FederationCard from '../src/lib/components/FederationCard.svelte';
import { ApiError } from '../src/lib/api/client';
import type { FederationData, Profile } from '../src/lib/types';

const DATA: FederationData = {
  source: 'FIDE', source_url: 'https://ratings.fide.com/profile/4123456', fetched_at: '2026-12-20T13:00:00.000Z',
  name: 'Dupont, Marie', federation: 'France', title: 'Candidate Master', birth_year: 1985,
  ratings: { standard: 1723, rapid: 1675, blitz: null },
};
const profile = (o: Partial<Profile> = {}): Profile => ({
  id: 'u1', username: 'alice_m', display_name: null, city: null, avatar_url: null, theme: null,
  first_name: null, last_name: null, fide_id: null, ffe_licence: null, chessbar_username: null, federation_data: null,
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
  it('T542 : données présentes → classements, titre et SOURCE avec lien et date', () => {
    render(FederationCard, { profile: profile({ fide_id: '4123456', federation_data: DATA }), onsave: vi.fn(), onrefresh: vi.fn() });
    expect(screen.getByText(/Classique/)).toHaveTextContent('1723');
    expect(screen.getByText(/Rapide/)).toHaveTextContent('1675');
    expect(screen.getByText(/Blitz/)).toHaveTextContent('—');
    expect(screen.getByText(/Candidate Master/)).toBeInTheDocument();
    const src = screen.getByRole('link', { name: /ratings\.fide\.com/ });
    expect(src).toHaveAttribute('href', 'https://ratings.fide.com/profile/4123456');
    expect(src.closest('p')).toHaveTextContent('Source : FIDE');
    expect(src.closest('p')).toHaveTextContent('20 décembre 2026');
  });
  it('T543 : numéro FIDE → enregistre puis récupère, et affiche le résultat', async () => {
    const onsave = vi.fn().mockResolvedValue(undefined);
    const onrefresh = vi.fn().mockResolvedValue(DATA);
    render(FederationCard, { profile: profile(), onsave, onrefresh });
    await userEvent.type(screen.getByLabelText('Numéro FIDE'), '4123456');
    await userEvent.click(btn());
    expect(onsave).toHaveBeenCalledWith({ fide_id: '4123456', ffe_licence: null });
    expect(onrefresh).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole('status')).toHaveTextContent('récupérées');
    expect(screen.getByText(/Classique/)).toHaveTextContent('1723');
  });
  it('T544 : numéro FIDE invalide → erreur avant tout appel', async () => {
    const onsave = vi.fn();
    render(FederationCard, { profile: profile(), onsave, onrefresh: vi.fn() });
    await userEvent.type(screen.getByLabelText('Numéro FIDE'), '12ab');
    await userEvent.click(btn());
    expect(onsave).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('chiffres');
  });
  it('T545 : licence FFE invalide → erreur avant tout appel', async () => {
    const onsave = vi.fn();
    render(FederationCard, { profile: profile(), onsave, onrefresh: vi.fn() });
    await userEvent.type(screen.getByLabelText('Licence FFE'), 'a b');
    await userEvent.click(btn());
    expect(onsave).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('licence');
  });
  it.each([
    ['FIDE_NOT_FOUND', 'Aucune fiche FIDE'],
    ['FIDE_UNAVAILABLE', 'ne répond pas'],
    ['FIDE_UNREADABLE', 'n’a pas pu être lue'],
    ['TOO_SOON', 'une minute'],
  ])('T546 : erreur %s → message lisible', async (code, text) => {
    const onrefresh = vi.fn().mockRejectedValue(new ApiError(502, code, 'x'));
    render(FederationCard, { profile: profile({ fide_id: '4123456' }), onsave: vi.fn().mockResolvedValue(undefined), onrefresh });
    await userEvent.click(btn());
    expect(await screen.findByRole('alert')).toHaveTextContent(text);
  });
  it('T547 : licence FFE seule → enregistrée, pas d’appel de récupération, explication honnête', async () => {
    const onsave = vi.fn().mockResolvedValue(undefined);
    const onrefresh = vi.fn();
    render(FederationCard, { profile: profile(), onsave, onrefresh });
    await userEvent.type(screen.getByLabelText('Licence FFE'), 'k12345');
    await userEvent.click(btn());
    expect(onsave).toHaveBeenCalledWith({ fide_id: null, ffe_licence: 'K12345' });
    expect(onrefresh).not.toHaveBeenCalled();
    expect(await screen.findByRole('status')).toHaveTextContent('pas encore disponible');
  });
  it('T548 : aucun numéro → efface les deux, aucune récupération', async () => {
    const onsave = vi.fn().mockResolvedValue(undefined);
    const onrefresh = vi.fn();
    render(FederationCard, { profile: profile({ fide_id: '1', ffe_licence: 'K12345' }), onsave, onrefresh });
    await userEvent.clear(screen.getByLabelText('Numéro FIDE'));
    await userEvent.clear(screen.getByLabelText('Licence FFE'));
    await userEvent.click(btn());
    expect(onsave).toHaveBeenCalledWith({ fide_id: null, ffe_licence: null });
    expect(onrefresh).not.toHaveBeenCalled();
  });
  it('T549 : les deux numéros → la FIDE est prioritaire (indiqué)', () => {
    render(FederationCard, { profile: profile(), onsave: vi.fn(), onrefresh: vi.fn() });
    expect(screen.getByText(/FIDE en priorité/)).toBeInTheDocument();
  });
  it('T550 : compte suspendu → formulaire désactivé', () => {
    render(FederationCard, { profile: profile({ status: 'suspended' }), onsave: vi.fn(), onrefresh: vi.fn() });
    expect(btn()).toBeDisabled();
    expect(screen.getByLabelText('Numéro FIDE')).toBeDisabled();
  });
});
