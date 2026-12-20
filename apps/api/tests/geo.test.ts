import { describe, expect, it } from 'vitest';
import { FRANCE_REGIONS, isRegionCode, normalizeDepartment, regionOfDepartment } from '../src/data/franceGeo';
import { call, makeApp } from './helpers';

describe('géographie de la France', () => {
  it('T1000 : 13 régions métropolitaines + outre-mer ; 101 départements, sans doublon', () => {
    expect(FRANCE_REGIONS.filter((r) => !['01', '02', '03', '04', '06', '98'].includes(r.code))).toHaveLength(13);
    const codes = FRANCE_REGIONS.flatMap((r) => r.departments.map((x) => x.code));
    expect(new Set(codes).size).toBe(codes.length);
    expect(codes.filter((c) => /^(\d{2}|2A|2B)$/.test(c) && c !== '20')).toHaveLength(96);
    expect(codes.length).toBe(96 + 5 + 4);
  });
  it('T1001 : département → région', () => {
    expect(regionOfDepartment('69')).toBe('84');
    expect(regionOfDepartment('13')).toBe('93');
    expect(regionOfDepartment('2A')).toBe('94');
    expect(regionOfDepartment('75')).toBe('11');
    expect(regionOfDepartment('971')).toBe('01');
    expect(regionOfDepartment('99')).toBeNull();
    expect(regionOfDepartment(null)).toBeNull();
  });
  it('T1002 : normalisation des départements', () => {
    expect(normalizeDepartment('1')).toBe('01');
    expect(normalizeDepartment(' 69 ')).toBe('69');
    expect(normalizeDepartment('2a')).toBe('2A');
    expect(normalizeDepartment('971')).toBe('971');
    for (const bad of ['', 'abc', '00', '96', '20', '1234', null, undefined, '69; drop']) expect(normalizeDepartment(bad as never)).toBeNull();
  });
  it('T1003 : codes de région', () => {
    expect(isRegionCode('84')).toBe(true);
    expect(isRegionCode('99')).toBe(false);
  });
  it('T1004 : GET /geo/france public, mis en cache un jour', async () => {
    const { app } = makeApp();
    const res = await call(app, 'GET', '/geo/france');
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('public, max-age=86400');
    const body = await res.json();
    expect(body.regions.find((r: { code: string }) => r.code === '84').departments.some((x: { code: string }) => x.code === '69')).toBe(true);
  });
});
