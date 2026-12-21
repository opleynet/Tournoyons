<script lang="ts">
  import SportTabs from '../../src/lib/components/SportTabs.svelte';
  let { sports, onchange, disabled = false }: { sports: string[]; onchange: (n: string[]) => void; disabled?: boolean } = $props();
</script>

<SportTabs {sports} {onchange} {disabled}>
  {#snippet children(active)}<p>contenu {active}</p>{/snippet}
</SportTabs>
