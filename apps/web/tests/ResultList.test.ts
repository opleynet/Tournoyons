import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import ResultList from '../src/lib/components/ResultList.svelte';
import type { EventItem } from '../src/lib/types';

const ev = (o: Partial<EventItem> = {}): EventItem => ({
  id: '11111111-1111-1111-1111-111111111111', name: 'Open de Paris', sport: 'chess', description: null,
  start_date: '2027-03-17', end_date: '2027-03-21', country: 'FR', city: 'Paris', cadence: 'classic', website_url: null, ...o,
});
const base = { error: null, onretry: vi.fn(), pageHref: (p: number) => `/tournois?page=${p}` };

describe('ResultList', () => {
  it('T212 : une ligne par tournoi avec date, nom, lieu, cadence et lien vers la fiche', () => {
    render(ResultList, { ...base, result: { items: [ev(), ev({ id: '22222222-2222-2222-2222-222222222222', name: 'Blitz Lyon', city: 'Lyon', cadence: 'blitz' })], page: 1, pageSize: 20, total: 2 } });
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByText('Open de Paris')).toBeInTheDocument();
    expect(screen.getByText('Paris, FR')).toBeInTheDocument();
    expect(screen.getByText('Classique')).toBeInTheDocument();
    const links = screen.getAllByRole('link', { name: /Voir la fiche/ });
    expect(links[0]).toHaveAttribute('href', '/tournois/11111111-1111-1111-1111-111111111111');
  });
  it('T213 : aucun résultat', () => {
    render(ResultList, { ...base, result: { items: [], page: 1, pageSize: 20, total: 0 } });
    expect(screen.getByText(/Aucun tournoi/)).toBeInTheDocument();
  });
  it('T214 : erreur → message et bouton Réessayer', async () => {
    const onretry = vi.fn();
    render(ResultList, { ...base, onretry, result: null, error: 'Impossible de joindre le serveur.' });
    expect(screen.getByRole('alert')).toHaveTextContent('Impossible de joindre');
    await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(onretry).toHaveBeenCalled();
  });
  it('T215 : pagination par numéros de pages', () => {
    render(ResultList, { ...base, result: { items: [ev()], page: 2, pageSize: 1, total: 3 } });
    expect(screen.getByRole('link', { name: 'Page 1' })).toHaveAttribute('href', '/tournois?page=1');
    expect(screen.getByRole('link', { name: 'Page 3' })).toHaveAttribute('href', '/tournois?page=3');
    expect(screen.getByText('2')).toHaveAttribute('aria-current', 'page');
  });
  it('T217 : un nom piégé reste du texte', () => {
    const { container } = render(ResultList, { ...base, result: { items: [ev({ name: '<img src=x onerror=alert(1)>' })], page: 1, pageSize: 20, total: 1 } });
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByText('<img src=x onerror=alert(1)>')).toBeInTheDocument();
  });
});
