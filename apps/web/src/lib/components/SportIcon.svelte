<script lang="ts">
  let { sport, size = 22 }: { sport: string; size?: number } = $props();
</script>

{#if sport === 'chess'}
  <!-- Cavalier -->
  <svg data-sport-icon="chess" aria-hidden="true" focusable="false" width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
    <path d="M6 21h13v-2.2H6V21zM7.2 17.6h10.600c0-3.300-1-5.200-2.400-6.700 1.300-.6 2.200-1.900 2.200-3.400C17.600 4.300 14.700 2 11.300 2c-.9 0-1.600.3-2.100.9L8.600 4.600 6.900 3.900 5.500 5.700c-.9 1.200-1.300 2.600-.3 3.700l1.100 1.200c.6.600 1.500.7 2.200.2l1.400-1.100c-.3 1.200-1.200 2-2.300 2.800-1.500 1.100-2.400 2.600-2.400 5.100z" />
  </svg>
{:else if sport === 'poker'}
  <!-- Pique -->
  <svg data-sport-icon="poker" aria-hidden="true" focusable="false" width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 2C12 2 4 8.500 4 13.800c0 2.300 1.800 4.200 4.100 4.200 1.100 0 2.100-.5 2.800-1.200-.1 1.800-.8 3.300-2.400 4.700V22h7v-.5c-1.600-1.400-2.300-2.900-2.400-4.700.7.700 1.700 1.200 2.800 1.200 2.300 0 4.100-1.900 4.100-4.200C20 8.500 12 2 12 2z" />
  </svg>
{/if}
