import { AppError } from '../errors';

export interface City {
  code: string;
  name: string;
  department_code: string | null;
  department_name: string | null;
  postcodes: string[];
  label: string;
}
export interface CityService {
  search(q: string): Promise<City[]>;
}

/** Communes de France via l'API Découpage administratif (geo.api.gouv.fr, service public gratuit). */
export function createCityService(fetchFn: typeof fetch = fetch): CityService {
  return {
    async search(raw: string) {
      const q = raw.trim();
      if (q.length < 2) return [];
      const url = new URL('https://geo.api.gouv.fr/communes');
      // Cinq chiffres : on cherche par code postal ; sinon par nom.
      if (/^\d{5}$/.test(q)) url.searchParams.set('codePostal', q);
      else url.searchParams.set('nom', q);
      url.searchParams.set('fields', 'nom,code,codesPostaux,departement');
      url.searchParams.set('boost', 'population');
      url.searchParams.set('limit', '8');
      let res: Response;
      try {
        res = await fetchFn(url.toString(), { redirect: 'manual', headers: { accept: 'application/json' }, signal: AbortSignal.timeout(4000) });
      } catch {
        throw new AppError(502, 'CITIES_UNAVAILABLE', 'La recherche de communes est indisponible');
      }
      if (res.status !== 200) throw new AppError(502, 'CITIES_UNAVAILABLE', 'La recherche de communes est indisponible');
      let body: unknown;
      try {
        body = await res.json();
      } catch {
        throw new AppError(502, 'CITIES_UNAVAILABLE', 'La recherche de communes est indisponible');
      }
      if (!Array.isArray(body)) throw new AppError(502, 'CITIES_UNAVAILABLE', 'La recherche de communes est indisponible');
      const out: City[] = [];
      for (const c of body as Record<string, any>[]) {
        if (typeof c?.nom !== 'string' || typeof c?.code !== 'string') continue;
        const dept = typeof c.departement?.code === 'string' ? c.departement : null;
        out.push({
          code: c.code,
          name: c.nom,
          department_code: dept?.code ?? null,
          department_name: typeof dept?.nom === 'string' ? dept.nom : null,
          postcodes: Array.isArray(c.codesPostaux) ? c.codesPostaux.filter((p: unknown) => typeof p === 'string') : [],
          label: dept ? `${c.nom} (${dept.code})` : c.nom,
        });
      }
      return out;
    },
  };
}
