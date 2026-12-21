import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import ChessBarCard from '../src/lib/components/ChessBarCard.svelte';
import type { Profile } from '../src/lib/types';

const profile = (o: Partial<Profile> = {}): Profile => ({
  id: 'u1', username: 'alice_m', display_name: null, city: null, avatar_url: null, theme: null,
  first_name: null, last_name: null, fide_id: null, ffe_licence: null, chessbar_username: null, phone: null, contact_email: null, show_federation: true, show_chessbar: true, federation_data: null,
  role: 'user', status: 'active', created_at: '2026-01-01T00:00:00Z', ...o,
});

describe('ChessBarCard', () => {
  it('T560 : pseudo prérempli et explication « déclaré par vous »', () => {
    render(ChessBarCard, { profile: profile({ chessbar_username: 'marie.75' }), onsave: vi.fn() });
    expect(screen.getByLabelText('Pseudo ChessBar')).toHaveValue('marie.75');
    expect(screen.getByText(/déclaré par vous/)).toBeInTheDocument();
  });
  it('T561 : lien vers l’application sur Google Play, ouvert sans fuite de référent', () => {
    render(ChessBarCard, { profile: profile(), onsave: vi.fn() });
    const a = screen.getByRole('link', { name: /Google Play/ });
    expect(a).toHaveAttribute('href', 'https://play.google.com/store/apps/details?id=com.chessbar');
    expect(a).toHaveAttribute('rel', expect.stringContaining('noopener'));
  });
  it('T562 : enregistre le pseudo', async () => {
    const onsave = vi.fn().mockResolvedValue(undefined);
    render(ChessBarCard, { profile: profile(), onsave });
    await userEvent.type(screen.getByLabelText('Pseudo ChessBar'), 'marie.75');
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer mon pseudo ChessBar' }));
    expect(onsave).toHaveBeenCalledWith({ chessbar_username: 'marie.75' });
    expect(await screen.findByRole('status')).toHaveTextContent('enregistré');
  });
  it('T563 : champ vide → null (déconnecte le pseudo)', async () => {
    const onsave = vi.fn().mockResolvedValue(undefined);
    render(ChessBarCard, { profile: profile({ chessbar_username: 'x1' }), onsave });
    await userEvent.clear(screen.getByLabelText('Pseudo ChessBar'));
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer mon pseudo ChessBar' }));
    expect(onsave).toHaveBeenCalledWith({ chessbar_username: null });
  });
  it('T564 : pseudo invalide → erreur avant envoi', async () => {
    const onsave = vi.fn();
    render(ChessBarCard, { profile: profile(), onsave });
    await userEvent.type(screen.getByLabelText('Pseudo ChessBar'), '<b>');
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer mon pseudo ChessBar' }));
    expect(onsave).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('2 à 40');
  });
  it('T565 : compte suspendu → désactivé', () => {
    render(ChessBarCard, { profile: profile({ status: 'suspended' }), onsave: vi.fn() });
    expect(screen.getByRole('button', { name: 'Enregistrer mon pseudo ChessBar' })).toBeDisabled();
  });
});
