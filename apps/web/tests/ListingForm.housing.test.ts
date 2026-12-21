import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import ListingForm from '../src/lib/components/ListingForm.svelte';

const event = { start_date: '2027-03-10', end_date: '2027-03-12' };
const img = (name = 'a.jpg', type = 'image/jpeg') => new File([new Uint8Array(100)], name, { type });
const publish = () => screen.getByRole('button', { name: 'Publier l’annonce' });
const typeIn = async (label: string, value: string) => { const el = screen.getByLabelText(label); await userEvent.clear(el); if (value) await userEvent.type(el, value); };
async function fillBasics() {
  await userEvent.type(screen.getByLabelText('Ville'), 'Lyon 3e');
  await userEvent.type(screen.getByLabelText('Adresse du logement'), '12 rue X, 69002 Lyon');
}
const setup = (onsubmit = vi.fn().mockResolvedValue(undefined)) => { render(ListingForm, { kind: 'housing', event, onsubmit }); return onsubmit; };

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:preview');
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => vi.restoreAllMocks());

describe('ListingForm — hébergement', () => {
  it('T2115 : champs de la fiche du logement et des photos', () => {
    setup();
    for (const l of ['Adresse du logement', 'Chambres', 'Lits', 'Surface (m², facultatif)', 'Prix par nuit et par personne (€)', 'Photo principale', 'Autres photos (8 au plus)']) expect(screen.getByLabelText(l)).toBeInTheDocument();
    expect(screen.getByText(/Visible seulement de vous et des invités/)).toBeInTheDocument();
  });
  it('T2116 : valeurs par défaut : 1 chambre, 1 lit, 1 couchage', () => {
    setup();
    expect([screen.getByLabelText('Chambres'), screen.getByLabelText('Lits'), screen.getByLabelText('Couchages')].map((e) => (e as HTMLInputElement).value)).toEqual(['1', '1', '1']);
  });
  it('T2117 : envoi complet : champs convertis, prix en centimes, liste de fichiers vide', async () => {
    const onsubmit = setup();
    await fillBasics();
    await typeIn('Couchages', '4'); await typeIn('Chambres', '2'); await typeIn('Lits', '3');
    await typeIn('Surface (m², facultatif)', '45'); await typeIn('Prix par nuit et par personne (€)', '20');
    await userEvent.click(publish());
    expect(onsubmit).toHaveBeenCalledWith(
      { kind: 'housing', mode: 'offer', city: 'Lyon 3e', date_from: '2027-03-09', date_to: '2027-03-12', seats: 4, address: '12 rue X, 69002 Lyon', bedrooms: 2, beds: 3, area_m2: 45, price_cents: 2000 }, []);
  });
  it('T2117b : surface et prix vides ne sont pas envoyés ; 0 chambre = studio', async () => {
    const onsubmit = setup();
    await fillBasics(); await typeIn('Chambres', '0');
    await userEvent.click(publish());
    const [sent] = onsubmit.mock.calls[0]!;
    expect(sent).toMatchObject({ bedrooms: 0, beds: 1 });
    expect(sent).not.toHaveProperty('area_m2');
    expect(sent).not.toHaveProperty('price_cents');
  });
  it('T2118 : adresse trop courte, chambres, lits, surface invalides → message, aucun envoi', async () => {
    const onsubmit = setup();
    await userEvent.type(screen.getByLabelText('Ville'), 'Lyon');
    await userEvent.type(screen.getByLabelText('Adresse du logement'), 'abcd');
    await userEvent.click(publish());
    expect(screen.getByRole('alert')).toHaveTextContent('adresse');
    await typeIn('Adresse du logement', '12 rue X');
    for (const [label, bad, word] of [['Chambres', '21', 'Chambres'], ['Chambres', 'x', 'Chambres'], ['Lits', '0', 'Lits'], ['Lits', '31', 'Lits'], ['Surface (m², facultatif)', '4', 'Surface'], ['Surface (m², facultatif)', '1001', 'Surface']] as const) {
      await typeIn(label, bad);
      await userEvent.click(publish());
      expect(screen.getByRole('alert'), `${label}=${bad}`).toHaveTextContent(word);
      await typeIn(label, label === 'Surface (m², facultatif)' ? '' : '1');
    }
    expect(onsubmit).not.toHaveBeenCalled();
  });
  it('T2119 : la fin doit être au moins une nuit après le début', async () => {
    const onsubmit = setup();
    await fillBasics();
    fireEvent.input(screen.getByLabelText('Au'), { target: { value: '2027-03-09' } });
    await userEvent.click(publish());
    expect(screen.getByRole('alert')).toHaveTextContent('au moins une nuit');
    expect(onsubmit).not.toHaveBeenCalled();
  });
  it('T2120 : photo principale et autres : aperçus, fichiers transmis dans l’ordre', async () => {
    const onsubmit = setup();
    await fillBasics();
    const main = img('main.jpg'), o1 = img('o1.png', 'image/png'), o2 = img('o2.webp', 'image/webp');
    await userEvent.upload(screen.getByLabelText('Photo principale'), main);
    await userEvent.upload(screen.getByLabelText('Autres photos (8 au plus)'), [o1, o2]);
    expect(screen.getByRole('img', { name: 'Aperçu de la photo principale' })).toBeInTheDocument();
    expect(screen.getAllByRole('img', { name: /Aperçu de l’autre photo/ })).toHaveLength(2);
    await userEvent.click(publish());
    expect(onsubmit.mock.calls[0]![1]).toEqual([main, o1, o2]);
  });
  it('T2121 : format non pris en charge ou fichier trop lourd : refusé avec message, non ajouté', async () => {
    const user = userEvent.setup({ applyAccept: false });
    const onsubmit = setup();
    await fillBasics();
    await user.upload(screen.getByLabelText('Photo principale'), img('a.gif', 'image/gif'));
    expect(screen.getByRole('alert')).toHaveTextContent('JPEG, PNG ou WebP');
    expect(screen.queryByRole('img', { name: 'Aperçu de la photo principale' })).toBeNull();
    const big = new File([new Uint8Array(12 * 1024 * 1024 + 1)], 'big.jpg', { type: 'image/jpeg' });
    await user.upload(screen.getByLabelText('Photo principale'), big);
    expect(screen.getByRole('alert')).toHaveTextContent('trop lourd');
    await user.click(publish());
    expect(onsubmit.mock.calls[0]![1]).toEqual([]);
  });
  it('T2122 : huit autres photos au plus', async () => {
    setup();
    await userEvent.upload(screen.getByLabelText('Autres photos (8 au plus)'), Array.from({ length: 9 }, (_, i) => img(`p${i}.jpg`)));
    expect(screen.getAllByRole('img', { name: /Aperçu de l’autre photo/ })).toHaveLength(8);
    expect(screen.getByRole('alert')).toHaveTextContent('8');
  });
  it('T2123 : retirer la photo principale ou une autre photo', async () => {
    setup();
    await userEvent.upload(screen.getByLabelText('Photo principale'), img());
    await userEvent.upload(screen.getByLabelText('Autres photos (8 au plus)'), [img('b.jpg'), img('c.jpg')]);
    await userEvent.click(screen.getByRole('button', { name: 'Retirer l’autre photo 1' }));
    expect(screen.getAllByRole('img', { name: /Aperçu de l’autre photo/ })).toHaveLength(1);
    await userEvent.click(screen.getByRole('button', { name: 'Retirer la photo principale' }));
    expect(screen.queryByRole('img', { name: 'Aperçu de la photo principale' })).toBeNull();
    expect(URL.revokeObjectURL).toHaveBeenCalled();
  });
  it('T2124 : autres photos sans photo principale → message, aucun envoi', async () => {
    const onsubmit = setup();
    await fillBasics();
    await userEvent.upload(screen.getByLabelText('Autres photos (8 au plus)'), img());
    await userEvent.click(publish());
    expect(screen.getByRole('alert')).toHaveTextContent('photo principale');
    expect(onsubmit).not.toHaveBeenCalled();
  });
  it('T2125 : covoiturage : aucun champ de logement ni de photo', () => {
    render(ListingForm, { kind: 'carpool', event, onsubmit: vi.fn() });
    for (const l of ['Adresse du logement', 'Chambres', 'Lits', 'Photo principale']) expect(screen.queryByLabelText(l)).toBeNull();
  });
  it('T2126 : erreur de publication affichée, le bouton redevient actif', async () => {
    const onsubmit = vi.fn().mockRejectedValue(new Error('Photo non reconnue'));
    setup(onsubmit);
    await fillBasics();
    await userEvent.click(publish());
    expect(await screen.findByRole('alert')).toHaveTextContent('Photo non reconnue');
    expect(publish()).toBeEnabled();
  });
  it('T2127 : quartier facultatif envoyé nettoyé ; vide → absent ; ville obligatoire', async () => {
    const onsubmit = setup();
    await fillBasics();
    await userEvent.type(screen.getByLabelText('Quartier (facultatif)'), '  Part-Dieu ');
    await userEvent.click(publish());
    expect(onsubmit.mock.calls[0]![0]).toMatchObject({ city: 'Lyon 3e', district: 'Part-Dieu' });
  });
  it('T2127b : sans quartier : pas de champ district ; sans ville : message', async () => {
    const onsubmit = setup();
    await fillBasics();
    await userEvent.click(publish());
    expect(onsubmit.mock.calls[0]![0]).not.toHaveProperty('district');
    onsubmit.mockClear();
    await typeIn('Ville', '');
    await userEvent.click(publish());
    expect(onsubmit).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('ville');
  });
});
