import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import SportHeading from '../src/lib/components/SportHeading.svelte';

describe('SportHeading : titre de colonne avec case « afficher »', () => {
  it('T2072 : titre, sous-titre et case cochée selon l’état', () => {
    render(SportHeading, { id: 'h-fed', title: 'Mon compte officiel d’échecs', subtitle: 'FIDE ou FFE', checked: true, onchange: vi.fn() });
    expect(screen.getByRole('heading', { name: /Mon compte officiel d’échecs/ })).toBeInTheDocument();
    expect(screen.getByText('FIDE ou FFE')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Afficher : Mon compte officiel d’échecs' })).toBeChecked();
  });
  it('T2073 : cocher / décocher appelle onchange avec la nouvelle valeur', async () => {
    const onchange = vi.fn();
    render(SportHeading, { id: 'h-cb', title: 'Mon compte ChessBar', checked: false, onchange });
    const box = screen.getByRole('checkbox', { name: 'Afficher : Mon compte ChessBar' });
    expect(box).not.toBeChecked();
    await userEvent.click(box);
    expect(onchange).toHaveBeenCalledWith(true);
  });
  it('T2074 : case désactivée pendant un compte suspendu', () => {
    render(SportHeading, { id: 'h', title: 'X', checked: true, disabled: true, onchange: vi.fn() });
    expect(screen.getByRole('checkbox')).toBeDisabled();
  });
});
