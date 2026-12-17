<script lang="ts">
  import { page } from '$app/state';
  import LoginForm from '$lib/components/LoginForm.svelte';
  import { getAuth } from '$lib/app.svelte';
  import { safeReturnPath } from '$lib/services/safeReturn';

  const retour = $derived(safeReturnPath(page.url.searchParams.get('retour')));
</script>
<svelte:head><title>Connexion · Tournoyons</title></svelte:head>
<h1>Connexion</h1>
<p class="intro">Connectez-vous pour gérer votre profil et, bientôt, publier des annonces.</p>
<LoginForm onGoogle={() => getAuth().signInWithGoogle(retour)} onEmail={(e) => getAuth().sendMagicLink(e, retour)} />
<style>h1{margin-bottom:8px}.intro{color:var(--muted);margin:0 0 24px}</style>
