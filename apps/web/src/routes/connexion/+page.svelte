<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import LoginForm from '$lib/components/LoginForm.svelte';
  import { app, getAuth } from '$lib/app.svelte';
  import { safeReturnPath } from '$lib/services/safeReturn';

  // Après connexion, on arrive sur le profil, sauf demande explicite d'une autre page interne.
  const retour = $derived(safeReturnPath(page.url.searchParams.get('retour'), '/profil'));

  $effect(() => {
    if (app.ready && app.signedIn) void goto(retour, { replaceState: true });
  });
</script>
<svelte:head><title>Connexion ou inscription · Tournoyons</title></svelte:head>
<h1>Connexion ou inscription</h1>
<div class="cols">
  <section aria-labelledby="h-insc">
    <h2 id="h-insc">Inscription</h2>
    <p class="intro">Première visite ? Créez votre compte avec Google ou votre e-mail, en quelques secondes.</p>
    <LoginForm mode="inscription" onGoogle={() => getAuth().signInWithGoogle(retour)} onEmail={(e) => getAuth().sendMagicLink(e, retour, true)} />
  </section>
  <section aria-labelledby="h-conn">
    <h2 id="h-conn">Connexion</h2>
    <p class="intro">Vous avez déjà un compte ? Reconnectez-vous.</p>
    <LoginForm mode="connexion" onGoogle={() => getAuth().signInWithGoogle(retour)} onEmail={(e) => getAuth().sendMagicLink(e, retour, false)} />
  </section>
</div>
<p class="hint">Par e-mail, ouvrez le lien reçu dans <strong>ce même navigateur</strong>.</p>
<style>
  h1{margin-bottom:16px}
  .cols{display:grid;grid-template-columns:1fr;gap:32px}
  @media (min-width:800px){.cols{grid-template-columns:1fr 1fr;gap:48px}.intro{min-height:3.2em}}
  h2{margin:0 0 8px;font-size:1.25rem}
  .intro{color:var(--muted);margin:0 0 16px;max-width:420px}
  .hint{color:var(--muted);font-size:14px;margin-top:24px;max-width:520px}
</style>
