import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import ImportStatusCard from '../src/lib/components/ImportStatusCard.svelte';
import type { ImportStatus } from '../src/lib/types';

const st = (o: Partial<ImportStatus> = {}): ImportStatus => ({
  last_run_at: '2026-12-20T10:05:00Z', last_mode: 'manual', last_admin: 'Olivier Pleynet', valid: 412, past: 38, ...o,
});
const card = () => screen.getByRole('region', { name: 'État des tournois' });

describe('ImportStatusCard', () => {
  it('T992 : dernier import manuel → date, heure de Paris et nom de l’admin', () => {
    render(ImportStatusCard, { status: st() });
    expect(card()).toHaveTextContent('20 décembre 2026 à 11:05');
    expect(card()).toHaveTextContent('Manuel');
    expect(card()).toHaveTextContent('Olivier Pleynet');
  });
  it('T993 : dernier import automatique', () => {
    render(ImportStatusCard, { status: st({ last_mode: 'auto', last_admin: null }) });
    expect(card()).toHaveTextContent('Automatique');
    expect(card()).not.toHaveTextContent('Manuel');
  });
  it('T994 : manuel sans nom (compte supprimé) → « un administrateur »', () => {
    render(ImportStatusCard, { status: st({ last_admin: null }) });
    expect(card()).toHaveTextContent('Manuel (un administrateur)');
  });
  it('T995 : nombre de tournois valides à ce jour et de tournois passés', () => {
    render(ImportStatusCard, { status: st() });
    expect(screen.getByText('Tournois valides à ce jour').nextElementSibling).toHaveTextContent('412');
    expect(screen.getByText('Tournois passés').nextElementSibling).toHaveTextContent('38');
  });
  it('T996 : jamais importé', () => {
    render(ImportStatusCard, { status: st({ last_run_at: null, last_mode: null, last_admin: null, valid: 0, past: 0 }) });
    expect(card()).toHaveTextContent('Aucun import pour l’instant');
    expect(screen.getByText('Tournois valides à ce jour').nextElementSibling).toHaveTextContent('0');
  });
  it('T997 : chargement et erreur', () => {
    const { unmount } = render(ImportStatusCard, { status: null });
    expect(screen.getByRole('status')).toHaveTextContent('Chargement');
    unmount();
    render(ImportStatusCard, { status: null, error: 'Impossible de charger l’état.' });
    expect(screen.getByRole('alert')).toHaveTextContent('Impossible de charger');
  });
  it('T998 : grands nombres lisibles', () => {
    render(ImportStatusCard, { status: st({ valid: 12345 }) });
    expect(screen.getByText('Tournois valides à ce jour').nextElementSibling?.textContent?.replace(/\s/g, '')).toBe('12345');
  });
});
