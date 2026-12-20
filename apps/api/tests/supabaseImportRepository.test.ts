import { describe, expect, it } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { SupabaseImportRepository } from '../src/repositories/supabaseImportRepository';
import type { ImportEventRow } from '../src/services/importService';

const make = (result: { data?: unknown; error?: { code?: string; message: string } | null }, token: string | null = null) => {
  const calls: { name: string; args: Record<string, unknown> }[] = [];
  const db = { rpc: async (name: string, args: Record<string, unknown>) => { calls.push({ name, args }); return { data: result.data ?? null, error: result.error ?? null }; } } as unknown as SupabaseClient;
  return { repo: new SupabaseImportRepository(db, token), calls };
};
const row = { source_ref: '1' } as ImportEventRow;

describe('SupabaseImportRepository', () => {
  it('T949 : appelle import_events avec les lignes et le secret (ou null pour un admin connecté)', async () => {
    const a = make({ data: { inserted: 2, updated: 1 } }, 'sec');
    expect(await a.repo.importEvents([row])).toEqual({ inserted: 2, updated: 1 });
    expect(a.calls[0]).toEqual({ name: 'import_events', args: { p_events: [row], p_token: 'sec' } });
    expect(make({ data: {} }).calls).toEqual([]);
    const b = make({ data: {} });
    await b.repo.importEvents([row]);
    expect(b.calls[0]!.args.p_token).toBeNull();
  });
  it('T950b : pendingRefs appelle import_pending_refs', async () => {
    const { repo, calls } = make({ data: [{ source_ref: '1' }] });
    expect(await repo.pendingRefs(7)).toEqual([{ source_ref: '1' }]);
    expect(calls[0]).toEqual({ name: 'import_pending_refs', args: { p_limit: 7, p_token: null } });
  });
  it('T951b : refus de la base (42501) → 403 ; autre erreur → 502 sans détail', async () => {
    await expect(make({ error: { code: '42501', message: 'forbidden' } }).repo.importEvents([row])).rejects.toMatchObject({ status: 403 });
    const e = await make({ error: { code: 'XX000', message: 'secret interne' } }).repo.pendingRefs(1).catch((x) => x);
    expect(e).toMatchObject({ status: 502, code: 'IMPORT_FAILED' });
    expect(e.message).not.toContain('secret');
  });
});
