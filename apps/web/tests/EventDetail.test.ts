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

  it('T224 : détails importés (adresse, rondes, cadence, organisateur, tarifs)', () => {
    render(EventDetail, { event: ev({
      address: '1 rue X 69000 Lyon', rounds: 7, time_control: "1h30 + [30'']", organizer: 'Club Y', fee_senior: '30 €', fee_junior: '20 €', source: 'ffe',
    }) });
    expect(screen.getByText('1 rue X 69000 Lyon')).toBeInTheDocument();
    expect(screen.getByText('7')).toBeInTheDocument();
    expect(screen.getByText("1h30 + [30'']")).toBeInTheDocument();
    expect(screen.getByText('Club Y')).toBeInTheDocument();
    expect(screen.getByText('Senior 30 € · Jeune 20 €')).toBeInTheDocument();
  });
  it('T225 : source FFE → le lien s’appelle « Fiche FFE » et la provenance est indiquée', () => {
    render(EventDetail, { event: ev({ source: 'ffe', website_url: 'https://www.echecs.asso.fr/FicheTournoi.aspx?Ref=1' }) });
    expect(screen.getByRole('link', { name: /fiche ffe/i })).toHaveAttribute('href', 'https://www.echecs.asso.fr/FicheTournoi.aspx?Ref=1');
    expect(screen.getByText(/Source : FFE/)).toBeInTheDocument();
  });
  it('T226 : un tournoi saisi à la main n’affiche aucune ligne de détail vide', () => {
    render(EventDetail, { event: ev() });
    for (const t of ['Adresse', 'Rondes', 'Organisateur', 'Tarifs', 'Temps de jeu']) expect(screen.queryByText(t)).toBeNull();
  });
});
