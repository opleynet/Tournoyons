import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import SearchBar from '../src/lib/components/SearchBar.svelte';
import { EMPTY_FILTERS } from '../src/lib/services/filters';

describe('SearchBar', () => {
  it('T210 : champs préremplis et étiquetés', () => {
    render(SearchBar, { filters: { ...EMPTY_FILTERS, q: 'paris', cadence: 'rapid' }, onsearch: vi.fn() });
    expect(screen.getByLabelText('Quoi')).toHaveValue('paris');
    expect(screen.getByLabelText('Cadence')).toHaveValue('rapid');
    expect(screen.getByLabelText('Pays')).toBeInTheDocument();
    expect(screen.getByLabelText('Du')).toBeInTheDocument();
    expect(screen.getByLabelText('Au')).toBeInTheDocument();
  });
  it('T211 : la soumission renvoie les filtres saisis, page remise à 1', async () => {
    const onsearch = vi.fn();
    render(SearchBar, { filters: { ...EMPTY_FILTERS, page: 3 }, onsearch });
    await userEvent.type(screen.getByLabelText('Quoi'), 'lyon');
    await userEvent.click(screen.getByRole('button', { name: 'Rechercher' }));
    expect(onsearch).toHaveBeenCalledWith(expect.objectContaining({ q: 'lyon', page: 1 }));
  });
  it('T216 : dates inversées → erreur, aucun appel', async () => {
    const onsearch = vi.fn();
    render(SearchBar, { filters: { ...EMPTY_FILTERS, from: '2027-05-01', to: '2027-03-01' }, onsearch });
    await userEvent.click(screen.getByRole('button', { name: 'Rechercher' }));
    expect(onsearch).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('précéder');
  });
});
