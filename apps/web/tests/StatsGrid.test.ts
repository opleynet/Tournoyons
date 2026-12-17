import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import StatsGrid from '../src/lib/components/StatsGrid.svelte';
import type { Stats } from '../src/lib/types';

const row = (sport: string, tournaments: number) => ({ sport, tournaments, carpools: null, housing: null, forum: null, market: null });
const stats = (o: Partial<Stats> = {}): Stats => ({
  sports: [row('chess', 12), row('table_tennis', 0), row('badminton', 1240)],
  totals: { tournaments: 1252, carpools: null, housing: null, forum: null, market: null },
  generatedAt: '2027-03-10T12:00:00Z',
  ...o,
});
const base = { error: null, onretry: vi.fn() };

describe('StatsGrid', () => {
  it('T320 : une carte par sport, cinq lignes chacune', () => {
    render(StatsGrid, { ...base, stats: stats() });
    const cards = screen.getAllByRole('article');
    expect(cards).toHaveLength(3);
    expect(within(cards[0]!).getByRole('heading', { name: 'Échecs' })).toBeInTheDocument();
    for (const label of ['Tournois', 'Covoiturage', 'Logement', 'Forum', 'Marché']) {
      expect(within(cards[0]!).getByText(label)).toBeInTheDocument();
    }
  });
  it('T321 : modules absents → « Bientôt »', () => {
    render(StatsGrid, { ...base, stats: stats() });
    expect(screen.getAllByText('Bientôt')).toHaveLength(12);
  });
  it('T322 : nombres formatés', () => {
    render(StatsGrid, { ...base, stats: stats() });
    expect(screen.getByText((t) => t.replace(/\s/g, ' ') === '1 240')).toBeInTheDocument();
  });
  it('T323/T324 : seul le compteur d’échecs est un lien vers /tournois', () => {
    render(StatsGrid, { ...base, stats: stats() });
    const links = screen.getAllByRole('link', { name: /Voir/ });
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute('href', '/tournois');
    expect(within(screen.getAllByRole('article')[0]!).getByRole('link', { name: /Voir les 12 tournois/ })).toBeInTheDocument();
  });
  it('T325 : total général', () => {
    render(StatsGrid, { ...base, stats: stats() });
    expect(screen.getByText((t) => t.replace(/\s/g, ' ') === '1 252 tournois à venir')).toBeInTheDocument();
  });
  it('T325 : singulier', () => {
    render(StatsGrid, { ...base, stats: stats({ sports: [row('chess', 1)], totals: { tournaments: 1, carpools: null, housing: null, forum: null, market: null } }) });
    expect(screen.getByText('1 tournoi à venir')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Voir le tournoi' })).toBeInTheDocument();
  });
  it('T326 : erreur → message et Réessayer', async () => {
    const onretry = vi.fn();
    render(StatsGrid, { stats: null, error: 'Impossible de joindre le serveur.', onretry });
    expect(screen.getByRole('alert')).toHaveTextContent('Impossible de joindre');
    await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(onretry).toHaveBeenCalled();
  });
  it('T327 : un nom de sport hostile reste du texte', () => {
    const { container } = render(StatsGrid, { ...base, stats: stats({ sports: [row('<img src=x onerror=alert(1)>', 3)] }) });
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByRole('heading', { name: '<img src=x onerror=alert(1)>' })).toBeInTheDocument();
  });
});
