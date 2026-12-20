import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import SearchBar from '../src/lib/components/SearchBar.svelte';
import { EMPTY_FILTERS } from '../src/lib/services/filters';
import type { FranceGeo } from '../src/lib/types';

const geo: FranceGeo = { regions: [
  { code: '84', name: 'Auvergne-Rhône-Alpes', departments: [{ code: '69', name: 'Rhône' }, { code: '38', name: 'Isère' }] },
  { code: '93', name: 'Provence-Alpes-Côte d’Azur', departments: [{ code: '13', name: 'Bouches-du-Rhône' }] },
] };
const FR = { ...EMPTY_FILTERS, country: 'FR' };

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

  it('T1130 : région et département proposés pour la France', () => {
    render(SearchBar, { filters: FR, geo, onsearch: vi.fn() });
    expect(screen.getByLabelText('Région')).toBeInTheDocument();
    expect(screen.getByLabelText('Département')).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Auvergne-Rhône-Alpes' })).toBeInTheDocument();
  });
  it('T1131 : hors France, ni région ni département', () => {
    render(SearchBar, { filters: { ...EMPTY_FILTERS, country: 'BE' }, geo, onsearch: vi.fn() });
    expect(screen.queryByLabelText('Région')).toBeNull();
    expect(screen.queryByLabelText('Département')).toBeNull();
  });
  it('T1132 : présélection (pays, région, département) affichée', () => {
    render(SearchBar, { filters: { ...FR, region: '84', department: '69' }, geo, onsearch: vi.fn() });
    expect(screen.getByLabelText('Pays')).toHaveValue('FR');
    expect(screen.getByLabelText('Région')).toHaveValue('84');
    expect(screen.getByLabelText('Département')).toHaveValue('69');
  });
  it('T1133 : choisir une région ne propose que ses départements', async () => {
    render(SearchBar, { filters: FR, geo, onsearch: vi.fn() });
    await userEvent.selectOptions(screen.getByLabelText('Région'), '84');
    expect(screen.getByRole('option', { name: '69 – Rhône' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: '13 – Bouches-du-Rhône' })).toBeNull();
  });
  it('T1134 : changer de région efface un département qui n’en fait pas partie', async () => {
    render(SearchBar, { filters: { ...FR, region: '84', department: '69' }, geo, onsearch: vi.fn() });
    await userEvent.selectOptions(screen.getByLabelText('Région'), '93');
    expect(screen.getByLabelText('Département')).toHaveValue('');
  });
  it('T1135 : choisir un département sans région remplit la région', async () => {
    render(SearchBar, { filters: FR, geo, onsearch: vi.fn() });
    await userEvent.selectOptions(screen.getByLabelText('Département'), '13');
    expect(screen.getByLabelText('Région')).toHaveValue('93');
  });
  it('T1136 : la recherche renvoie pays, région et département', async () => {
    const onsearch = vi.fn();
    render(SearchBar, { filters: FR, geo, onsearch });
    await userEvent.selectOptions(screen.getByLabelText('Région'), '84');
    await userEvent.selectOptions(screen.getByLabelText('Département'), '38');
    await userEvent.click(screen.getByRole('button', { name: 'Rechercher' }));
    expect(onsearch).toHaveBeenCalledWith(expect.objectContaining({ country: 'FR', region: '84', department: '38', page: 1 }));
  });
  it('T1137 : quitter la France efface région et département envoyés', async () => {
    const onsearch = vi.fn();
    render(SearchBar, { filters: { ...FR, region: '84', department: '69' }, geo, onsearch });
    await userEvent.selectOptions(screen.getByLabelText('Pays'), 'BE');
    await userEvent.click(screen.getByRole('button', { name: 'Rechercher' }));
    expect(onsearch).toHaveBeenCalledWith(expect.objectContaining({ country: 'BE', region: '', department: '' }));
  });
  it('T1138 : géographie indisponible → pays seulement, la recherche reste possible', () => {
    render(SearchBar, { filters: FR, geo: null, onsearch: vi.fn() });
    expect(screen.queryByLabelText('Région')).toBeNull();
    expect(screen.getByRole('button', { name: 'Rechercher' })).toBeEnabled();
  });
});
