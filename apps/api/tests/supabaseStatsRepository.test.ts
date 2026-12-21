import { describe, expect, it } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { SupabaseEventRepository } from '../src/repositories/supabaseEventRepository';
import { SupabaseProfileRepository } from '../src/repositories/supabaseProfileRepository';

const db = (data: unknown, error: unknown = null) => {
  const calls: { name: string; args: unknown }[] = [];
  return { calls, client: { rpc: async (name: string, args: unknown) => { calls.push({ name, args }); return { data, error }; } } as unknown as SupabaseClient };
};

describe('dépôts Supabase des statistiques', () => {
  it('T313 : tournois — appelle published_event_totals, nombres convertis', async () => {
    const d = db([{ upcoming: '629', past: 6 }]);
    expect(await new SupabaseEventRepository(d.client).eventTotals('2027-03-10')).toEqual({ upcoming: 629, past: 6 });
    expect(d.calls[0]).toEqual({ name: 'published_event_totals', args: { p_today: '2027-03-10', p_sport: 'chess' } });
  });
  it('T314 : membres — appelle public_user_stats', async () => {
    const d = db([{ total: 12, recent: '3' }]);
    expect(await new SupabaseProfileRepository(d.client).userTotals('2027-02-08T12:00:00.000Z')).toEqual({ total: 12, recent: 3 });
    expect(d.calls[0]).toEqual({ name: 'public_user_stats', args: { p_since: '2027-02-08T12:00:00.000Z' } });
  });
  it('T315 : réponse vide → zéros ; erreur → propagée', async () => {
    expect(await new SupabaseEventRepository(db([]).client).eventTotals('2027-03-10')).toEqual({ upcoming: 0, past: 0 });
    expect(await new SupabaseProfileRepository(db(null).client).userTotals('x')).toEqual({ total: 0, recent: 0 });
    await expect(new SupabaseEventRepository(db(null, { message: 'boom' }).client).eventTotals('x')).rejects.toBeDefined();
  });
});

import { SupabaseListingRepository } from '../src/repositories/supabaseListingRepository';
describe('SupabaseListingRepository.listingTotals', () => {
  it('[T314] lit public_listing_totals avec la date du jour ; réponse vide → 0 ; erreur propagée', async () => {
    const ok = db([{ carpools_ongoing: '4', carpools_past: 7, housing_ongoing: '2', housing_past: 5 }]);
    expect(await new SupabaseListingRepository(ok.client).listingTotals('2027-03-10')).toEqual({ carpoolsOngoing: 4, carpoolsPast: 7, housingOngoing: 2, housingPast: 5 });
    expect(ok.calls[0]).toEqual({ name: 'public_listing_totals', args: { p_today: '2027-03-10', p_sport: 'chess' } });
    expect(await new SupabaseListingRepository(db(null).client).listingTotals('2027-03-10')).toEqual({ carpoolsOngoing: 0, carpoolsPast: 0, housingOngoing: 0, housingPast: 0 });
    await expect(new SupabaseListingRepository(db(null, { message: 'boom' }).client).listingTotals('2027-03-10')).rejects.toBeDefined();
  });
});
