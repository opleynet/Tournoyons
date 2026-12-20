import type { Coordinates } from './cityService';

export interface RoutingService {
  /** Distance routière (km entiers) de chaque tronçon entre des villes consécutives ; null si impossible à calculer. */
  legsKm(labels: string[]): Promise<number[] | null>;
}

const MAX_POINTS = 8;

/** Routage par OSRM (serveur de démonstration gratuit, usage léger) ; les villes sont localisées par `locate`. */
export function createRoutingService(deps: { locate: (label: string) => Promise<Coordinates | null>; fetchFn?: typeof fetch }): RoutingService {
  const fetchFn = deps.fetchFn ?? fetch;
  return {
    async legsKm(labels) {
      if (labels.length < 2 || labels.length > MAX_POINTS) return null;
      const cache = new Map<string, Promise<Coordinates | null>>();
      const where = (l: string) => (cache.get(l) ?? cache.set(l, deps.locate(l)).get(l)!);
      const coords = await Promise.all(labels.map(where));
      if (coords.some((c) => !c)) { console.error('routage: ville introuvable', labels.filter((_, i) => !coords[i])); return null; }
      const path = coords.map((c) => `${c!.lon},${c!.lat}`).join(';');
      try {
        const res = await fetchFn(`https://router.project-osrm.org/route/v1/driving/${path}?overview=false`, {
          redirect: 'manual',
          headers: { accept: 'application/json', 'user-agent': 'Tournoyons/1.0 (+https://github.com/opleynet/Tournoyons)' },
          signal: AbortSignal.timeout(5000),
        });
        if (res.status !== 200) { console.error('routage: OSRM a répondu', res.status); return null; }
        const body = (await res.json()) as { routes?: { legs?: { distance?: unknown }[] }[] };
        const legs = body.routes?.[0]?.legs;
        if (!Array.isArray(legs) || legs.length !== labels.length - 1) return null;
        const km = legs.map((l) => (typeof l.distance === 'number' && l.distance >= 0 ? Math.round(l.distance / 1000) : NaN));
        return km.some(Number.isNaN) ? null : km;
      } catch (e) {
        console.error('routage: échec', e instanceof Error ? e.message : e);
        return null;
      }
    },
  };
}
