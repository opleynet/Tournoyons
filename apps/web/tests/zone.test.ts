import { describe, it, expect } from 'vitest';
import { defaultZone, departmentFromCity } from '../src/lib/services/zone';
import type { FranceGeo, Profile } from '../src/lib/types';

const geo: FranceGeo = { regions: [
  { code: '84', name: 'Auvergne-Rhône-Alpes', departments: [{ code: '69', name: 'Rhône' }, { code: '38', name: 'Isère' }] },
  { code: '93', name: 'Provence-Alpes-Côte d’Azur', departments: [{ code: '13', name: 'Bouches-du-Rhône' }] },
  { code: '94', name: 'Corse', departments: [{ code: '2A', name: 'Corse-du-Sud' }] },
] };
const profile = (o: Partial<Profile> = {}): Profile => ({
  id: 'u', username: 'x', display_name: null, city: null, avatar_url: null, theme: null, first_name: null, last_name: null,
  fide_id: null, ffe_licence: null, chessbar_username: null, phone: null, contact_email: null, show_federation: true, show_chessbar: true, federation_data: null, role: 'user', status: 'active', created_at: '', ...o,
});
const withClub = (club_department: string | null) => ({
  fetched_at: '', key: '', fide: null, warnings: [],
  ffe: { source: 'FFE' as const, source_url: '', licence: 'K1', name: null, affiliation: null, category: null, club: 'CE X', club_department, club_city: null, ratings: { standard: null, rapid: null, blitz: null }, rating_status: { standard: null, rapid: null, blitz: null } },
});

describe('departmentFromCity', () => {
  it('T1120 : lit le département entre parenthèses', () => {
    expect(departmentFromCity('Lyon (69)')).toBe('69');
    expect(departmentFromCity('Ajaccio (2A)')).toBe('2A');
    expect(departmentFromCity('Saint-Denis (974)')).toBe('974');
    expect(departmentFromCity('Paris (75) ')).toBe('75');
  });
  it('T1121 : ville libre ou illisible → null', () => {
    for (const c of ['Lyon', '', null, undefined, 'Lyon (xx)', '(69) Lyon', 'Lyon (6)']) expect(departmentFromCity(c as never)).toBeNull();
  });
});

describe('defaultZone', () => {
  it('T1122 : ville du profil → France, région et département', () => {
    expect(defaultZone(profile({ city: 'Lyon (69)' }), geo)).toEqual({ country: 'FR', region: '84', department: '69' });
  });
  it('T1123 : la ville du profil l’emporte sur le club', () => {
    expect(defaultZone(profile({ city: 'Marseille (13)', federation_data: withClub('69') }), geo)).toEqual({ country: 'FR', region: '93', department: '13' });
  });
  it('T1124 : pas de ville → département du club FFE', () => {
    expect(defaultZone(profile({ federation_data: withClub('38') }), geo)).toEqual({ country: 'FR', region: '84', department: '38' });
  });
  it('T1125 : ville libre sans département → on regarde le club', () => {
    expect(defaultZone(profile({ city: 'Lyon', federation_data: withClub('2A') }), geo)).toEqual({ country: 'FR', region: '94', department: '2A' });
  });
  it('T1126 : ni ville ni club localisé → aucune zone', () => {
    expect(defaultZone(profile(), geo)).toBeNull();
    expect(defaultZone(profile({ federation_data: withClub(null) }), geo)).toBeNull();
    expect(defaultZone(null, geo)).toBeNull();
  });
  it('T1127 : département inconnu de la liste → ignoré (on passe au club)', () => {
    expect(defaultZone(profile({ city: 'Nulle part (99)', federation_data: withClub('13') }), geo)).toEqual({ country: 'FR', region: '93', department: '13' });
    expect(defaultZone(profile({ city: 'Nulle part (99)' }), geo)).toBeNull();
  });
  it('T1128 : liste géographique indisponible → aucune zone', () => {
    expect(defaultZone(profile({ city: 'Lyon (69)' }), null)).toBeNull();
  });
});
