import type { FranceGeo, Profile } from '../types';

export interface Zone { country: 'FR'; region: string; department: string }

/** « Lyon (69) » → « 69 ». Une ville saisie librement, sans département, ne donne rien. */
export function departmentFromCity(city: string | null | undefined): string | null {
  const m = /\((\d{2,3}|2[AB])\)\s*$/i.exec(city ?? '');
  return m ? m[1]!.toUpperCase() : null;
}

function zoneOf(department: string | null | undefined, geo: FranceGeo): Zone | null {
  if (!department) return null;
  const region = geo.regions.find((r) => r.departments.some((d) => d.code === department));
  return region ? { country: 'FR', region: region.code, department } : null;
}

/** Zone de recherche par défaut : ville du profil, sinon département du club FFE. */
export function defaultZone(profile: Profile | null, geo: FranceGeo | null): Zone | null {
  if (!profile || !geo) return null;
  return zoneOf(departmentFromCity(profile.city), geo) ?? zoneOf(profile.federation_data?.ffe?.club_department, geo);
}
