import { describe, it, expect } from 'vitest';
import { formatDate, formatRange, safeHttpsUrl, cadenceLabel } from '../src/lib/services/format';

describe('format (T224, T225)', () => {
  it('T225 : date au format français', () => {
    expect(formatDate('2027-03-17')).toBe('17 mars 2027');
  });
  it('plage sur un seul jour et sur plusieurs jours', () => {
    expect(formatRange('2027-03-17', '2027-03-17')).toBe('17 mars 2027');
    expect(formatRange('2027-03-17', '2027-03-21')).toBe('17 mars 2027 au 21 mars 2027');
  });
  it('T224 : seuls les liens https sont acceptés', () => {
    expect(safeHttpsUrl('https://exemple.fr/a')).toBe('https://exemple.fr/a');
    expect(safeHttpsUrl('javascript:alert(1)')).toBeNull();
    expect(safeHttpsUrl('http://exemple.fr')).toBeNull();
    expect(safeHttpsUrl(null)).toBeNull();
    expect(safeHttpsUrl('pas une url')).toBeNull();
  });
  it('libellés de cadence', () => {
    expect(cadenceLabel('rapid')).toBe('Rapide');
    expect(cadenceLabel('classic')).toBe('Classique');
    expect(cadenceLabel('blitz')).toBe('Blitz');
    expect(cadenceLabel(null)).toBe('');
  });
});
