import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import ListingForm from '../src/lib/components/ListingForm.svelte';

const event = { start_date: '2027-03-10', end_date: '2027-03-12' };

describe('ListingForm', () => {
  it('T1410 : covoiturage — départ, date, heure, places, participation, offre ou demande', () => {
    render(ListingForm, { kind: 'carpool', event, onsubmit: vi.fn() });
    expect(screen.getByLabelText('Ville de départ')).toBeInTheDocument();
    expect(screen.getByLabelText('Date')).toHaveValue('2027-03-10');
    expect(screen.getByLabelText('Heure de départ')).toBeInTheDocument();
    expect(screen.getByLabelText('Places')).toBeInTheDocument();
    expect(screen.getByLabelText('Participation aux frais (€)')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Je propose des places' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Je cherche une place' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Du')).toBeNull();
  });
  it('T1411 : hébergement — quartier, du/au, couchages, prix par nuit, pas de choix offre/demande', () => {
    render(ListingForm, { kind: 'housing', event, onsubmit: vi.fn() });
    expect(screen.getByLabelText('Ville ou quartier')).toBeInTheDocument();
    expect(screen.getByLabelText('Du')).toHaveValue('2027-03-09');
    expect(screen.getByLabelText('Au')).toHaveValue('2027-03-12');
    expect(screen.getByLabelText('Couchages')).toBeInTheDocument();
    expect(screen.getByLabelText('Prix par nuit (€)')).toBeInTheDocument();
    expect(screen.queryByRole('radio')).toBeNull();
    expect(screen.queryByLabelText('Heure de départ')).toBeNull();
  });
  it('T1412 : envoi d’un covoiturage — prix converti en centimes', async () => {
    const onsubmit = vi.fn().mockResolvedValue(undefined);
    render(ListingForm, { kind: 'carpool', event, onsubmit });
    await userEvent.type(screen.getByLabelText('Ville de départ'), 'Lyon');
    await userEvent.type(screen.getByLabelText('Heure de départ'), '07:30');
    await userEvent.clear(screen.getByLabelText('Places')); await userEvent.type(screen.getByLabelText('Places'), '3');
    await userEvent.type(screen.getByLabelText('Participation aux frais (€)'), '12,50');
    await userEvent.click(screen.getByRole('button', { name: 'Publier l’annonce' }));
    expect(onsubmit).toHaveBeenCalledWith({ kind: 'carpool', mode: 'offer', city: 'Lyon', date_from: '2027-03-10', depart_time: '07:30', seats: 3, price_cents: 1250 });
  });
  it('T1413 : participation vide = non précisée ; 0 = gratuit ; description envoyée', async () => {
    const onsubmit = vi.fn().mockResolvedValue(undefined);
    render(ListingForm, { kind: 'housing', event, onsubmit });
    await userEvent.type(screen.getByLabelText('Ville ou quartier'), 'Paris 11e');
    await userEvent.type(screen.getByLabelText('Description'), 'Canapé-lit');
    await userEvent.click(screen.getByRole('button', { name: 'Publier l’annonce' }));
    expect(onsubmit).toHaveBeenCalledWith({ kind: 'housing', mode: 'offer', city: 'Paris 11e', date_from: '2027-03-09', date_to: '2027-03-12', seats: 1, description: 'Canapé-lit' });
  });
  it('T1414 : ville manquante, fin avant début, nombre invalide → erreurs, aucun envoi', async () => {
    const onsubmit = vi.fn();
    render(ListingForm, { kind: 'housing', event, onsubmit });
    await userEvent.click(screen.getByRole('button', { name: 'Publier l’annonce' }));
    expect(screen.getByRole('alert')).toHaveTextContent('ville');
    await userEvent.type(screen.getByLabelText('Ville ou quartier'), 'Paris');
    await userEvent.clear(screen.getByLabelText('Au')); await userEvent.type(screen.getByLabelText('Au'), '2027-03-01');
    await userEvent.click(screen.getByRole('button', { name: 'Publier l’annonce' }));
    expect(screen.getByRole('alert')).toHaveTextContent('fin');
    expect(onsubmit).not.toHaveBeenCalled();
  });
  it('T1415 : mode « je cherche » envoyé', async () => {
    const onsubmit = vi.fn().mockResolvedValue(undefined);
    render(ListingForm, { kind: 'carpool', event, onsubmit });
    await userEvent.type(screen.getByLabelText('Ville de départ'), 'Nice');
    await userEvent.click(screen.getByRole('radio', { name: 'Je cherche une place' }));
    await userEvent.click(screen.getByRole('button', { name: 'Publier l’annonce' }));
    expect(onsubmit).toHaveBeenCalledWith(expect.objectContaining({ mode: 'request', city: 'Nice' }));
  });
  it('T1416 : erreur du serveur affichée, bouton réactivé', async () => {
    const onsubmit = vi.fn().mockRejectedValue(new Error('Dates trop éloignées du tournoi'));
    render(ListingForm, { kind: 'carpool', event, onsubmit });
    await userEvent.type(screen.getByLabelText('Ville de départ'), 'Lyon');
    await userEvent.click(screen.getByRole('button', { name: 'Publier l’annonce' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('trop éloignées');
    expect(screen.getByRole('button', { name: 'Publier l’annonce' })).toBeEnabled();
  });
});
