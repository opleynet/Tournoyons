-- Étape 2b (compte) : suppression de son propre compte, y compris l'identité de connexion.
-- Cascade : profiles, sessions, événements proposés (FK ... on delete cascade).
-- security definer car seul un rôle privilégié peut supprimer dans auth.users ;
-- la fonction ne cible JAMAIS que auth.uid().
create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := auth.uid();
  v_role text;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  select role into v_role from public.profiles where id = v_uid;
  if not found then
    raise exception 'profile not found' using errcode = 'P0002';
  end if;

  -- Le dernier administrateur actif ne peut pas se supprimer.
  if v_role = 'admin' and not exists (
    select 1 from public.profiles where id <> v_uid and role = 'admin' and status = 'active'
  ) then
    raise exception 'LAST_ADMIN' using errcode = 'P0004';
  end if;

  delete from auth.users where id = v_uid;
end;
$$;

revoke all on function public.delete_own_account() from public, anon;
grant execute on function public.delete_own_account() to authenticated;
