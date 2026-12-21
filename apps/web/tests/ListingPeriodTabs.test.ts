import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import ListingPeriodTabs from '../src/lib/components/ListingPeriodTabs.svelte';

describe('ListingPeriodTabs : Actifs / Passés', () => {
  it('T2135 : deux liens, l’onglet courant est marqué', () => {
    render(ListingPeriodTabs, { period: 'past', href: (p: string) => `/logement?period=${p}` });
    const nav = screen.getByRole('navigation', { name: 'Période' });
    expect(nav).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Actifs' })).toHaveAttribute('href', '/logement?period=active');
    expect(screen.getByRole('link', { name: 'Passés' })).toHaveAttribute('href', '/logement?period=past');
    expect(screen.getByRole('link', { name: 'Passés' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Actifs' })).not.toHaveAttribute('aria-current');
  });
  it('T2136 : actifs courant', () => {
    render(ListingPeriodTabs, { period: 'active', href: () => '#' });
    expect(screen.getByRole('link', { name: 'Actifs' })).toHaveAttribute('aria-current', 'page');
  });
});
