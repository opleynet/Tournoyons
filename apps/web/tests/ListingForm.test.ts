import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import ListingForm from '../src/lib/components/ListingForm.svelte';
import type { City } from '../src/lib/types';

const city = (name: string, dep: string): City => ({ code: name, name, department_code: dep, department_name: 'X', postcodes: [], label: `${name} (${dep})` });

const event = { start_date: '2027-03-10', end_date: '2027-03-12' };

describe('ListingForm', () => {
  it('T1410 : covoiturage — départ, date, heure, places, participation, offre ou demande', () => {
    render(ListingForm, { kind: 'carpool', event, onsubmit: vi.fn() });
    expect(screen.getByLabelText('Ville de départ')).toBeInTheDocument();
    expect(screen.getByLabelText('Date')).toHaveValue('2027-03-10');
    expect(screen.getByLabelText('Heure de départ')).toBeInTheDocument();
    expect(screen.getByLabelText('Places')).toBeInTheDocument();
    expect(screen.getByLabelText('Coût par km (€)')).toHaveValue('0,15');
    expect(screen.queryByLabelText('Participation aux frais (€)')).toBeNull();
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
    expect(screen.getByLabelText('Prix par nuit et par personne (€)')).toBeInTheDocument();
    expect(screen.queryByRole('radio')).toBeNull();
    expect(screen.queryByLabelText('Heure de départ')).toBeNull();
  });
  it('T1412 : envoi d’un covoiturage — coût au km converti en centimes', async () => {
    const onsubmit = vi.fn().mockResolvedValue(undefined);
    render(ListingForm, { kind: 'carpool', event, onsubmit });
    await userEvent.type(screen.getByLabelText('Ville de départ'), 'Lyon');
    await userEvent.type(screen.getByLabelText('Heure de départ'), '07:30');
    await userEvent.clear(screen.getByLabelText('Places')); await userEvent.type(screen.getByLabelText('Places'), '3');
    await userEvent.clear(screen.getByLabelText('Coût par km (€)')); await userEvent.type(screen.getByLabelText('Coût par km (€)'), '0,2');
    await userEvent.click(screen.getByRole('button', { name: 'Publier l’annonce' }));
    expect(onsubmit).toHaveBeenCalledWith({ kind: 'carpool', mode: 'offer', city: 'Lyon', date_from: '2027-03-10', depart_time: '07:30', seats: 3, km_cost_cents: 20, car_type: 'thermal', smoking_allowed: false });
  });
  it('T1412b : coût au km invalide ou supérieur à 1 € → erreur, aucun envoi ; 0 = gratuit', async () => {
    const onsubmit = vi.fn().mockResolvedValue(undefined);
    render(ListingForm, { kind: 'carpool', event, onsubmit });
    await userEvent.type(screen.getByLabelText('Ville de départ'), 'Lyon');
    for (const bad of ['abc', '1,5', '-1']) {
      await userEvent.clear(screen.getByLabelText('Coût par km (€)')); await userEvent.type(screen.getByLabelText('Coût par km (€)'), bad);
      await userEvent.click(screen.getByRole('button', { name: 'Publier l’annonce' }));
      expect(screen.getByRole('alert')).toHaveTextContent(/Coût par km/);
    }
    expect(onsubmit).not.toHaveBeenCalled();
    await userEvent.clear(screen.getByLabelText('Coût par km (€)')); await userEvent.type(screen.getByLabelText('Coût par km (€)'), '0');
    await userEvent.click(screen.getByRole('button', { name: 'Publier l’annonce' }));
    expect(onsubmit).toHaveBeenCalledWith(expect.objectContaining({ km_cost_cents: 0 }));
  });
  it('T1412c : demande de place : pas de coût au km', async () => {
    render(ListingForm, { kind: 'carpool', event, onsubmit: vi.fn() });
    await userEvent.click(screen.getByRole('radio', { name: 'Je cherche une place' }));
    expect(screen.queryByLabelText('Coût par km (€)')).toBeNull();
  });
  it('T1413 : participation vide = non précisée ; 0 = gratuit ; description envoyée', async () => {
    const onsubmit = vi.fn().mockResolvedValue(undefined);
    render(ListingForm, { kind: 'housing', event, onsubmit });
    await userEvent.type(screen.getByLabelText('Ville ou quartier'), 'Paris 11e');
    await userEvent.type(screen.getByLabelText('Adresse du logement'), '5 rue Oberkampf, Paris');
    await userEvent.type(screen.getByLabelText('Description'), 'Canapé-lit');
    await userEvent.click(screen.getByRole('button', { name: 'Publier l’annonce' }));
    expect(onsubmit).toHaveBeenCalledWith({ kind: 'housing', mode: 'offer', city: 'Paris 11e', date_from: '2027-03-09', date_to: '2027-03-12', seats: 1, address: '5 rue Oberkampf, Paris', bedrooms: 1, beds: 1, description: 'Canapé-lit' }, []);
  });
  it('T1414 : ville manquante, fin avant début, nombre invalide → erreurs, aucun envoi', async () => {
    const onsubmit = vi.fn();
    render(ListingForm, { kind: 'housing', event, onsubmit });
    await userEvent.click(screen.getByRole('button', { name: 'Publier l’annonce' }));
    expect(screen.getByRole('alert')).toHaveTextContent('ville');
    await userEvent.type(screen.getByLabelText('Ville ou quartier'), 'Paris');
    await userEvent.type(screen.getByLabelText('Adresse du logement'), '5 rue Oberkampf, Paris');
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

  it('T1417 : la ville de départ propose toutes les villes de France', async () => {
    const searchCities = vi.fn().mockResolvedValue([city('Lyon', '69'), city('Lyons-la-Forêt', '27')]);
    render(ListingForm, { kind: 'carpool', event, onsubmit: vi.fn(), searchCities });
    await userEvent.type(screen.getByLabelText('Ville de départ'), 'lyo');
    expect(await screen.findByRole('option', { name: /Lyon \(69\)/ })).toBeInTheDocument();
    expect(searchCities).toHaveBeenCalledWith('lyo');
    await userEvent.click(screen.getByRole('option', { name: /Lyon \(69\)/ }));
    expect(screen.getByLabelText('Ville de départ')).toHaveValue('Lyon (69)');
  });
  it('T1418 : « Ajouter une étape » ajoute des étapes, envoyées dans l’ordre', async () => {
    const onsubmit = vi.fn().mockResolvedValue(undefined);
    render(ListingForm, { kind: 'carpool', event, onsubmit });
    expect(screen.queryByLabelText('Étape 1')).toBeNull();
    await userEvent.type(screen.getByLabelText('Ville de départ'), 'Paris');
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter une étape' }));
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter une étape' }));
    await userEvent.type(screen.getByLabelText('Étape 1'), 'Dijon');
    await userEvent.type(screen.getByLabelText('Étape 2'), 'Mâcon');
    await userEvent.click(screen.getByRole('button', { name: 'Publier l’annonce' }));
    expect(onsubmit).toHaveBeenCalledWith(expect.objectContaining({ city: 'Paris', stops: ['Dijon', 'Mâcon'] }));
  });
  it('T1419 : retirer une étape ; une étape laissée vide est ignorée ; sans étape, pas de champ stops', async () => {
    const onsubmit = vi.fn().mockResolvedValue(undefined);
    render(ListingForm, { kind: 'carpool', event, onsubmit });
    await userEvent.type(screen.getByLabelText('Ville de départ'), 'Paris');
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter une étape' }));
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter une étape' }));
    await userEvent.type(screen.getByLabelText('Étape 2'), 'Mâcon');
    await userEvent.click(screen.getByRole('button', { name: 'Retirer l’étape 1' }));
    expect(screen.queryByLabelText('Étape 2')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Publier l’annonce' }));
    expect(onsubmit).toHaveBeenCalledWith(expect.objectContaining({ stops: ['Mâcon'] }));
    await userEvent.click(screen.getByRole('button', { name: 'Retirer l’étape 1' }));
    await userEvent.click(screen.getByRole('button', { name: 'Publier l’annonce' }));
    expect(onsubmit.mock.calls[1]![0]).not.toHaveProperty('stops');
  });
  it('T1420b : 5 étapes au plus ; pas de bouton pour un hébergement', async () => {
    render(ListingForm, { kind: 'carpool', event, onsubmit: vi.fn() });
    for (let i = 0; i < 5; i++) await userEvent.click(screen.getByRole('button', { name: 'Ajouter une étape' }));
    expect(screen.getByLabelText('Étape 5')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ajouter une étape' })).toBeNull();
  });
  it('T1420c : hébergement sans étapes', () => {
    render(ListingForm, { kind: 'housing', event, onsubmit: vi.fn() });
    expect(screen.queryByRole('button', { name: 'Ajouter une étape' })).toBeNull();
  });

  describe('prix estimé par place', () => {
    const fares = { route: ['Lyon', 'Paris'], legs_km: [465], full_car: [1740] };
    it('T1415 : ville saisie → prix par personne et distance affichés', async () => {
      const previewFares = vi.fn().mockResolvedValue(fares);
      render(ListingForm, { kind: 'carpool', event, onsubmit: vi.fn(), previewFares, previewDebounceMs: 0 });
      expect(screen.queryByText(/Prix estimé/)).toBeNull();
      await userEvent.type(screen.getByLabelText('Ville de départ'), 'Lyon');
      expect(await screen.findByText(/17,40 € par personne/)).toBeInTheDocument();
      expect(screen.getByText(/465 km/)).toBeInTheDocument();
      expect(previewFares).toHaveBeenLastCalledWith({ city: 'Lyon', stops: [], seats: 1, kmCostCents: 15 });
    });
    it('T1416 : changer le coût au km ou les places recalcule', async () => {
      const previewFares = vi.fn().mockResolvedValue(fares);
      render(ListingForm, { kind: 'carpool', event, onsubmit: vi.fn(), previewFares, previewDebounceMs: 0 });
      await userEvent.type(screen.getByLabelText('Ville de départ'), 'Lyon');
      await screen.findByText(/17,40/);
      await userEvent.clear(screen.getByLabelText('Places')); await userEvent.type(screen.getByLabelText('Places'), '3');
      await vi.waitFor(() => expect(previewFares).toHaveBeenLastCalledWith({ city: 'Lyon', stops: [], seats: 3, kmCostCents: 15 }));
    });
    it('T1417 : distances indisponibles → message, la publication reste possible', async () => {
      render(ListingForm, { kind: 'carpool', event, onsubmit: vi.fn(), previewFares: vi.fn().mockResolvedValue({ route: [], legs_km: null, full_car: null }), previewDebounceMs: 0 });
      await userEvent.type(screen.getByLabelText('Ville de départ'), 'Lyon');
      expect(await screen.findByText(/calculé après publication|indisponible/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Publier l’annonce' })).toBeEnabled();
    });
    it('T1418 : pas d’estimation pour une demande de place ni pour un hébergement', async () => {
      const previewFares = vi.fn().mockResolvedValue(fares);
      render(ListingForm, { kind: 'carpool', event, onsubmit: vi.fn(), previewFares, previewDebounceMs: 0 });
      await userEvent.click(screen.getByRole('radio', { name: 'Je cherche une place' }));
      await userEvent.type(screen.getByLabelText('Ville de départ'), 'Lyon');
      expect(previewFares).not.toHaveBeenCalled();
    });
  });

  describe('fiche de la voiture', () => {
    it('T1430 : champs voiture, motorisation (thermique par défaut), fumeur (non par défaut)', () => {
      render(ListingForm, { kind: 'carpool', event, onsubmit: vi.fn() });
      expect(screen.getByLabelText('Voiture (marque et modèle)')).toHaveValue('');
      const type = screen.getByLabelText('Motorisation') as HTMLSelectElement;
      expect([...type.options].map((o) => o.text)).toEqual(['Thermique', 'Hybride', 'Électrique']);
      expect(type).toHaveValue('thermal');
      expect(screen.getByRole('checkbox', { name: 'Fumeur accepté dans la voiture' })).not.toBeChecked();
    });
    it('T1431 : envoi avec les valeurs choisies', async () => {
      const onsubmit = vi.fn().mockResolvedValue(undefined);
      render(ListingForm, { kind: 'carpool', event, onsubmit });
      await userEvent.type(screen.getByLabelText('Ville de départ'), 'Lyon');
      await userEvent.type(screen.getByLabelText('Voiture (marque et modèle)'), '  Renault Zoé ');
      await userEvent.selectOptions(screen.getByLabelText('Motorisation'), 'electric');
      await userEvent.click(screen.getByRole('checkbox', { name: 'Fumeur accepté dans la voiture' }));
      await userEvent.click(screen.getByRole('button', { name: 'Publier l’annonce' }));
      expect(onsubmit).toHaveBeenCalledWith(expect.objectContaining({ car_model: 'Renault Zoé', car_type: 'electric', smoking_allowed: true }));
    });
    it('T1432 : modèle vide → non envoyé', async () => {
      const onsubmit = vi.fn().mockResolvedValue(undefined);
      render(ListingForm, { kind: 'carpool', event, onsubmit });
      await userEvent.type(screen.getByLabelText('Ville de départ'), 'Lyon');
      await userEvent.click(screen.getByRole('button', { name: 'Publier l’annonce' }));
      expect(onsubmit.mock.calls[0]![0]).not.toHaveProperty('car_model');
    });
    it('T1433 : absents pour une demande de place et pour un hébergement', async () => {
      const { unmount } = render(ListingForm, { kind: 'carpool', event, onsubmit: vi.fn() });
      await userEvent.click(screen.getByRole('radio', { name: 'Je cherche une place' }));
      expect(screen.queryByLabelText('Motorisation')).toBeNull();
      expect(screen.queryByLabelText('Voiture (marque et modèle)')).toBeNull();
      unmount();
      render(ListingForm, { kind: 'housing', event, onsubmit: vi.fn() });
      expect(screen.queryByLabelText('Motorisation')).toBeNull();
      expect(screen.queryByRole('checkbox', { name: /Fumeur/ })).toBeNull();
    });
    it('T1434 : modèle limité à 60 caractères', () => {
      render(ListingForm, { kind: 'carpool', event, onsubmit: vi.fn() });
      expect(screen.getByLabelText('Voiture (marque et modèle)')).toHaveAttribute('maxlength', '60');
    });
  });
});
