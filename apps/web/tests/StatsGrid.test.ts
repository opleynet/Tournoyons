import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import StatsGrid from '../src/lib/components/StatsGrid.svelte';
import type { Stats } from '../src/lib/types';

const stats = (o: Partial<Stats> = {}): Stats => ({
  users: { total: 1240, recent: 18 },
  tournaments: { total: 635, upcoming: 629, past: 6 },
  carpools: null, housing: null, forum: null, market: null,
  generatedAt: '2027-03-10T12:00:00Z',
  ...o,
});
const base = { error: null, onretry: vi.fn() };
const col = (name: string) => screen.getByRole('article', { name });
const value = (c: HTMLElement, label: string) => within(c).getByText(label).nextElementSibling as HTMLElement;
const norm = (el: HTMLElement) => el.textContent!.replace(/\s/g, ' ').trim();

describe('StatsGrid — La communauté en chiffres', () => {
  it('T320 : six colonnes, dans l’ordre', () => {
    render(StatsGrid, { ...base, stats: stats() });
    const heads = screen.getAllByRole('article').map((a) => within(a).getByRole('heading').textContent);
    expect(heads).toEqual(['Membres', 'Tournois', 'Covoiturage', 'Logement', 'Forum', 'Marché']);
  });
  it('T321 : colonne Membres — inscrits et nouveaux sur 30 jours', () => {
    render(StatsGrid, { ...base, stats: stats() });
    expect(norm(value(col('Membres'), 'Inscrits'))).toBe('1 240');
    expect(norm(value(col('Membres'), 'Nouveaux (30 jours)'))).toBe('18');
  });
  it('T322 : colonne Tournois — total, à venir, passés', () => {
    render(StatsGrid, { ...base, stats: stats() });
    const c = col('Tournois');
    expect(norm(value(c, 'Total'))).toBe('635');
    expect(norm(value(c, 'À venir'))).toBe('629');
    expect(norm(value(c, 'Passés'))).toBe('6');
  });
  it('T323 : les tournois à venir mènent à la recherche /tournois', () => {
    render(StatsGrid, { ...base, stats: stats() });
    const a = within(col('Tournois')).getByRole('link', { name: 'Voir les 629 tournois à venir' });
    expect(a).toHaveAttribute('href', '/tournois');
    expect(screen.getAllByRole('link')).toHaveLength(1);
  });
  it('T324 : un seul tournoi à venir → libellé du lien au singulier', () => {
    render(StatsGrid, { ...base, stats: stats({ tournaments: { total: 2, upcoming: 1, past: 1 } }) });
    expect(screen.getByRole('link', { name: 'Voir le tournoi à venir' })).toBeInTheDocument();
  });
  it('T325 : aucun tournoi à venir → pas de lien, un zéro', () => {
    render(StatsGrid, { ...base, stats: stats({ tournaments: { total: 3, upcoming: 0, past: 3 } }) });
    expect(screen.queryByRole('link')).toBeNull();
    expect(norm(value(col('Tournois'), 'À venir'))).toBe('0');
  });
  it('T326 : covoiturage, logement, forum, marché → « Bientôt »', () => {
    render(StatsGrid, { ...base, stats: stats() });
    for (const name of ['Covoiturage', 'Logement', 'Forum', 'Marché']) {
      expect(within(col(name)).getByText('Bientôt')).toBeInTheDocument();
    }
    expect(screen.getAllByText('Bientôt')).toHaveLength(4);
  });
  it('T327 : un module disponible affiche son nombre', () => {
    render(StatsGrid, { ...base, stats: stats({ market: 42 }) });
    expect(within(col('Marché')).getByText('42')).toBeInTheDocument();
    expect(screen.getAllByText('Bientôt')).toHaveLength(3);
  });
  it('T2140 : colonne Logement — total, en cours (lien vers /logement), passés', () => {
    render(StatsGrid, { ...base, stats: stats({ housing: { total: 1250, ongoing: 40, past: 1210 } }) });
    const c = col('Logement');
    expect(norm(value(c, 'Total'))).toBe('1 250');
    expect(norm(value(c, 'En cours'))).toBe('40');
    expect(norm(value(c, 'Passés'))).toBe('1 210');
    expect(within(c).getByRole('link', { name: /logements? en cours/i })).toHaveAttribute('href', '/logement');
    expect(within(c).queryByText('Bientôt')).toBeNull();
  });
  it('T327b : colonne Covoiturage — total, en cours, passés', () => {
    render(StatsGrid, { ...base, stats: stats({ carpools: { total: 1250, ongoing: 40, past: 1210 } }) });
    const c = col('Covoiturage');
    expect(norm(value(c, 'Total'))).toBe('1 250');
    expect(norm(value(c, 'En cours'))).toBe('40');
    expect(norm(value(c, 'Passés'))).toBe('1 210');
    expect(within(c).queryByText('Bientôt')).toBeNull();
  });
  it('T327c : covoiturage indisponible (null) → « Bientôt »', () => {
    render(StatsGrid, { ...base, stats: stats({ carpools: null }) });
    expect(within(col('Covoiturage')).getByText('Bientôt')).toBeInTheDocument();
  });
  it('T328 : erreur → message et Réessayer', async () => {
    const onretry = vi.fn();
    render(StatsGrid, { stats: null, error: 'Impossible de joindre le serveur.', onretry });
    expect(screen.getByRole('alert')).toHaveTextContent('Impossible de joindre');
    await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(onretry).toHaveBeenCalled();
  });
  it('T329 : ni erreur ni données → rien d’affiché', () => {
    render(StatsGrid, { stats: null, error: null, onretry: vi.fn() });
    expect(screen.queryByRole('article')).toBeNull();
  });
});
