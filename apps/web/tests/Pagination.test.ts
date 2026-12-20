import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/svelte';
import Pagination from '../src/lib/components/Pagination.svelte';
import { pageItems } from '../src/lib/services/pagination';

const href = (p: number) => `/tournois?page=${p}`;

describe('pageItems', () => {
  it('T1100 : peu de pages → toutes', () => {
    expect(pageItems(1, 1)).toEqual([1]);
    expect(pageItems(2, 5)).toEqual([1, 2, 3, 4, 5]);
    expect(pageItems(1, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });
  it('T1101 : beaucoup de pages → première, dernière, voisines et points de suspension', () => {
    expect(pageItems(1, 32)).toEqual([1, 2, 3, 4, 5, '…', 32]);
    expect(pageItems(6, 32)).toEqual([1, '…', 4, 5, 6, 7, 8, '…', 32]);
    expect(pageItems(32, 32)).toEqual([1, '…', 28, 29, 30, 31, 32]);
    expect(pageItems(3, 32)).toEqual([1, 2, 3, 4, 5, '…', 32]);
    expect(pageItems(30, 32)).toEqual([1, '…', 28, 29, 30, 31, 32]);
  });
  it('T1102 : un seul trou d’une page est rempli (pas de « … » inutile)', () => {
    expect(pageItems(5, 9)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });
  it('T1103 : valeurs hors limites ramenées dans [1, total]', () => {
    expect(pageItems(0, 3)).toEqual([1, 2, 3]);
    expect(pageItems(99, 3)).toEqual([1, 2, 3]);
    expect(pageItems(1, 0)).toEqual([1]);
  });
});

describe('Pagination', () => {
  it('T1104 : une seule page → rien à afficher', () => {
    render(Pagination, { page: 1, pageSize: 20, total: 12, href });
    expect(screen.queryByRole('navigation')).toBeNull();
  });
  it('T1105 : numéros de pages avec liens, page courante marquée', () => {
    render(Pagination, { page: 2, pageSize: 20, total: 100, href });
    const nav = screen.getByRole('navigation', { name: 'Pagination' });
    expect(within(nav).getAllByRole('link')).toHaveLength(4);
    expect(within(nav).getByRole('link', { name: 'Page 3' })).toHaveAttribute('href', '/tournois?page=3');
    const cur = within(nav).getByText('2');
    expect(cur).toHaveAttribute('aria-current', 'page');
    expect(within(nav).queryByRole('link', { name: 'Page 2' })).toBeNull();
  });
  it('T1106 : plus de bouton « précédente / suivante »', () => {
    render(Pagination, { page: 2, pageSize: 20, total: 100, href });
    expect(screen.queryByText(/précédente|suivante/i)).toBeNull();
  });
  it('T1107 : grand nombre de pages → points de suspension masqués aux lecteurs d’écran', () => {
    render(Pagination, { page: 6, pageSize: 20, total: 640, href });
    const dots = screen.getAllByText('…');
    expect(dots).toHaveLength(2);
    for (const d of dots) expect(d).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByRole('link', { name: 'Page 32' })).toBeInTheDocument();
  });
});
