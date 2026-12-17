import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import EventDetail from '../src/lib/components/EventDetail.svelte';
import type { EventItem } from '../src/lib/types';

const ev = (o: Partial<EventItem> = {}): EventItem => ({
  id: 'x', name: 'Open de Paris', sport: 'chess', description: 'Neuf rondes.', start_date: '2027-03-17', end_date: '2027-03-21',
  country: 'FR', city: 'Paris', cadence: 'classic', website_url: 'https://exemple.fr/open', ...o,
});

describe('EventDetail', () => {
  it('T220 : affiche nom, dates, lieu, cadence, description et lien', () => {
    render(EventDetail, { event: ev() });
    expect(screen.getByRole('heading', { level: 1, name: 'Open de Paris' })).toBeInTheDocument();
    expect(screen.getByText('17 mars 2027 au 21 mars 2027')).toBeInTheDocument();
    expect(screen.getByText('Paris, FR')).toBeInTheDocument();
    expect(screen.getByText('Classique')).toBeInTheDocument();
    expect(screen.getByText('Neuf rondes.')).toBeInTheDocument();
  });
  it('T221 : champs facultatifs absents → rien de cassé', () => {
    render(EventDetail, { event: ev({ description: null, website_url: null, cadence: null }) });
    expect(screen.queryByRole('link', { name: /site officiel/i })).toBeNull();
    expect(screen.queryByText('Neuf rondes.')).toBeNull();
  });
  it('T223 : lien https avec rel et target', () => {
    render(EventDetail, { event: ev() });
    const a = screen.getByRole('link', { name: /site officiel/i });
    expect(a).toHaveAttribute('href', 'https://exemple.fr/open');
    expect(a).toHaveAttribute('rel', 'noopener noreferrer');
    expect(a).toHaveAttribute('target', '_blank');
  });
  it('T224 : lien javascript: affiché en texte, non cliquable', () => {
    render(EventDetail, { event: ev({ website_url: 'javascript:alert(1)' }) });
    expect(screen.queryByRole('link', { name: /site officiel/i })).toBeNull();
  });
});
