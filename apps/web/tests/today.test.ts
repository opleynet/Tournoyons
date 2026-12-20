import { describe, it, expect } from 'vitest';
import { todayParis } from '../src/lib/services/today';

describe('todayParis', () => {
  it('T1140 : date française, pas UTC (23h30 UTC le 31/12 = 1er janvier à Paris)', () => {
    expect(todayParis(new Date('2026-12-31T23:30:00Z'))).toBe('2027-01-01');
    expect(todayParis(new Date('2026-07-01T10:00:00Z'))).toBe('2026-07-01');
  });
});
