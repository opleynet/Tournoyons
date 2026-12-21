import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import SportSelect from '../src/lib/components/SportSelect.svelte';

describe('SportSelect : liste de sport dans l’en-tête', () => {
  it('T2100 : propose seulement les sports cochés dans le profil ; sport courant sélectionné', () => {
    render(SportSelect, { sports: ['chess', 'poker'], current: 'poker', onchange: vi.fn() });
    const box = screen.getByRole('combobox', { name: 'Sport' });
    expect(box).toHaveValue('poker');
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['♞ Échecs', '♠ Poker']);
  });
  it('T2101 : un seul sport coché : un seul choix', () => {
    render(SportSelect, { sports: ['chess'], current: 'chess', onchange: vi.fn() });
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['♞ Échecs']);
  });
  it('T2102 : choisir un sport appelle onchange', async () => {
    const onchange = vi.fn();
    render(SportSelect, { sports: ['chess', 'poker'], current: 'chess', onchange });
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Sport' }), 'poker');
    expect(onchange).toHaveBeenCalledWith('poker');
  });
});
