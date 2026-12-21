import type { SupabaseClient } from '@supabase/supabase-js';
import type { EventRecord, EventRepository, NewEvent, SearchParams, EventStatsRepository, Sport } from '../types';

/** Le client doit être créé avec le JWT de l'utilisateur : la RLS s'applique. */
export class SupabaseEventRepository implements EventRepository, EventStatsRepository {
  constructor(private db: SupabaseClient) {}

  async search(p: SearchParams) {
    let q = this.db
      .from('events')
      .select('*', { count: 'exact' })
      .eq('status', 'published')
      .eq('sport', p.sport);
    if (p.country) q = q.eq('country', p.country);
    if (p.region) q = q.eq('region', p.region);
    if (p.department) q = q.eq('department', p.department);
    if (p.cadence) q = q.eq('cadence', p.cadence);
    if (p.from) q = q.gte('end_date', p.from);
    if (p.to) q = q.lte('start_date', p.to);
    if (p.q) {
      const t = p.q.replace(/[%,()*\\]/g, ' ').trim(); // neutralise la syntaxe du filtre PostgREST
      if (t) q = q.or(`name.ilike.%${t}%,city.ilike.%${t}%`);
    }
    const start = (p.page - 1) * p.pageSize;
    const { data, count, error } = await q
      .order('start_date', { ascending: true })
      .range(start, start + p.pageSize - 1);
    if (error) throw error;
    return { items: (data ?? []) as EventRecord[], total: count ?? 0 };
  }

  async findById(id: string) {
    const { data, error } = await this.db.from('events').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    return (data as EventRecord | null) ?? null;
  }

  async create(input: NewEvent) {
    const { data, error } = await this.db.from('events').insert(input).select().single();
    if (error) throw error;
    return data as EventRecord;
  }

  async eventTotals(today: string, sport: Sport = 'chess') {
    const { data, error } = await this.db.rpc('published_event_totals', { p_today: today, p_sport: sport });
    if (error) throw error;
    const row = (Array.isArray(data) ? data[0] : data) as { upcoming?: number | string; past?: number | string } | null;
    return { upcoming: Number(row?.upcoming ?? 0), past: Number(row?.past ?? 0) };
  }
}
