<script lang="ts">
  import { avatarHue, initials } from '../services/avatar';

  let { name, url = null, size = 40 }: { name: string; url?: string | null; size?: number } = $props();
  const photo = $derived(url && url.startsWith('https://') ? url : null);
</script>

{#if photo}
  <img src={photo} alt={name} width={size} height={size} referrerpolicy="no-referrer" loading="lazy" style:width={`${size}px`} style:height={`${size}px`} />
{:else}
  <span class="ini" role="img" aria-label={name} style:width={`${size}px`} style:height={`${size}px`} style:font-size={`${Math.round(size * 0.4)}px`} style:--hue={avatarHue(name)}>
    <span aria-hidden="true">{initials(name)}</span>
  </span>
{/if}

<style>
  img, .ini { border-radius: 50%; flex: none; object-fit: cover; display: inline-flex; }
  .ini { align-items: center; justify-content: center; font-weight: 700; background: hsl(var(--hue) 45% 38%); color: #fff; }
</style>
