<script lang="ts">
  import { invalidateAll } from '$app/navigation';
  import { page } from '$app/state';
  import StatsGrid from '$lib/components/StatsGrid.svelte';
  let { data } = $props();
</script>

<svelte:head>
  <title>Tournoyons · Tournois, covoiturage et logement entre joueurs</title>
  <meta name="description" content="Trouvez un tournoi d'échecs, partagez la route et le logement avec d'autres joueurs." />
</svelte:head>

{#if page.url.searchParams.get('compte') === 'supprime'}
  <p class="deleted" role="status">Votre compte a été supprimé. Merci d’avoir utilisé Tournoyons.</p>
{/if}

<section class="hero">
  <h1>Jouez ensemble, voyagez ensemble</h1>
  <p>Trouvez un tournoi, partagez la route et le logement avec d’autres joueurs. On commence par les échecs.</p>
  <a class="btn primary" href="/tournois">Chercher un tournoi</a>
</section>

<section aria-labelledby="stats-titre" class="stats">
  <h2 id="stats-titre">La communauté en chiffres</h2>
  <StatsGrid stats={data.stats} error={data.error} onretry={() => invalidateAll()} />
</section>

<style>
  .hero { background: var(--hero); border: 1px solid var(--border); border-radius: var(--radius-hero); padding: 56px; margin-bottom: 32px; display: flex; flex-direction: column; align-items: flex-start; gap: 16px; }
  h1 { font-size: clamp(32px, 5vw, 52px); max-width: 760px; }
  .hero p { color: var(--muted); font-size: 18px; max-width: 620px; margin: 0 0 8px; }
  .deleted { padding: 12px 16px; border: 1px solid var(--accent); border-radius: var(--radius); background: var(--surface); margin: 0 0 24px; }
  h2 { font-size: 26px; margin-bottom: 16px; }
  @media (max-width: 899px) { .hero { padding: 28px 18px; } .hero p { font-size: 16px; } }
</style>
