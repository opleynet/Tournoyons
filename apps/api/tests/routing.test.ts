import { describe, expect, it, vi } from 'vitest';
import { createCityService } from '../src/services/cityService';
import { createRoutingService } from '../src/services/routingService';

const COORDS: Record<string, [number, number]> = { Paris: [2.35, 48.85], Dijon: [5.04, 47.32], Lyon: [4.83, 45.76] };
const communes = vi.fn(async (url: string) => {
  const u = new URL(url);
  const nom = u.searchParams.get('nom')!;
  const c = COORDS[nom];
  return new Response(JSON.stringify(c ? [{ nom, code: '1', centre: { type: 'Point', coordinates: c } }] : []), { status: 200 });
});

describe('cityService.locate', () => {
  it('[T1610] « Nom (dép) » → coordonnées de la commune ; département transmis', async () => {
    const svc = createCityService(communes as never);
    expect(await svc.locate!('Dijon (21)')).toEqual({ lon: 5.04, lat: 47.32 });
    const u = new URL(communes.mock.calls.at(-1)![0]);
    expect(u.searchParams.get('codeDepartement')).toBe('21');
    expect(u.searchParams.get('fields')).toContain('centre');
  });
  it('[T1611] ville inconnue, service en panne ou libellé vide → null', async () => {
    expect(await createCityService(communes as never).locate!('Nullepart (99)')).toBeNull();
    expect(await createCityService((async () => { throw new Error('x'); }) as never).locate!('Dijon (21)')).toBeNull();
    expect(await createCityService(communes as never).locate!('  ')).toBeNull();
  });
});

describe('routingService', () => {
  const locate = async (label: string) => {
    const name = label.replace(/ \(.*\)$/, '');
    const c = COORDS[name];
    return c ? { lon: c[0], lat: c[1] } : null;
  };
  const osrm = (legsMeters: number[], status = 200) => vi.fn(async () => new Response(JSON.stringify({ code: 'Ok', routes: [{ legs: legsMeters.map((distance) => ({ distance })) }] }), { status }));

  it('[T1612] distances des tronçons en km entiers, une seule requête OSRM', async () => {
    const f = osrm([310_400, 191_600]);
    const km = await createRoutingService({ locate, fetchFn: f as never }).legsKm(['Paris (75)', 'Dijon (21)', 'Lyon (69)']);
    expect(km).toEqual([310, 192]);
    expect(f).toHaveBeenCalledTimes(1);
    const u = new URL((f.mock.calls as unknown as string[][])[0]![0]!);
    expect(u.hostname).toBe('router.project-osrm.org');
    expect(u.pathname).toBe('/route/v1/driving/2.35,48.85;5.04,47.32;4.83,45.76');
    expect(u.searchParams.get('overview')).toBe('false');
  });
  it('[T1613] une ville introuvable → null, sans appel OSRM', async () => {
    const f = osrm([1]);
    expect(await createRoutingService({ locate, fetchFn: f as never }).legsKm(['Paris (75)', 'Nullepart (99)'])).toBeNull();
    expect(f).not.toHaveBeenCalled();
  });
  it('[T1614] OSRM en panne, réponse invalide ou nombre de tronçons inattendu → null', async () => {
    const svc = (f: unknown) => createRoutingService({ locate, fetchFn: f as never });
    expect(await svc(osrm([1], 500)).legsKm(['Paris (75)', 'Lyon (69)'])).toBeNull();
    expect(await svc(async () => { throw new Error('x'); }).legsKm(['Paris (75)', 'Lyon (69)'])).toBeNull();
    expect(await svc(async () => new Response('pas du json')).legsKm(['Paris (75)', 'Lyon (69)'])).toBeNull();
    expect(await svc(osrm([1000, 2000])).legsKm(['Paris (75)', 'Lyon (69)'])).toBeNull();
  });
  it('[T1615] moins de deux points ou plus de 8 : null', async () => {
    const f = osrm([1]);
    const svc = createRoutingService({ locate, fetchFn: f as never });
    expect(await svc.legsKm(['Paris (75)'])).toBeNull();
    expect(await svc.legsKm(Array(9).fill('Paris (75)'))).toBeNull();
    expect(f).not.toHaveBeenCalled();
  });
  it('[T1616] deux points identiques : tronçon de 0 km', async () => {
    const f = osrm([0]);
    expect(await createRoutingService({ locate, fetchFn: f as never }).legsKm(['Lyon (69)', 'Lyon (69)'])).toEqual([0]);
  });
});
