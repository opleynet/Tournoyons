<script lang="ts">
  import { page } from '$app/state';
</script>
<main class="e"><h1>{page.status === 404 ? 'Page introuvable' : 'Une erreur est survenue'}</h1>
<p>{page.status === 404 ? 'Cette page n’existe pas ou a été déplacée.' : 'Réessayez dans un instant.'}</p>
<a class="btn primary" href="/tournois">Retour aux tournois</a></main>
<style>.e{display:flex;flex-direction:column;gap:16px;align-items:flex-start;padding:32px 0}</style>
