import type { ImportEventRow, ImportRepository, ImportStatus, PendingRef } from '../src/services/importService';

export class InMemoryImportRepository implements ImportRepository {
  rows = new Map<string, ImportEventRow>();
  calls: ImportEventRow[][] = [];
  async importEvents(rows: ImportEventRow[]) {
    this.calls.push(rows);
    let inserted = 0, updated = 0;
    for (const r of rows) {
      const old = this.rows.get(r.source_ref);
      if (!old) { inserted++; this.rows.set(r.source_ref, r); continue; }
      updated++;
      this.rows.set(r.source_ref, r.has_details ? r : { ...old, name: r.name, city: r.city, start_date: r.start_date, department: r.department ?? old.department, region: r.region ?? old.region });
    }
    return { inserted, updated };
  }
  async pendingRefs(limit: number): Promise<PendingRef[]> {
    return [...this.rows.values()].filter((r) => !r.has_details).slice(0, limit)
      .map((r) => ({ source_ref: r.source_ref, name: r.name, city: r.city, start_date: r.start_date, end_date: r.end_date, cadence: r.cadence, department: r.department }));
  }
  statusValue: ImportStatus = { last_run_at: null, last_mode: null, last_admin: null, valid: 0, past: 0 };
  async status() {
    return this.statusValue;
  }
}
