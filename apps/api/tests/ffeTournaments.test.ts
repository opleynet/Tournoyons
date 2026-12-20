import { describe, expect, it } from 'vitest';
import liste from './fixtures/ffe-tournois-liste.html?raw';
import listeFin from './fixtures/ffe-tournois-liste-fin.html?raw';
import fiche from './fixtures/ffe-tournoi-fiche.html?raw';
import ficheMin from './fixtures/ffe-tournoi-fiche-minimale.html?raw';
import {
  cadenceForLevel, parseTournamentCard, parseTournamentList, resolveListDate,
} from '../src/services/ffeTournamentParsers';

const NOW = new Date('2026-12-20T12:00:00Z');

describe('liste des annonces FFE', () => {
  const page = parseTournamentList(liste, NOW);
  it('T900 : lit une ligne (ref, ville, département, nom, date de début)', () => {
    expect(page.rows[0]).toEqual({
      ref: '72288', city: 'CORBAS', department: '69', name: '17e Open International de Corbas tournoi A', start_date: '2026-12-20',
    });
  });
  it('T901 : lit toutes les lignes et ignore l’en-tête', () => {
    expect(page.rows.map((r) => r.ref)).toEqual(['72288', '73129', '73900']);
  });
  it('T902 : décode les entités du nom', () => {
    expect(page.rows[2]!.name).toBe('Open d\'hiver & blitz');
  });
  it('T903 : janvier vu en décembre → année suivante', () => {
    expect(page.rows[1]!.start_date).toBe('2027-01-02');
    expect(page.rows[2]!.start_date).toBe('2027-02-15');
  });
  it('T904 : résolution des dates (passé récent conservé, passé lointain → année suivante)', () => {
    expect(resolveListDate(10, 12, NOW)).toBe('2026-12-10');
    expect(resolveListDate(20, 6, NOW)).toBe('2027-06-20');
    expect(resolveListDate(31, 2, NOW)).toBeNull();
  });
  it('T905 : mois abrégés avec ou sans accent', () => {
    const h = (d: string) => `<tr class="liste_clair"><td>1</td><td>V</td><td>01</td><td><a href="FicheTournoi.aspx?Ref=1">N</a></td><td>${d}</td><td>FFE</td></tr>`;
    for (const [txt, iso] of [['3 févr.', '2027-02-03'], ['3 fevr.', '2027-02-03'], ['3 août', '2027-08-03'], ['3 aout', '2027-08-03'], ['3 mars', '2027-03-03'], ['3 déc.', '2026-12-03']] as const) {
      expect(parseTournamentList(h(txt), NOW).rows[0]?.start_date).toBe(iso);
    }
  });
  it('T906 : ligne sans lien de fiche ou date illisible → ignorée', () => {
    const bad = '<tr class="liste_clair"><td>1</td><td>V</td><td>01</td><td>Sans lien</td><td>3 déc.</td></tr><tr class="liste_clair"><td>2</td><td>V</td><td>01</td><td><a href="FicheTournoi.aspx?Ref=2">N</a></td><td>bientôt</td></tr>';
    expect(parseTournamentList(bad, NOW).rows).toEqual([]);
  });
  it('T907 : pager (pages visibles, bloc suivant)', () => {
    expect(page.pages).toEqual([1, 2, 3]);
    expect(page.hasNextBlock).toBe(true);
    const last = parseTournamentList(listeFin, NOW);
    expect(last.hasNextBlock).toBe(false);
  });
  it('T908 : champs cachés ASP.NET extraits', () => {
    expect(page.form).toEqual({
      __VIEWSTATE: '/wEPDwUKLTI1+abc==', __VIEWSTATEGENERATOR: '3F2A1B7C', __EVENTVALIDATION: '/wEdAAx+def==',
    });
  });
  it('T909 : page sans tableau → aucune ligne', () => {
    expect(parseTournamentList('<html></html>', NOW)).toMatchObject({ rows: [], pages: [], hasNextBlock: false });
  });
});

describe('cadence', () => {
  it.each([[1, 'classic'], [2, 'rapid'], [3, 'rapid'], [4, 'blitz']] as const)('T919 : niveau %i → %s', (l, c) => {
    expect(cadenceForLevel(l)).toBe(c);
  });
  it('T922 : niveau inconnu → null', () => expect(cadenceForLevel(9 as never)).toBeNull());
});

describe('fiche tournoi FFE', () => {
  const c = parseTournamentCard(fiche)!;
  it('T911 : nom, ville, département', () => {
    expect(c.name).toBe('1er Open de Noel de Rueil Malmaison -2200');
    expect(c.city).toBe('RUEIL MALMAISON');
    expect(c.department).toBe('92');
  });
  it('T912 : dates complètes', () => {
    expect(c.start_date).toBe('2026-12-20');
    expect(c.end_date).toBe('2026-12-23');
  });
  it('T913 : rondes, cadence, organisateur, arbitre, adresse, tarifs', () => {
    expect(c).toMatchObject({
      rounds: 7, time_control: '1h30 + [30\'\']', organizer: 'Gilles PETER - Jean-Louis GAUCHER', referee: 'BOGDANOVSKY Sonia',
      address: '94 rue d\'Estienne d\'Orves 92500 Rueil Malmaison', fee_senior: '30 €', fee_junior: '20 €',
    });
  });
  it('T914 : annonce en texte brut, sans balise ni script', () => {
    expect(c.announcement).toBe('!! COMPLET !! Le Cercle d\'Echecs propose son premier open. Salle & buvette.');
  });
  it('T915 : annonce limitée à 1500 caractères', () => {
    const long = fiche.replace(/Salle &amp; buvette\./, 'x'.repeat(5000));
    expect(parseTournamentCard(long)!.announcement!.length).toBeLessThanOrEqual(1500);
  });
  it('T916 : fiche minimale (champs vides → null)', () => {
    expect(parseTournamentCard(ficheMin)).toMatchObject({
      name: 'Tournoi interne', city: 'VILLEJUIF', department: '94', start_date: '2027-01-02', end_date: '2027-01-02',
      rounds: null, time_control: null, organizer: null, address: null, announcement: null, fee_senior: null,
    });
  });
  it('T917 : page vide, ou sans nom/dates → null', () => {
    expect(parseTournamentCard('<html></html>')).toBeNull();
    expect(parseTournamentCard(fiche.replace(/LabelDates">[^<]*/, 'LabelDates">bientôt'))).toBeNull();
  });
  it('T918 : fin avant début → null', () => {
    expect(parseTournamentCard(fiche.replace('mercredi 23 décembre 2026', 'lundi 14 décembre 2026'))).toBeNull();
  });
});
