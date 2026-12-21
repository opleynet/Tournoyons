import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import SportSelect from '../src/lib/components/SportSelect.svelte';

const box = () => screen.getByRole('combobox', { name: 'Sport' });
const names = () => screen.getAllByRole('option').map((o) => o.textContent?.trim());

describe('SportSelect : liste personnalisée de sport dans l’en-tête', () => {
  it('T2100 : fermée, montre le sport courant avec son icône ; aucune option visible', () => {
    render(SportSelect, { sports: ['chess', 'poker'], current: 'poker', onchange: vi.fn() });
    expect(box()).toHaveTextContent('Poker');
    expect(box()).toHaveAttribute('aria-expanded', 'false');
    expect(box().querySelector('[data-sport-icon="poker"]')).not.toBeNull();
    expect(screen.queryAllByRole('option')).toHaveLength(0);
  });
  it('T2101 : ouverte, propose seulement les sports cochés, avec icônes ; le courant est sélectionné', async () => {
    render(SportSelect, { sports: ['chess', 'poker'], current: 'poker', onchange: vi.fn() });
    await userEvent.click(box());
    expect(box()).toHaveAttribute('aria-expanded', 'true');
    expect(names()).toEqual(['Échecs', 'Poker']);
    expect(screen.getByRole('option', { name: 'Poker' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('option', { name: 'Échecs' }).querySelector('[data-sport-icon="chess"]')).not.toBeNull();
  });
  it('T2102 : un seul sport coché : un seul choix', async () => {
    render(SportSelect, { sports: ['chess'], current: 'chess', onchange: vi.fn() });
    await userEvent.click(box());
    expect(names()).toEqual(['Échecs']);
  });
  it('T2103 : choisir un sport appelle onchange et ferme la liste', async () => {
    const onchange = vi.fn();
    render(SportSelect, { sports: ['chess', 'poker'], current: 'chess', onchange });
    await userEvent.click(box());
    await userEvent.click(screen.getByRole('option', { name: 'Poker' }));
    expect(onchange).toHaveBeenCalledWith('poker');
    expect(screen.queryAllByRole('option')).toHaveLength(0);
  });
  it('T2104 : choisir le sport déjà courant n’appelle pas onchange', async () => {
    const onchange = vi.fn();
    render(SportSelect, { sports: ['chess', 'poker'], current: 'chess', onchange });
    await userEvent.click(box());
    await userEvent.click(screen.getByRole('option', { name: 'Échecs' }));
    expect(onchange).not.toHaveBeenCalled();
  });
  it('T2105 : clavier : flèche bas + Entrée choisit ; Échap ferme sans choisir', async () => {
    const onchange = vi.fn();
    render(SportSelect, { sports: ['chess', 'poker'], current: 'chess', onchange });
    box().focus();
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    expect(onchange).toHaveBeenCalledWith('poker');
    await userEvent.click(box());
    await userEvent.keyboard('{Escape}');
    expect(screen.queryAllByRole('option')).toHaveLength(0);
    expect(onchange).toHaveBeenCalledTimes(1);
  });
  it('T2106 : un clic ailleurs ferme la liste', async () => {
    render(SportSelect, { sports: ['chess', 'poker'], current: 'chess', onchange: vi.fn() });
    await userEvent.click(box());
    await userEvent.click(document.body);
    expect(screen.queryAllByRole('option')).toHaveLength(0);
  });
});
