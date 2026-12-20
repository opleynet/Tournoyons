-- Étape 2d : identité (nom, prénom), numéros FIDE / FFE, pseudo ChessBar, données de fédération.
-- Lecture : son propre profil uniquement (RLS existante). Les données de fédération ne sont PAS modifiables
-- directement par l'utilisateur : seule la fonction ci-dessous, appelée par l'API après lecture de la source, les écrit.
alter table public.profiles
  add column first_name text check (first_name is null or char_length(first_name) between 1 and 60),
  add column last_name text check (last_name is null or char_length(last_name) between 1 and 60),
  add column fide_id text check (fide_id is null or fide_id ~ '^[0-9]{1,10}$'),
  add column ffe_licence text check (ffe_licence is null or ffe_licence ~ '^[A-Z0-9]{4,12}$'),
  add column chessbar_username text check (chessbar_username is null or chessbar_username ~ '^[A-Za-z0-9_.-]{2,40}$'),
  add column federation_data jsonb;

grant update (first_name, last_name, fide_id, ffe_licence, chessbar_username) on public.profiles to authenticated;

create function public.set_my_federation_data(p_data jsonb)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if not public.is_active() then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.profiles set federation_data = p_data where id = auth.uid();
end $$;
revoke all on function public.set_my_federation_data(jsonb) from public, anon;
grant execute on function public.set_my_federation_data(jsonb) to authenticated;
