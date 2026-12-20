import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import LoginForm from '../src/lib/components/LoginForm.svelte';

describe('LoginForm', () => {
  it('T230 : bouton Google', async () => {
    const onGoogle = vi.fn();
    render(LoginForm, { onGoogle, onEmail: vi.fn() });
    await userEvent.click(screen.getByRole('button', { name: 'Se connecter avec Google' }));
    expect(onGoogle).toHaveBeenCalled();
  });
  it('T231 : e-mail valide → lien magique et message', async () => {
    const onEmail = vi.fn().mockResolvedValue(undefined);
    render(LoginForm, { onGoogle: vi.fn(), onEmail });
    await userEvent.type(screen.getByLabelText('Adresse e-mail'), 'alice@exemple.fr');
    await userEvent.click(screen.getByRole('button', { name: 'Recevoir un lien de connexion' }));
    expect(onEmail).toHaveBeenCalledWith('alice@exemple.fr');
    expect(await screen.findByRole('status')).toHaveTextContent('Vérifiez votre boîte mail');
  });
  it('T232 : e-mail invalide → erreur, aucun appel', async () => {
    const onEmail = vi.fn();
    render(LoginForm, { onGoogle: vi.fn(), onEmail });
    await userEvent.type(screen.getByLabelText('Adresse e-mail'), 'pas-un-mail');
    await userEvent.click(screen.getByRole('button', { name: 'Recevoir un lien de connexion' }));
    expect(onEmail).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });
  it('échec d’envoi → message d’erreur', async () => {
    render(LoginForm, { onGoogle: vi.fn(), onEmail: vi.fn().mockRejectedValue(new Error('x')) });
    await userEvent.type(screen.getByLabelText('Adresse e-mail'), 'alice@exemple.fr');
    await userEvent.click(screen.getByRole('button', { name: 'Recevoir un lien de connexion' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Impossible');
  });
  it('T232 : échec du démarrage Google → message d’erreur visible', async () => {
    const onGoogle = vi.fn().mockRejectedValue(new Error('supabaseUrl is required.'));
    render(LoginForm, { onGoogle, onEmail: vi.fn() });
    await userEvent.click(screen.getByRole('button', { name: 'Se connecter avec Google' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Google');
  });
  it('T233 : échec synchrone de Google → message d’erreur visible', async () => {
    const onGoogle = vi.fn(() => { throw new Error('boom'); });
    render(LoginForm, { onGoogle, onEmail: vi.fn() });
    await userEvent.click(screen.getByRole('button', { name: 'Se connecter avec Google' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Google');
  });
  it('T250 : mode inscription → libellés d’inscription', async () => {
    const onEmail = vi.fn().mockResolvedValue(undefined);
    render(LoginForm, { mode: 'inscription', onGoogle: vi.fn(), onEmail });
    expect(screen.getByRole('button', { name: 'S’inscrire avec Google' })).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Adresse e-mail'), 'alice@exemple.fr');
    await userEvent.click(screen.getByRole('button', { name: 'Recevoir un lien d’inscription' }));
    expect(onEmail).toHaveBeenCalledWith('alice@exemple.fr');
  });
  it('T251 : deux formulaires sur la page → champs e-mail distincts', () => {
    render(LoginForm, { mode: 'inscription', onGoogle: vi.fn(), onEmail: vi.fn() });
    render(LoginForm, { mode: 'connexion', onGoogle: vi.fn(), onEmail: vi.fn() });
    const ids = screen.getAllByLabelText('Adresse e-mail').map((e) => e.id);
    expect(new Set(ids).size).toBe(2);
  });
});
