<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import ListingDetail from '$lib/components/ListingDetail.svelte';
  import { ApiError } from '$lib/api/client';
  import { app, getApi } from '$lib/app.svelte';
  import { loginRedirectTarget } from '$lib/services/guards';
  import type { ListingItem, ListingStatus, ReplyItem } from '$lib/types';

  let listing = $state<ListingItem | null>(null);
  let replies = $state<ReplyItem[]>([]);
  let error = $state<string | null>(null);
  let started = false;

  async function load() {
    error = null;
    try {
      const d = await getApi().getListing(page.params.id!);
      listing = d.listing;
      replies = d.replies;
    } catch (e) {
      error = e instanceof ApiError && (e.status === 404 || e.status === 400) ? 'Annonce introuvable.' : e instanceof ApiError ? e.message : 'Erreur inattendue.';
    }
  }

  $effect(() => {
    if (!app.ready) return;
    if (!app.signedIn) { void goto(loginRedirectTarget(page.url.pathname, page.url.search), { replaceState: true }); return; }
    if (started) return;
    started = true;
    void load();
  });

  // Les erreurs sont relancées pour que le composant les affiche près du bouton.
  const wrap = <T,>(fn: () => Promise<T>) => async () => {
    try { return await fn(); } catch (e) { throw new Error(e instanceof ApiError ? e.message : 'Erreur inattendue.'); }
  };
  const onreply = async (body: string) => { await wrap(() => getApi().replyToListing(listing!.id, body))(); await load(); };
  const onstatus = async (s: ListingStatus) => { listing = await wrap(() => getApi().setListingStatus(listing!.id, s))(); };
  const ondelete = async () => { const id = listing!.event_id; await wrap(() => getApi().deleteListing(listing!.id))(); await goto(`/tournois/${id}`); };
  const ondeletereply = async (id: string) => { await wrap(() => getApi().deleteReply(id))(); await load(); };
</script>

<svelte:head><title>Annonce · Tournoyons</title></svelte:head>
{#if listing}<p><a href={`/tournois/${listing.event_id}`}>← Retour au tournoi</a></p>{:else}<p><a href="/tournois">← Tournois</a></p>{/if}
{#if error}
  <p class="error" role="alert">{error}</p>
{:else if !app.ready || !listing || !app.profile}
  <p role="status">Chargement…</p>
{:else}
  <ListingDetail {listing} {replies} me={{ id: app.profile.id, role: app.profile.role }} {onreply} {onstatus} {ondelete} {ondeletereply} />
{/if}
