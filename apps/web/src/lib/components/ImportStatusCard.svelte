<script lang="ts">
  import type { ImportStatus } from '../types';

  let { status, error = '' }: { status: ImportStatus | null; error?: string } = $props();

  const when = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Europe/Paris' });
  const nb = new Intl.NumberFormat('fr-FR');
  const date = (iso: string) => when.format(new Date(iso)).replace(/(\d{4}) (\d{2}:\d{2})/, '$1 à $2');
  const mode = $derived(
    status?.last_mode === 'auto' ? 'Automatique'
      : status?.last_mode === 'manual' ? `Manuel (${status.last_admin ?? 'un administrateur'})`
      : '',
  );
</script>

<section class="card" aria-label="État des tournois">
  {#if error}
    <p class="error" role="alert">{error}</p>
  {:else if !status}
    <p role="status">Chargement…</p>
  {:else}
    <dl>
      <div><dt>Dernier import</dt><dd>{#if status.last_run_at}{date(status.last_run_at)}{:else}Aucun import pour l’instant{/if}</dd></div>
      {#if mode}<div><dt>Lancé</dt><dd>{mode}</dd></div>{/if}
      <div><dt>Tournois valides à ce jour</dt><dd class="n">{nb.format(status.valid)}</dd></div>
      <div><dt>Tournois passés</dt><dd class="n">{nb.format(status.past)}</dd></div>
    </dl>
  {/if}
</section>

<style>
  .card { padding: 16px; background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-big); max-width: 720px; margin-bottom: 20px; }
  dl { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 16px; margin: 0; }
  dt { color: var(--muted); font-size: 14px; }
  dd { margin: 4px 0 0; font-weight: 600; }
  .n { font-size: 28px; font-family: var(--font-display); }
</style>
