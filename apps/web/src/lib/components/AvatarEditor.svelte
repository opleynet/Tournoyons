<script lang="ts">
  import Avatar from './Avatar.svelte';
  import { checkAvatarFile, resizeAvatar } from '../services/avatar';

  let { name, url, onupload, onremove, resize = resizeAvatar }: {
    name: string; url: string | null;
    onupload: (photo: Blob) => Promise<unknown>; onremove: () => Promise<unknown>;
    resize?: (f: File) => Promise<Blob>;
  } = $props();

  let error = $state('');
  let ok = $state('');
  let busy = $state(false);

  async function run(fn: () => Promise<unknown>, done: string, fail: string) {
    error = ok = '';
    busy = true;
    try {
      await fn();
      ok = done;
    } catch {
      error = fail;
    } finally {
      busy = false;
    }
  }
  async function pick(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const f = input.files?.[0];
    input.value = '';
    if (!f) return;
    error = ok = '';
    const bad = checkAvatarFile(f);
    if (bad) { error = bad; return; }
    await run(async () => onupload(await resize(f)), 'Photo enregistrée.', 'Envoi impossible. Essayez une autre image.');
  }
</script>

<div class="av">
  <Avatar {name} {url} size={72} />
  <div class="side">
    <label class="btn" class:disabled={busy}>
      <span>Choisir une photo</span>
      <input class="file" type="file" accept="image/jpeg,image/png,image/webp" aria-label="Choisir une photo" disabled={busy} onchange={pick} />
    </label>
    {#if url}
      <button class="btn" type="button" disabled={busy} onclick={() => run(onremove, 'Photo retirée.', 'Suppression impossible. Réessayez.')}>Retirer la photo</button>
    {/if}
  </div>
</div>
<p class="hint">JPEG, PNG ou WebP. Recadrée en carré. Visible des membres connectés, dans vos annonces.</p>
{#if ok}<p role="status" class="ok">{ok}</p>{/if}
{#if error}<p role="alert" class="error">{error}</p>{/if}

<style>
  .av { display: flex; align-items: center; gap: 16px; flex-wrap: wrap; }
  .side { display: flex; flex-direction: column; gap: 8px; align-items: flex-start; }
  .btn { position: relative; cursor: pointer; }
  .btn.disabled { opacity: .6; }
  .file { position: absolute; inset: 0; opacity: 0; width: 100%; height: 100%; cursor: pointer; }
  .hint { color: var(--muted); font-size: 14px; margin: 8px 0 0; }
  .ok { margin: 8px 0 0; }
</style>
