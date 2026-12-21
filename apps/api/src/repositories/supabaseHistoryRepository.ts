import type { SupabaseClient } from '@supabase/supabase-js';
import type { HistoryItem, HistoryRepository, HistorySection } from '../types';

/** Appelle my_history (security invoker, filtrée sur auth.uid()) avec le jeton de l'appelant. */
export class SupabaseHistoryRepository implements HistoryRepository {
  constructor(private db: SupabaseClient) {}
  async list(_userId: string, section: HistorySection, o: { today: string; limit: number; offset: number; sport: string }) {
    const { data, error } = await this.db.rpc('my_history', { p_section: section, p_today: o.today, p_sport: o.sport, p_limit: o.limit, p_offset: o.offset });
    if (error) throw error;
    const rows = (data ?? []) as { total_count: number | string; item: HistoryItem }[];
    return { items: rows.map((r) => r.item), total: rows.length ? Number(rows[0]!.total_count) : 0 };
  }
}
