import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import ThemeSwitch from '../src/lib/components/ThemeSwitch.svelte';

describe('ThemeSwitch', () => {
  it('T209 : aria-pressed vrai seulement sur le thème actif', () => {
    render(ThemeSwitch, { current: 'chaleureux', onchoose: vi.fn() });
    expect(screen.getByRole('button', { name: 'Chaleureux' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Club' })).toHaveAttribute('aria-pressed', 'false');
  });
  it('appelle onchoose avec le thème cliqué', async () => {
    const onchoose = vi.fn();
    render(ThemeSwitch, { current: 'club', onchoose });
    await userEvent.click(screen.getByRole('button', { name: 'Chaleureux' }));
    expect(onchoose).toHaveBeenCalledWith('chaleureux');
  });
  it('T208 : une erreur de onchoose affiche un message', async () => {
    render(ThemeSwitch, { current: 'club', onchoose: vi.fn().mockRejectedValue(new Error('x')) });
    await userEvent.click(screen.getByRole('button', { name: 'Chaleureux' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('enregistrer');
  });
});
