import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import ProfileForm from '../src/lib/components/ProfileForm.svelte';
import { ApiError } from '../src/lib/api/client';
import type { Profile } from '../src/lib/types';

const profile = (o: Partial<Profile> = {}): Profile => ({
  id: 'u1', username: 'alice_m', display_name: 'Alice Martin', city: 'Lyon', avatar_url: null,
  theme: null, role: 'user', status: 'active', created_at: '2026-01-01T00:00:00Z', ...o,
});

describe('ProfileForm', () => {
  it('T240 : champs préremplis', () => {
    render(ProfileForm, { profile: profile(), onsave: vi.fn(), onpreview: vi.fn() });
    expect(screen.getByLabelText('Nom affiché')).toHaveValue('Alice Martin');
    expect(screen.getByLabelText('Pseudo')).toHaveValue('alice_m');
    expect(screen.getByLabelText('Ville')).toHaveValue('Lyon');
    expect(screen.getByRole('radio', { name: /Par défaut du site/ })).toBeChecked();
  });
  it('T241 : enregistre nom, pseudo, ville et thème', async () => {
    const onsave = vi.fn().mockResolvedValue(undefined);
    render(ProfileForm, { profile: profile(), onsave, onpreview: vi.fn() });
    const nom = screen.getByLabelText('Nom affiché');
    await userEvent.clear(nom);
    await userEvent.type(nom, 'Alice M.');
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(onsave).toHaveBeenCalledWith({ display_name: 'Alice M.', username: 'alice_m', city: 'Lyon', theme: null });
    expect(await screen.findByRole('status')).toHaveTextContent('enregistré');
  });
  it('T242 : pseudo pris → message sous le champ', async () => {
    const onsave = vi.fn().mockRejectedValue(new ApiError(409, 'USERNAME_TAKEN', 'pris'));
    render(ProfileForm, { profile: profile(), onsave, onpreview: vi.fn() });
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByText(/déjà pris/)).toBeInTheDocument();
  });
  it('T243 : pseudo invalide → erreur avant envoi', async () => {
    const onsave = vi.fn();
    render(ProfileForm, { profile: profile(), onsave, onpreview: vi.fn() });
    const p = screen.getByLabelText('Pseudo');
    await userEvent.clear(p);
    await userEvent.type(p, 'a b');
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(onsave).not.toHaveBeenCalled();
    expect(screen.getByText(/3 à 30/)).toBeInTheDocument();
  });
  it('T244 + T246 : choix « Par défaut » envoie theme null ; aperçu immédiat', async () => {
    const onsave = vi.fn().mockResolvedValue(undefined);
    const onpreview = vi.fn();
    render(ProfileForm, { profile: profile({ theme: 'club' }), onsave, onpreview });
    await userEvent.click(screen.getByRole('radio', { name: /Chaleureux/ }));
    expect(onpreview).toHaveBeenLastCalledWith('chaleureux');
    expect(onsave).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('radio', { name: /Par défaut du site/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(onsave).toHaveBeenCalledWith(expect.objectContaining({ theme: null }));
  });
  it('T245 : compte suspendu → bandeau et formulaire désactivé', () => {
    render(ProfileForm, { profile: profile({ status: 'suspended' }), onsave: vi.fn(), onpreview: vi.fn() });
    expect(screen.getByRole('alert')).toHaveTextContent('suspendu');
    expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeDisabled();
    expect(screen.getByLabelText('Pseudo')).toBeDisabled();
  });
  it('T433 : pseudo provisoire → message d’accueil', () => {
    render(ProfileForm, { profile: profile({ username: 'user_0a1b2c3d4e5f' }), onsave: vi.fn(), onpreview: vi.fn() });
    expect(screen.getByRole('note')).toHaveTextContent('Bienvenue');
  });
  it('T434 : pseudo choisi → pas de message d’accueil', () => {
    render(ProfileForm, { profile: profile(), onsave: vi.fn(), onpreview: vi.fn() });
    expect(screen.queryByRole('note')).toBeNull();
  });
});
