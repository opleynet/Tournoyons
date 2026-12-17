-- Étape 2a (suite) : thème d'affichage choisi par l'utilisateur.
-- null = thème par défaut du site (modifiable sans migration).
alter table public.profiles add column theme text check (theme in ('club','chaleureux'));
grant update (theme) on public.profiles to authenticated;

-- admin_list_users renvoie aussi le thème : le type de retour change, on recrée la fonction.
drop function public.admin_list_users(text, text, text, int, int);
create function public.admin_list_users(
  p_q text default null, p_role text default null, p_status text default null,
  p_limit int default 20, p_offset int default 0)
returns table (id uuid, username text, display_name text, city text, avatar_url text, theme text,
               role text, status text, created_at timestamptz, email text, total bigint)
language plpgsql stable security definer set search_path = '' as $$
declare pat text := '%' || replace(replace(replace(coalesce(p_q, ''), '\', '\\'), '%', '\%'), '_', '\_') || '%';
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
    select p.id, p.username, p.display_name, p.city, p.avatar_url, p.theme, p.role, p.status, p.created_at,
           u.email::text, count(*) over()
    from public.profiles p join auth.users u on u.id = p.id
    where (p_role is null or p.role = p_role)
      and (p_status is null or p.status = p_status)
      and (coalesce(p_q, '') = '' or p.username ilike pat or p.display_name ilike pat
           or p.city ilike pat or u.email ilike pat)
    order by p.created_at desc
    limit least(greatest(p_limit, 1), 50) offset greatest(p_offset, 0);
end $$;
revoke all on function public.admin_list_users(text, text, text, int, int) from public, anon;
grant execute on function public.admin_list_users(text, text, text, int, int) to authenticated;
