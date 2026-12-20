<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { getSupabase } from '$lib/app.svelte';
  import { completeSignIn } from '$lib/services/auth';
  import { safeReturnPath } from '$lib/services/safeReturn';

  let failed = $state(false);
  onMount(async () => {
    const supabase = getSupabase();
    if (!(await completeSignIn(supabase, page.url.searchParams.get('code')))) { failed = true; return; }
    await goto(safeReturnPath(page.url.searchParams.get('retour'), '/profil'), { replaceState: true });
  });
</script>
{#if failed}
  <p class="error" role="alert">La connexion a échoué ou le lien a expiré. Si vous avez demandé un lien par e-mail, ouvrez-le dans le même navigateur que celui où vous l’avez demandé.</p><a class="btn" href="/connexion">Réessayer</a>
{:else}
  <p role="status">Connexion en cours…</p>
{/if}
