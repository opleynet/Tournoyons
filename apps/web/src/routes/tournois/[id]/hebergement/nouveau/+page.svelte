<script lang="ts">
  import NewListing from '$lib/components/NewListing.svelte';
  let { data } = $props();
</script>
<NewListing kind="housing" event={data.event} />
