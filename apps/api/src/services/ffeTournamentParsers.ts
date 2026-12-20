import { decode, toText } from './html';
import type { Cadence } from '../types';

export interface TournamentListRow {
  ref: string;
  city: string;
  department: string;
  name: string;
  start_date: string;
}

export interface TournamentListPage {
  rows: TournamentListRow[];
  /** Numéros de page proposés par le pager. */
  pages: number[];
  /** Le pager propose le bloc de pages suivant (« » »). */
  hasNextBlock: boolean;
  /** Champs cachés ASP.NET à renvoyer pour changer de page. */
  form: Record<string, string>;
}

export interface TournamentCard {
  name: string;
  city: string | null;
  department: string | null;
  start_date: string;
  end_date: string;
  rounds: number | null;
  time_control: string | null;
  pairing: string | null;
  organizer: string | null;
  referee: string | null;
  address: string | null;
  contact: string | null;
  fee_senior: string | null;
  fee_junior: string | null;
  announcement: string | null;
}

export type Level = 1 | 2 | 3 | 4;
export const MAX_ANNOUNCEMENT = 1500;

const strip = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\./g, '').trim();
const MONTHS = ['janv', 'janvier', 'fevr', 'fevrier', 'mars', 'avr', 'avril', 'mai', 'juin', 'juil', 'juillet', 'aout', 'sept', 'septembre', 'oct', 'octobre', 'nov', 'novembre', 'dec', 'decembre'];
const MONTH_NUM: Record<string, number> = {
  janv: 1, janvier: 1, fevr: 2, fevrier: 2, mars: 3, avr: 4, avril: 4, mai: 5, juin: 6, juil: 7, juillet: 7,
  aout: 8, sept: 9, septembre: 9, oct: 10, octobre: 10, nov: 11, novembre: 11, dec: 12, decembre: 12,
};
void MONTHS;

const iso = (y: number, m: number, d: number) => {
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d
    ? `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
    : null;
};

/** Jour + mois sans année → année la plus proche du présent (de 60 jours avant à 10 mois après). */
export function resolveListDate(day: number, month: number, now: Date): string | null {
  const earliest = now.getTime() - 60 * 86_400_000;
  const y = now.getUTCFullYear();
  for (const year of [y - 1, y, y + 1]) {
    const s = iso(year, month, day);
    if (s && new Date(`${s}T00:00:00Z`).getTime() >= earliest) return s;
  }
  return null;
}

/** Niveau de la liste FFE → cadence du site. */
export function cadenceForLevel(level: Level): Cadence | null {
  return ({ 1: 'classic', 2: 'rapid', 3: 'rapid', 4: 'blitz' } as Record<number, Cadence>)[level] ?? null;
}

const cellText = (c: string) => toText(c);

export function parseTournamentList(html: string, now: Date = new Date()): TournamentListPage {
  const rows: TournamentListRow[] = [];
  for (const tr of html.matchAll(/<tr[^>]*class="?liste_(?:clair|fonce)"?[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const cells = [...tr[1]!.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((c) => c[1]!);
    if (cells.length < 5) continue;
    const ref = /FicheTournoi\.aspx\?Ref=(\d{1,9})\b/i.exec(cells[3]!)?.[1];
    const dm = /^(\d{1,2})\s+(\S+)$/.exec(cellText(cells[4]!));
    const month = dm ? MONTH_NUM[strip(dm[2]!)] : undefined;
    const start = dm && month ? resolveListDate(Number(dm[1]), month, now) : null;
    const name = cellText(cells[3]!);
    if (!ref || !start || !name) continue;
    rows.push({ ref, city: cellText(cells[1]!), department: cellText(cells[2]!), name, start_date: start });
  }
  const pages = [...html.matchAll(/__doPostBack\('[^']*PagerHeader','(\d+)'\)/g)].map((m) => Number(m[1]));
  const form: Record<string, string> = {};
  for (const k of ['__VIEWSTATE', '__VIEWSTATEGENERATOR', '__EVENTVALIDATION']) {
    const v = new RegExp(`name="${k}"[^>]*value="([^"]*)"`, 'i').exec(html)?.[1];
    if (v !== undefined) form[k] = decode(v);
  }
  return { rows, pages: [...new Set(pages)], hasNextBlock: /__doPostBack\('[^']*PagerHeader','d'\)/.test(html), form };
}

const label = (html: string, id: string): string | null => {
  const m = new RegExp(`id="ctl00_ContentPlaceHolderMain_${id}"[^>]*>([\\s\\S]*?)</span>`, 'i').exec(html);
  const t = m ? toText(m[1]!.replace(/<br\s*\/?>/gi, ' ')) : '';
  return t || null;
};

const FR_MONTH: Record<string, number> = {
  janvier: 1, fevrier: 2, mars: 3, avril: 4, mai: 5, juin: 6, juillet: 7, aout: 8, septembre: 9, octobre: 10, novembre: 11, decembre: 12,
};
function frDate(s: string): string | null {
  const m = /(\d{1,2})\s+(\S+)\s+(\d{4})/.exec(s);
  const mo = m ? FR_MONTH[strip(m[2]!)] : undefined;
  return m && mo ? iso(Number(m[3]), mo, Number(m[1])) : null;
}

export function parseTournamentCard(html: string): TournamentCard | null {
  const name = label(html, 'LabelNom');
  const dates = label(html, 'LabelDates');
  if (!name || !dates) return null;
  const [a, b] = dates.split(' - ');
  const start = a ? frDate(a) : null;
  const end = b ? frDate(b) : start;
  if (!start || !end || start > end) return null;
  const lieu = label(html, 'LabelLieu');
  const lm = lieu ? /^(\w{2,3})\s*-\s*(.+)$/.exec(lieu) : null;
  const rounds = Number(label(html, 'LabelNbrRondes'));
  const ann = label(html, 'LabelAnnonce');
  return {
    name,
    city: lm ? lm[2]!.trim() : lieu,
    department: lm ? lm[1]! : null,
    start_date: start,
    end_date: end,
    rounds: Number.isInteger(rounds) && rounds > 0 && rounds < 100 ? rounds : null,
    time_control: label(html, 'LabelCadence'),
    pairing: label(html, 'LabelAppariements'),
    organizer: label(html, 'LabelOrganisateur'),
    referee: label(html, 'LabelArbitre'),
    address: label(html, 'LabelAdresse'),
    contact: label(html, 'LabelContact'),
    fee_senior: label(html, 'LabelInscriptionSenior'),
    fee_junior: label(html, 'LabelInscriptionJeune'),
    announcement: ann ? ann.slice(0, MAX_ANNOUNCEMENT) : null,
  };
}
