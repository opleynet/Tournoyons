<script lang="ts">
  import { ApiError } from '../api/client';

  type Body = { step: 'list'; level: number } | { step: 'details'; limit: number };
  type Result = Partial<Record<string, number>>;
  let { run, onfinish }: { run: (body: Body) => Promise<Result>; onfinish?: () => void } = $props();

  const LEVELS = [
    { level: 1, label: 'cadence lente' },
    { level: 2, label: '1 h K.O.' },
    { level: 3, label: 'rapide' },
    { level: 4, label: 'blitz' },
  ];
  const MAX_BATCHES = 80;
  const MESSAGES: Record<string, string> = {
    FFE_UNAVAILABLE: 'Le site de la FFE ne répond pas. Réessayez plus tard.',
    FFE_UNREADABLE: 'La page de la FFE a changé et ne peut plus être lue. Rien n’a été modifié.',
    FORBIDDEN: 'Cette action est réservée aux administrateurs.',
    IMPORT_FAILED: 'L’enregistrement des tournois a échoué. Réessayez.',
    NETWORK: 'Impossible de joindre le serveur.',
  };

  let busy = $state(false);
  let error = $state('');
  let message = $state('');
  let progress = $state(0);
  let summary = $state<{ found: number; inserted: number; details: number } | null>(null);

  async function start() {
    busy = true; error = ''; summary = null; progress = 0;
    let found = 0, inserted = 0, details = 0;
    try {
      for (const [i, l] of LEVELS.entries()) {
        message = `Annonces ${l.label} (${i + 1}/${LEVELS.length})…`;
        const r = await run({ step: 'list', level: l.level });
        found += r.found ?? 0; inserted += r.inserted ?? 0;
        progress = Math.round(((i + 1) / (LEVELS.length + 4)) * 100);
      }
      for (let b = 0; b < MAX_BATCHES; b++) {
        message = `Fiches des tournois : ${details} complétées…`;
        const r = await run({ step: 'details', limit: 20 });
        if (!r.processed) break;
        details += r.processed;
        progress = Math.min(95, 50 + Math.round(b / 2));
      }
      progress = 100;
      message = 'Import terminé.';
      summary = { found, inserted, details };
    } catch (e) {
      error = (e instanceof ApiError && MESSAGES[e.code]) || 'L’import a échoué. Réessayez.';
      message = '';
    } finally {
      busy = false;
      onfinish?.();
    }
  }
</script>

<section class="card" aria-label="Import FFE">
  <p>Récupère sur <strong>echecs.asso.fr</strong> les tournois annoncés (à venir et en cours) avec leur fiche : dates, cadence, rondes, adresse, tarifs, organisateur. Aucun doublon : relancer met à jour les tournois déjà importés. Une mise à jour automatique a lieu aussi chaque dimanche matin.</p>
  <button class="btn primary" type="button" disabled={busy} onclick={start}>Importer les tournois FFE</button>
  {#if busy}
    <div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow={progress} aria-label="Progression de l’import"><span style:width="{progress}%"></span></div>
  {/if}
  {#if message}<p>{message}</p>{/if}
  {#if error}<p class="error" role="alert">{error}</p>{/if}
  {#if summary}
    <p role="status" aria-label="Résultat de l’import">{summary.found} annonces lues, {summary.inserted} nouvelles, {summary.details} fiches complétées.</p>
  {/if}
</section>

<style>
  .card { padding: 16px; background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-big); max-width: 720px; display: flex; flex-direction: column; gap: 12px; }
  .bar { height: 10px; background: var(--border); border-radius: 5px; overflow: hidden; }
  .bar span { display: block; height: 100%; background: var(--accent, currentColor); transition: width 0.3s; }
</style>
