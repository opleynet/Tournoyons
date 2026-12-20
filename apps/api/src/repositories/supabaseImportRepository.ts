import type { SupabaseClient } from '@supabase/supabase-js';
import { AppError } from '../errors';
import type { ImportEventRow, ImportRepository, PendingRef } from '../services/importService';

/**
 * Écrit via les fonctions SQL `import_events` / `import_pending_refs` (SECURITY DEFINER).
 * Autorisation : admin connecté (jeton de l'appelant) ou secret d'import (déclencheur planifié) ; jamais de clé service.
 */
export class SupabaseImportRepository implements ImportRepository {
  constructor(private db: SupabaseClient, private token: string | null = null) {}

  private fail(error: { code?: string; message: string }): never {
    if (error.code === '42501') throw new AppError(403, 'FORBIDDEN', 'Import non autorisé');
    console.error('import', error.code, error.message);
    throw new AppError(502, 'IMPORT_FAILED', 'L’enregistrement des tournois a échoué');
  }

  async importEvents(rows: ImportEventRow[]) {
    const { data, error } = await this.db.rpc('import_events', { p_events: rows, p_token: this.token });
    if (error) this.fail(error);
    const d = data as { inserted?: number; updated?: number } | null;
    return { inserted: d?.inserted ?? 0, updated: d?.updated ?? 0 };
  }

  async pendingRefs(limit: number): Promise<PendingRef[]> {
    const { data, error } = await this.db.rpc('import_pending_refs', { p_limit: limit, p_token: this.token });
    if (error) this.fail(error);
    return (data ?? []) as PendingRef[];
  }
}
