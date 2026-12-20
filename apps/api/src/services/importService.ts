import { AppError } from '../errors';
import type { Cadence } from '../types';
import type { FfeTournamentClient } from './ffeTournamentClient';
import { normalizeDepartment, regionOfDepartment } from '../data/franceGeo';
import { cadenceForLevel, type Level } from './ffeTournamentParsers';

export interface ImportEventRow {
  source_ref: string;
  name: string;
  city: string;
  start_date: string;
  end_date: string;
  cadence: Cadence | null;
  website_url: string;
  department: string | null;
  region: string | null;
  description: string | null;
  address: string | null;
  organizer: string | null;
  rounds: number | null;
  time_control: string | null;
  fee_senior: string | null;
  fee_junior: string | null;
  has_details: boolean;
}

export interface PendingRef {
  source_ref: string;
  name: string;
  city: string;
  start_date: string;
  end_date: string;
  cadence: Cadence | null;
  department?: string | null;
}

/** Contrat du « Modèle » pour l'import : Supabase en production (fonctions SQL), en mémoire dans les tests. */
export interface ImportRepository {
  importEvents(rows: ImportEventRow[]): Promise<{ inserted: number; updated: number }>;
  pendingRefs(limit: number): Promise<PendingRef[]>;
  /** Dernier import et nombre de tournois publiés valides / passés (admin seulement). */
  status(): Promise<ImportStatus>;
}

export interface ImportStatus {
  last_run_at: string | null;
  last_mode: 'manual' | 'auto' | null;
  last_admin: string | null;
  valid: number;
  past: number;
}

const CHUNK = 200;
const zone = (raw: string | null | undefined) => {
  const department = normalizeDepartment(raw);
  return { department, region: regionOfDepartment(department) };
};
const ficheUrl = (ref: string) => `https://www.echecs.asso.fr/FicheTournoi.aspx?Ref=${ref}`;

export class ImportService {
  constructor(
    private repo: ImportRepository,
    private client: FfeTournamentClient,
    private now: () => Date = () => new Date(),
  ) {}

  status() {
    return this.repo.status();
  }

  /** Importe toutes les annonces d'un niveau (données de liste seulement). */
  async importList(level: number) {
    if (![1, 2, 3, 4].includes(level)) throw new AppError(400, 'INVALID_LEVEL', 'Niveau inconnu');
    const rows = await this.client.fetchList(level as Level, this.now());
    const cadence = cadenceForLevel(level as Level);
    const mapped: ImportEventRow[] = rows.map((r) => ({
      source_ref: r.ref,
      name: r.name,
      city: r.city || 'France',
      start_date: r.start_date,
      end_date: r.start_date,
      cadence,
      website_url: ficheUrl(r.ref),
      ...zone(r.department),
      description: null, address: null, organizer: null, rounds: null, time_control: null, fee_senior: null, fee_junior: null,
      has_details: false,
    }));
    let inserted = 0, updated = 0;
    for (let i = 0; i < mapped.length; i += CHUNK) {
      const r = await this.repo.importEvents(mapped.slice(i, i + CHUNK));
      inserted += r.inserted;
      updated += r.updated;
    }
    return { found: rows.length, inserted, updated };
  }

  /** Complète au plus `limit` fiches (20 maximum par appel). Une fiche introuvable est marquée « vue » pour ne pas boucler. */
  async importDetails(limit: number) {
    const n = Math.max(1, Math.min(Math.trunc(limit) || 1, 20));
    const pending = await this.repo.pendingRefs(n);
    const rows: ImportEventRow[] = [];
    let missing = 0;
    for (const p of pending) {
      const card = await this.client.fetchCard(p.source_ref);
      if (!card) missing++;
      rows.push({
        source_ref: p.source_ref,
        name: card?.name ?? p.name,
        city: card?.city ?? p.city,
        start_date: card?.start_date ?? p.start_date,
        end_date: card?.end_date ?? p.end_date,
        cadence: p.cadence,
        website_url: ficheUrl(p.source_ref),
        ...zone(card?.department ?? p.department),
        description: card?.announcement ?? null,
        address: card?.address ?? null,
        organizer: card?.organizer ?? null,
        rounds: card?.rounds ?? null,
        time_control: card?.time_control ?? null,
        fee_senior: card?.fee_senior ?? null,
        fee_junior: card?.fee_junior ?? null,
        has_details: true,
      });
    }
    const r = rows.length ? await this.repo.importEvents(rows) : { inserted: 0, updated: 0 };
    return { processed: pending.length, updated: r.updated + r.inserted, missing };
  }

  /**
   * Un « pas » de l'import planifié (appelé toutes les 5 minutes le dimanche matin) : pas 0 à 3 = les quatre listes,
   * ensuite lots de 20 fiches. Chaque pas reste sous la limite d'appels sortants d'un Worker.
   */
  async tick(slot: number) {
    return slot >= 0 && slot < 4 ? { step: 'list' as const, ...(await this.importList(slot + 1)) } : { step: 'details' as const, ...(await this.importDetails(20)) };
  }

  /** Import complet en une fois (usage manuel ou tests) : les 4 listes puis les fiches par lots de 20, dans la limite de `maxBatches`. */
  async importAll(maxBatches = 40) {
    const lists = [];
    for (const level of [1, 2, 3, 4]) lists.push({ level, ...(await this.importList(level)) });
    let processed = 0;
    for (let i = 0; i < maxBatches; i++) {
      const d = await this.importDetails(20);
      processed += d.processed;
      if (d.processed === 0) break;
    }
    return { lists, details_processed: processed };
  }
}
