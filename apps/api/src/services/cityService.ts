import { AppError } from '../errors';

export interface City {
  code: string;
  name: string;
  department_code: string | null;
  department_name: string | null;
  postcodes: string[];
  label: string;
}
export interface Coordinates { lon: number; lat: number }
export interface CityService {
  search(q: string): Promise<City[]>;
  /** Coordonnées du centre d'une commune à partir d'un libellé « Nom (département) » ; null si introuvable ou service en panne. */
  locate?(label: string): Promise<Coordinates | null>;
}

/** Communes de France via l'API Découpage administratif (geo.api.gouv.fr, service public gratuit). */
export function createCityService(fetchFn: typeof fetch = fetch): CityService {
  return {
    async locate(label: string) {
      const m = /^(.*?)(?:\s*\((\d{2,3}|2[AB])\))?$/i.exec(label.trim());
      const name = m?.[1]?.trim();
      if (!name || name.length < 2) return null;
      const url = new URL('https://geo.api.gouv.fr/communes');
      url.searchParams.set('nom', name);
      if (m?.[2]) url.searchParams.set('codeDepartement', m[2].toUpperCase());
      url.searchParams.set('fields', 'nom,code,centre');
      url.searchParams.set('boost', 'population');
      url.searchParams.set('limit', '5');
      try {
        const res = await fetchFn(url.toString(), { redirect: 'manual', headers: { accept: 'application/json', 'user-agent': 'Tournoyons/1.0 (+https://github.com/opleynet/Tournoyons)' }, signal: AbortSignal.timeout(4000) });
        if (res.status !== 200) { console.error('locate: geo.api.gouv.fr a répondu', res.status); return null; }
        const body = (await res.json()) as Record<string, any>[];
        if (!Array.isArray(body)) return null;
        const exact = body.find((c) => typeof c?.nom === 'string' && c.nom.toLowerCase() === name.toLowerCase()) ?? body[0];
        const xy = exact?.centre?.coordinates;
        return Array.isArray(xy) && typeof xy[0] === 'number' && typeof xy[1] === 'number' ? { lon: xy[0], lat: xy[1] } : null;
      } catch (e) {
        console.error('locate: échec', e instanceof Error ? e.message : e);
        return null;
      }
    },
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
