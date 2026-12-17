import { describe, expect, it } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { SupabaseProfileRepository } from '../src/repositories/supabaseProfileRepository';

const repoWith = (error: { code: string; message: string } | null) => {
  const calls: string[] = [];
  const db = { rpc: async (name: string) => { calls.push(name); return { data: null, error }; } } as unknown as SupabaseClient;
  return { repo: new SupabaseProfileRepository(db), calls };
};

describe('SupabaseProfileRepository.deleteOwn [T418]', () => {
  it('appelle la fonction SQL sans argument (elle agit sur auth.uid())', async () => {
    const { repo, calls } = repoWith(null);
    expect(await repo.deleteOwn('ignoré')).toBe('deleted');
    expect(calls).toEqual(['delete_own_account']);
  });
  it('TN001 → last_admin', async () => {
    expect(await repoWith({ code: 'TN001', message: 'LAST_ADMIN' }).repo.deleteOwn('x')).toBe('last_admin');
  });
  it('P0002 → not_found', async () => {
    expect(await repoWith({ code: 'P0002', message: 'profile not found' }).repo.deleteOwn('x')).toBe('not_found');
  });
  it('P0004 (assert_failure) n’est PAS pris pour « dernier admin »', async () => {
    await expect(repoWith({ code: 'P0004', message: 'x' }).repo.deleteOwn('x')).rejects.toBeDefined();
  });
  it('autre erreur → propagée', async () => {
    await expect(repoWith({ code: '42501', message: 'denied' }).repo.deleteOwn('x')).rejects.toMatchObject({ code: '42501' });
  });
});
