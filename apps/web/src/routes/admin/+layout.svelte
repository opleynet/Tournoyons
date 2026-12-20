<script lang="ts">
  import { page } from '$app/state';
  import AdminTabs from '$lib/components/AdminTabs.svelte';
  import { app } from '$lib/app.svelte';
  import { isAdmin } from '$lib/services/guards';

  let { children } = $props();
</script>

{#if isAdmin(app.profile)}<AdminTabs path={page.url.pathname} />{/if}
{@render children()}
