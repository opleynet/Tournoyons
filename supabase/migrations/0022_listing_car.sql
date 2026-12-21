-- Fiche du covoiturage : voiture (texte libre), motorisation, fumeur accepté. Covoiturage proposé uniquement (null sinon).
alter table public.listings
  add column car_model text check (car_model is null or char_length(car_model) between 1 and 60),
  add column car_type text check (car_type in ('thermal', 'hybrid', 'electric')),
  add column smoking_allowed boolean,
  add constraint listings_car_only_carpool check (kind = 'carpool' or (car_model is null and car_type is null and smoking_allowed is null));
grant insert (car_model, car_type, smoking_allowed) on public.listings to authenticated;
