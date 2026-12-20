import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import CityInput from '../src/lib/components/CityInput.svelte';
import type { City } from '../src/lib/types';

const LYON: City = { code: '69123', name: 'Lyon', department_code: '69', department_name: 'Rhône', postcodes: ['69001'], label: 'Lyon (69)' };
const LYONS: City = { code: '27385', name: 'Lyons-la-Forêt', department_code: '27', department_name: 'Eure', postcodes: ['27480'], label: 'Lyons-la-Forêt (27)' };
const setup = (search = vi.fn().mockResolvedValue([LYON, LYONS]), value = '', extra = {}) => {
  const onchange = vi.fn();
  render(CityInput, { id: 'ville', label: 'Ville', value, onchange, search, debounceMs: 0, ...extra });
  return { search, onchange, input: screen.getByRole('combobox', { name: 'Ville' }) };
};

describe('CityInput', () => {
  it('T710 : valeur de départ affichée', () => {
    const { input } = setup(undefined, 'Lyon (69)');
    expect(input).toHaveValue('Lyon (69)');
  });
  it('T711 : saisie de 2 caractères → propositions affichées', async () => {
    const { input, search } = setup();
    await userEvent.type(input, 'ly');
    expect(await screen.findAllByRole('option')).toHaveLength(2);
    expect(search).toHaveBeenLastCalledWith('ly');
    expect(screen.getByRole('option', { name: /Lyon \(69\)/ })).toHaveTextContent('Rhône');
    expect(input).toHaveAttribute('aria-expanded', 'true');
  });
  it('T712 : 1 seul caractère → aucune recherche', async () => {
    const { input, search } = setup();
    await userEvent.type(input, 'l');
    expect(search).not.toHaveBeenCalled();
    expect(screen.queryByRole('listbox')).toBeNull();
  });
  it('T713 : clic sur une proposition → remplit le champ, ferme la liste, prévient le parent', async () => {
    const { input, onchange } = setup();
    await userEvent.type(input, 'ly');
    await userEvent.click(await screen.findByRole('option', { name: /Lyon \(69\)/ }));
    expect(input).toHaveValue('Lyon (69)');
    expect(onchange).toHaveBeenLastCalledWith('Lyon (69)');
    expect(screen.queryByRole('listbox')).toBeNull();
  });
  it('T714 : clavier → flèche bas + Entrée choisit, Échap ferme', async () => {
    const { input, onchange } = setup();
    await userEvent.type(input, 'ly');
    await screen.findAllByRole('option');
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    expect(onchange).toHaveBeenLastCalledWith('Lyons-la-Forêt (27)');
    await userEvent.type(input, 'x');
    await screen.findAllByRole('option');
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('listbox')).toBeNull();
  });
  it('T715 : texte libre conservé si on ne choisit rien (ville hors France, par exemple)', async () => {
    const { input, onchange } = setup(vi.fn().mockResolvedValue([]));
    await userEvent.type(input, 'Bruxelles');
    expect(onchange).toHaveBeenLastCalledWith('Bruxelles');
    expect(await screen.findByText(/Aucune commune/)).toBeInTheDocument();
  });
  it('T716 : recherche en panne → message, la saisie à la main reste possible', async () => {
    const { input, onchange } = setup(vi.fn().mockRejectedValue(new Error('x')));
    await userEvent.type(input, 'lyon');
    expect(await screen.findByRole('status')).toHaveTextContent('indisponible');
    expect(onchange).toHaveBeenLastCalledWith('lyon');
  });
  it('T717 : réponse tardive d’une ancienne recherche ignorée', async () => {
    let slow!: (v: City[]) => void;
    const search = vi.fn()
      .mockImplementationOnce(() => new Promise<City[]>((r) => (slow = r)))
      .mockResolvedValueOnce([LYONS]);
    const { input } = setup(search);
    await userEvent.type(input, 'ly');
    await userEvent.type(input, 'o');
    expect(await screen.findByRole('option', { name: /Lyons/ })).toBeInTheDocument();
    slow([LYON]);
    await waitFor(() => expect(screen.queryByRole('option', { name: /^Lyon \(69\)/ })).toBeNull());
  });
  it('T718 : champ désactivé (compte suspendu)', () => {
    const { input } = setup(undefined, '', { disabled: true });
    expect(input).toBeDisabled();
  });
});
