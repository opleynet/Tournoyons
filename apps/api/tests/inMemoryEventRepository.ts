import type { EventRecord, EventRepository, NewEvent, SearchParams, EventStatsRepository } from '../src/types';

/** Double de test : même contrat que SupabaseEventRepository. */
export class InMemoryEventRepository implements EventRepository, EventStatsRepository {
  constructor(public rows: EventRecord[] = []) {}

  async search(p: SearchParams) {
    const q = p.q?.toLowerCase();
    const filtered = this.rows
      .filter((e) => e.status === 'published' && e.sport === p.sport)
      .filter((e) => !p.country || e.country === p.country)
      .filter((e) => !p.region || e.region === p.region)
      .filter((e) => !p.department || e.department === p.department)
      .filter((e) => !p.cadence || e.cadence === p.cadence)
      .filter((e) => !p.from || e.end_date >= p.from)
      .filter((e) => !p.to || e.start_date <= p.to)
      .filter((e) => !q || e.name.toLowerCase().includes(q) || e.city.toLowerCase().includes(q))
      .sort((a, b) => a.start_date.localeCompare(b.start_date));
    const start = (p.page - 1) * p.pageSize;
    return { items: filtered.slice(start, start + p.pageSize), total: filtered.length };
  }

  async findById(id: string) {
    return this.rows.find((e) => e.id === id) ?? null;
  }

  async create(data: NewEvent) {
    const row: EventRecord = { ...data, id: crypto.randomUUID(), created_at: new Date().toISOString() };
    this.rows.push(row);
    return row;
  }

  async eventTotals(today: string, sport: string = 'chess') {
    let upcoming = 0, past = 0;
    for (const e of this.rows) {
      if (e.status !== 'published' || e.sport !== sport) continue;
      if (e.end_date >= today) upcoming++; else past++;
    }
    return { upcoming, past };
  }
}
