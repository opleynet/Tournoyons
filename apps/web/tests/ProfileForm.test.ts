import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import ProfileForm from '../src/lib/components/ProfileForm.svelte';
import { ApiError } from '../src/lib/api/client';
import type { Profile } from '../src/lib/types';

const profile = (o: Partial<Profile> = {}): Profile => ({
  id: 'u1', username: 'alice_m', display_name: null, city: 'Lyon', avatar_url: null,
  first_name: 'Alice', last_name: 'Martin', fide_id: null, ffe_licence: null, chessbar_username: null, phone: null, contact_email: null, show_federation: true, show_chessbar: true, federation_data: null,
  theme: null, role: 'user', status: 'active', created_at: '2026-01-01T00:00:00Z', ...o,
});

describe('ProfileForm', () => {
  it('T240 : champs préremplis', () => {
    render(ProfileForm, { profile: profile(), onsave: vi.fn(), onpreview: vi.fn() });
    expect(screen.getByLabelText('Prénom')).toHaveValue('Alice');
    expect(screen.getByLabelText('Nom')).toHaveValue('Martin');
    expect(screen.getByLabelText('Pseudo')).toHaveValue('alice_m');
    expect(screen.getByLabelText('Ville')).toHaveValue('Lyon');
    expect(screen.getByRole('radio', { name: /Par défaut du site/ })).toBeChecked();
  });
  it('T241 : enregistre nom, pseudo, ville et thème', async () => {
    const onsave = vi.fn().mockResolvedValue(undefined);
    render(ProfileForm, { profile: profile(), onsave, onpreview: vi.fn() });
    const nom = screen.getByLabelText('Nom');
    await userEvent.clear(nom);
    await userEvent.type(nom, 'Martin-Durand');
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(onsave).toHaveBeenCalledWith({ first_name: 'Alice', last_name: 'Martin-Durand', username: 'alice_m', city: 'Lyon', phone: null, contact_email: null, theme: null });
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
  it('T247 : champs vidés → null (efface la valeur)', async () => {
    const onsave = vi.fn().mockResolvedValue(undefined);
    render(ProfileForm, { profile: profile(), onsave, onpreview: vi.fn() });
    await userEvent.clear(screen.getByLabelText('Prénom'));
    await userEvent.clear(screen.getByLabelText('Nom'));
    await userEvent.clear(screen.getByLabelText('Ville'));
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(onsave).toHaveBeenCalledWith(expect.objectContaining({ first_name: null, last_name: null, city: null }));
  });
  it('T248 : avec une recherche de communes, la ville est un champ à propositions', async () => {
    const searchCities = vi.fn().mockResolvedValue([{ code: '1', name: 'Lyon', department_code: '69', department_name: 'Rhône', postcodes: [], label: 'Lyon (69)' }]);
    const onsave = vi.fn().mockResolvedValue(undefined);
    render(ProfileForm, { profile: profile({ city: null }), onsave, onpreview: vi.fn(), searchCities });
    await userEvent.type(screen.getByRole('combobox', { name: 'Ville' }), 'lyo');
    await userEvent.click(await screen.findByRole('option', { name: /Lyon \(69\)/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(onsave).toHaveBeenCalledWith(expect.objectContaining({ city: 'Lyon (69)' }));
  });
  it('T2070 : téléphone et e-mail de contact préremplis, enregistrés, effaçables', async () => {
    const onsave = vi.fn().mockResolvedValue(undefined);
    render(ProfileForm, { profile: profile({ phone: '06 12 34 56 78', contact_email: 'a@b.fr' }), onsave, onpreview: vi.fn() });
    expect(screen.getByLabelText('Téléphone')).toHaveValue('06 12 34 56 78');
    expect(screen.getByLabelText('E-mail de contact')).toHaveValue('a@b.fr');
    expect(screen.getByText(/validé/i)).toBeInTheDocument();
    await userEvent.clear(screen.getByLabelText('Téléphone'));
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(onsave).toHaveBeenCalledWith(expect.objectContaining({ phone: null, contact_email: 'a@b.fr' }));
  });
  it('T2071 : téléphone ou e-mail invalides → message, aucun envoi', async () => {
    const onsave = vi.fn();
    render(ProfileForm, { profile: profile(), onsave, onpreview: vi.fn() });
    await userEvent.type(screen.getByLabelText('Téléphone'), 'abc');
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(screen.getByRole('alert')).toHaveTextContent('téléphone');
    await userEvent.clear(screen.getByLabelText('Téléphone'));
    await userEvent.type(screen.getByLabelText('E-mail de contact'), 'pas-un-mail');
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(screen.getByRole('alert')).toHaveTextContent('e-mail');
    expect(onsave).not.toHaveBeenCalled();
  });
});
