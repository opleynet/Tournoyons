<script lang="ts">
  import type { City } from '../types';

  let { id, label, value, onchange, search, disabled = false, debounceMs = 250 }: {
    id: string;
    label: string;
    value: string;
    onchange: (v: string) => void;
    search: (q: string) => Promise<City[]>;
    disabled?: boolean;
    debounceMs?: number;
  } = $props();

  /* svelte-ignore state_referenced_locally */
  let text = $state(value);
  let options = $state<City[]>([]);
  let open = $state(false);
  let active = $state(-1);
  let unavailable = $state(false);
  let empty = $state(false);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let ticket = 0; // ignore les réponses d'anciennes recherches
  const listId = $derived(`${id}-liste`);

  function close() {
    open = false;
    active = -1;
  }

  function onInput() {
    onchange(text); // le texte libre reste toujours possible (ville hors de France, par exemple)
    clearTimeout(timer);
    unavailable = empty = false;
    const q = text.trim();
    const mine = ++ticket;
    if (q.length < 2) { options = []; close(); return; }
    timer = setTimeout(async () => {
      try {
        const res = await search(q);
        if (mine !== ticket) return;
        options = res;
        empty = res.length === 0;
        open = res.length > 0;
        active = -1;
      } catch {
        if (mine !== ticket) return;
        options = [];
        unavailable = true;
        close();
      }
    }, debounceMs);
  }

  function choose(c: City) {
    ticket++;
    text = c.label;
    onchange(c.label);
    options = [];
    empty = unavailable = false;
    close();
  }

  function onKey(e: KeyboardEvent) {
    if (e.key === 'ArrowDown' && options.length) {
      e.preventDefault();
      open = true;
      active = (active + 1) % options.length;
    } else if (e.key === 'ArrowUp' && options.length) {
      e.preventDefault();
      active = (active - 1 + options.length) % options.length;
    } else if (e.key === 'Enter' && open && active >= 0) {
      e.preventDefault();
      choose(options[active]!);
    } else if (e.key === 'Escape') {
      close();
    }
  }
</script>

<div class="field">
  <label for={id}>{label}</label>
  <div class="box">
    <input
      {id}
      type="text"
      role="combobox"
      autocomplete="off"
      maxlength="100"
      aria-expanded={open}
      aria-controls={listId}
      aria-autocomplete="list"
      aria-activedescendant={active >= 0 ? `${id}-opt-${active}` : undefined}
      bind:value={text}
      oninput={onInput}
      onkeydown={onKey}
      onblur={() => setTimeout(close, 150)}
      {disabled}
    />
    {#if open}
      <ul id={listId} role="listbox" aria-label="Communes proposées">
        {#each options as c, i (c.code)}
          <li id="{id}-opt-{i}" role="option" aria-selected={i === active} class:active={i === active}
              onmousedown={(e) => { e.preventDefault(); choose(c); }}>
            <span>{c.label}</span>
            {#if c.department_name}<small>{c.department_name}{c.postcodes[0] ? ` · ${c.postcodes[0]}` : ''}</small>{/if}
          </li>
        {/each}
      </ul>
    {/if}
  </div>
  {#if unavailable}<p class="note" role="status">Recherche des communes indisponible : saisissez votre ville à la main.</p>{/if}
  {#if empty}<p class="note">Aucune commune trouvée : votre saisie sera enregistrée telle quelle.</p>{/if}
</div>

<style>
  .box { position: relative; }
  ul { position: absolute; z-index: 20; left: 0; right: 0; top: calc(100% + 4px); margin: 0; padding: 4px; list-style: none;
       background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); max-height: 320px; overflow: auto; }
  li { display: flex; flex-direction: column; justify-content: center; min-height: 44px; padding: 6px 12px; border-radius: 8px; cursor: pointer; }
  li.active, li:hover { background: var(--surface-2, rgba(127, 127, 127, 0.18)); }
  small { color: var(--muted); }
  .note { color: var(--muted); font-size: 14px; margin: 6px 0 0; }
</style>
