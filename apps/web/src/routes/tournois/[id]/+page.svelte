<script lang="ts">
  import EventDetail from '$lib/components/EventDetail.svelte';
  let { data } = $props();
</script>
<svelte:head><title>{data.event.name} · Tournoyons</title></svelte:head>
<p><a href="/tournois">← Retour à la recherche</a></p>
<EventDetail event={data.event} />
