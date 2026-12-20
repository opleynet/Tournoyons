/** Régions et départements français (codes INSEE). Données statiques : elles changent très rarement. */
export interface Department { code: string; name: string }
export interface Region { code: string; name: string; departments: Department[] }

const d = (code: string, name: string): Department => ({ code, name });

export const FRANCE_REGIONS: Region[] = [
  { code: '84', name: 'Auvergne-Rhône-Alpes', departments: [d('01', 'Ain'), d('03', 'Allier'), d('07', 'Ardèche'), d('15', 'Cantal'), d('26', 'Drôme'), d('38', 'Isère'), d('42', 'Loire'), d('43', 'Haute-Loire'), d('63', 'Puy-de-Dôme'), d('69', 'Rhône'), d('73', 'Savoie'), d('74', 'Haute-Savoie')] },
  { code: '27', name: 'Bourgogne-Franche-Comté', departments: [d('21', 'Côte-d’Or'), d('25', 'Doubs'), d('39', 'Jura'), d('58', 'Nièvre'), d('70', 'Haute-Saône'), d('71', 'Saône-et-Loire'), d('89', 'Yonne'), d('90', 'Territoire de Belfort')] },
  { code: '53', name: 'Bretagne', departments: [d('22', 'Côtes-d’Armor'), d('29', 'Finistère'), d('35', 'Ille-et-Vilaine'), d('56', 'Morbihan')] },
  { code: '24', name: 'Centre-Val de Loire', departments: [d('18', 'Cher'), d('28', 'Eure-et-Loir'), d('36', 'Indre'), d('37', 'Indre-et-Loire'), d('41', 'Loir-et-Cher'), d('45', 'Loiret')] },
  { code: '94', name: 'Corse', departments: [d('2A', 'Corse-du-Sud'), d('2B', 'Haute-Corse')] },
  { code: '44', name: 'Grand Est', departments: [d('08', 'Ardennes'), d('10', 'Aube'), d('51', 'Marne'), d('52', 'Haute-Marne'), d('54', 'Meurthe-et-Moselle'), d('55', 'Meuse'), d('57', 'Moselle'), d('67', 'Bas-Rhin'), d('68', 'Haut-Rhin'), d('88', 'Vosges')] },
  { code: '32', name: 'Hauts-de-France', departments: [d('02', 'Aisne'), d('59', 'Nord'), d('60', 'Oise'), d('62', 'Pas-de-Calais'), d('80', 'Somme')] },
  { code: '11', name: 'Île-de-France', departments: [d('75', 'Paris'), d('77', 'Seine-et-Marne'), d('78', 'Yvelines'), d('91', 'Essonne'), d('92', 'Hauts-de-Seine'), d('93', 'Seine-Saint-Denis'), d('94', 'Val-de-Marne'), d('95', 'Val-d’Oise')] },
  { code: '28', name: 'Normandie', departments: [d('14', 'Calvados'), d('27', 'Eure'), d('50', 'Manche'), d('61', 'Orne'), d('76', 'Seine-Maritime')] },
  { code: '75', name: 'Nouvelle-Aquitaine', departments: [d('16', 'Charente'), d('17', 'Charente-Maritime'), d('19', 'Corrèze'), d('23', 'Creuse'), d('24', 'Dordogne'), d('33', 'Gironde'), d('40', 'Landes'), d('47', 'Lot-et-Garonne'), d('64', 'Pyrénées-Atlantiques'), d('79', 'Deux-Sèvres'), d('86', 'Vienne'), d('87', 'Haute-Vienne')] },
  { code: '76', name: 'Occitanie', departments: [d('09', 'Ariège'), d('11', 'Aude'), d('12', 'Aveyron'), d('30', 'Gard'), d('31', 'Haute-Garonne'), d('32', 'Gers'), d('34', 'Hérault'), d('46', 'Lot'), d('48', 'Lozère'), d('65', 'Hautes-Pyrénées'), d('66', 'Pyrénées-Orientales'), d('81', 'Tarn'), d('82', 'Tarn-et-Garonne')] },
  { code: '52', name: 'Pays de la Loire', departments: [d('44', 'Loire-Atlantique'), d('49', 'Maine-et-Loire'), d('53', 'Mayenne'), d('72', 'Sarthe'), d('85', 'Vendée')] },
  { code: '93', name: 'Provence-Alpes-Côte d’Azur', departments: [d('04', 'Alpes-de-Haute-Provence'), d('05', 'Hautes-Alpes'), d('06', 'Alpes-Maritimes'), d('13', 'Bouches-du-Rhône'), d('83', 'Var'), d('84', 'Vaucluse')] },
  { code: '01', name: 'Guadeloupe', departments: [d('971', 'Guadeloupe')] },
  { code: '02', name: 'Martinique', departments: [d('972', 'Martinique')] },
  { code: '03', name: 'Guyane', departments: [d('973', 'Guyane')] },
  { code: '04', name: 'La Réunion', departments: [d('974', 'La Réunion')] },
  { code: '06', name: 'Mayotte', departments: [d('976', 'Mayotte')] },
  { code: '98', name: 'Autres outre-mer', departments: [d('975', 'Saint-Pierre-et-Miquelon'), d('986', 'Wallis-et-Futuna'), d('987', 'Polynésie française'), d('988', 'Nouvelle-Calédonie')] },
];

const REGION_OF = new Map<string, string>();
for (const r of FRANCE_REGIONS) for (const dep of r.departments) REGION_OF.set(dep.code, r.code);

/** « 1 » → « 01 », « 2a » → « 2A » ; null si ce n'est pas un département connu. */
export function normalizeDepartment(raw: string | null | undefined): string | null {
  const s = (raw ?? '').trim().toUpperCase();
  if (!/^(\d{1,3}|2A|2B)$/.test(s)) return null;
  const code = /^\d{1,2}$/.test(s) ? s.padStart(2, '0') : s;
  return REGION_OF.has(code) ? code : null;
}

export const regionOfDepartment = (code: string | null | undefined): string | null => (code ? REGION_OF.get(code) ?? null : null);
export const isRegionCode = (code: string): boolean => FRANCE_REGIONS.some((r) => r.code === code);
