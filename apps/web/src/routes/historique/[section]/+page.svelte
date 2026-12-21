<script lang="ts">
  import { page } from '$app/state';
  import HistoryList from '$lib/components/HistoryList.svelte';
  import { app, getApi } from '$lib/app.svelte';
  import { HISTORY_TABS } from '$lib/services/history';
  import type { HistoryItem, HistorySection, Page } from '$lib/types';

  let { data }: { data: { section: HistorySection } } = $props();
  const pageNo = $derived(Math.max(1, Number(page.url.searchParams.get('page')) || 1));
  const label = $derived(HISTORY_TABS.find((t) => t.section === data.section)!.label);

  let result = $state<Page<HistoryItem> | null>(null);
  let loading = $state(true);
  let error = $state<string | null>(null);
  let seq = 0;

  async function load() {
    const mine = ++seq;
    loading = true;
    error = null;
    try {
      const r = await getApi().getHistory(data.section, pageNo, page.data.sport);
      if (mine === seq) result = r;
    } catch {
      if (mine === seq) error = 'Chargement impossible. Réessayez.';
    } finally {
      if (mine === seq) loading = false;
    }
  }
  $effect(() => {
    if (app.ready && app.signedIn) {
      void data.section;
      void pageNo;
      void page.data.sport;
      void load();
    }
  });
</script>

<svelte:head><title>{label} · Tournoyons</title></svelte:head>
<HistoryList section={data.section} {result} {loading} {error} onretry={load} pageHref={(p) => `/historique/${data.section}?page=${p}`} />
