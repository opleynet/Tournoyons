-- Correctif de 0007 : P0004 est réservé par PostgreSQL (assert_failure) et n'est pas attrapé par
-- « when others ». On utilise le code personnalisé TN001 pour l'erreur « dernier administrateur ».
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

  if v_role = 'admin' and not exists (
    select 1 from public.profiles where id <> v_uid and role = 'admin' and status = 'active'
  ) then
    raise exception 'LAST_ADMIN' using errcode = 'TN001';
  end if;

  delete from auth.users where id = v_uid;
end;
$$;

revoke all on function public.delete_own_account() from public, anon;
grant execute on function public.delete_own_account() to authenticated;
