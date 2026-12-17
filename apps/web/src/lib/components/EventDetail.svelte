<script lang="ts">
  import { cadenceLabel, formatRange, safeHttpsUrl } from '../services/format';
  import type { EventItem } from '../types';

  let { event }: { event: EventItem } = $props();
  const link = $derived(safeHttpsUrl(event.website_url));
</script>

<article>
  <h1>{event.name}</h1>
  <dl>
    <div><dt>Dates</dt><dd>{formatRange(event.start_date, event.end_date)}</dd></div>
    <div><dt>Lieu</dt><dd>{event.city}, {event.country}</dd></div>
    {#if event.cadence}<div><dt>Cadence</dt><dd>{cadenceLabel(event.cadence)}</dd></div>{/if}
  </dl>
  {#if event.description}<p class="desc">{event.description}</p>{/if}
  {#if link}
    <a class="btn primary" href={link} target="_blank" rel="noopener noreferrer">Site officiel</a>
  {/if}
</article>

<style>
  article { display: flex; flex-direction: column; gap: 20px; max-width: 720px; }
  h1 { font-size: clamp(28px, 5vw, 40px); overflow-wrap: anywhere; }
  dl { display: grid; gap: 12px; margin: 0; }
  dl div { display: flex; gap: 16px; padding: 12px 0; border-bottom: 1px solid var(--border); }
  dt { width: 90px; color: var(--muted); font-size: 14px; }
  dd { margin: 0; font-weight: 600; }
  .desc { white-space: pre-line; overflow-wrap: anywhere; margin: 0; }
  .btn { align-self: flex-start; }
</style>
