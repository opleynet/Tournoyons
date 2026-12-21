-- Les membres voient leurs propres fichiers du bucket listing-photos (nettoyage en cas d'échec).
create policy "listing_photos_select_own" on storage.objects
  for select to authenticated
  using (bucket_id = 'listing-photos' and (storage.foldername(name))[1] = auth.uid()::text);
