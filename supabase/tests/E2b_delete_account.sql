-- Tests d'intégration « suppression de compte » (T410–T415, T417). À exécuter via execute_sql.
-- Tout est annulé à la fin (RAISE EXCEPTION) : aucune donnée de test n'est conservée.
do $$
declare
  u   uuid := 'bbbbbbb1-0000-4000-8000-000000000001';  -- utilisateur ordinaire, avec un tournoi et une session
  s   uuid := 'bbbbbbb2-0000-4000-8000-000000000002';  -- compte suspendu
  a1  uuid := 'bbbbbbb3-0000-4000-8000-000000000003';  -- admin
  a2  uuid := 'bbbbbbb4-0000-4000-8000-000000000004';  -- autre admin
  o   uuid := 'bbbbbbb5-0000-4000-8000-000000000005';  -- témoin : ne doit pas être touché
  n int; n2 int; n3 int; n4 int; res text := ''; ok text := 'OK'; ko text := 'KO'; code text;
begin
  insert into auth.users (id, instance_id, aud, role, email) values
    (u,  '00000000-0000-0000-0000-000000000000','authenticated','authenticated','u@test.dev'),
    (s,  '00000000-0000-0000-0000-000000000000','authenticated','authenticated','s@test.dev'),
    (a1, '00000000-0000-0000-0000-000000000000','authenticated','authenticated','a1@test.dev'),
    (a2, '00000000-0000-0000-0000-000000000000','authenticated','authenticated','a2@test.dev'),
    (o,  '00000000-0000-0000-0000-000000000000','authenticated','authenticated','o@test.dev');
  insert into auth.sessions (id, user_id) values (gen_random_uuid(), u);
  insert into public.events (name, start_date, end_date, country, city, status, created_by)
    values ('Tournoi de test', current_date + 3, current_date + 4, 'FR', 'Paris', 'pending', u);
  update public.profiles set status = 'suspended' where id = s;
  -- écarte les vrais administrateurs pour tester « dernier admin » (annulé en fin de test)
  update public.profiles set role = 'user' where role = 'admin';
  update public.profiles set role = 'admin' where id in (a1, a2);

  -- T412 : refusée pour anon
  set local role anon;
  begin
    perform public.delete_own_account();
    res := res || 'T412 KO (anon a pu appeler); ';
  exception when insufficient_privilege then res := res || 'T412 anon refusé => OK; '; end;
  reset role;

  -- T417 : sans utilisateur (aucun sub) → refus
  set local role authenticated;
  perform set_config('request.jwt.claims', '{"role":"authenticated"}', true);
  begin
    perform public.delete_own_account();
    res := res || 'T417 KO; ';
  exception when others then
    get stacked diagnostics code = returned_sqlstate;
    res := res || format('T417 sans utilisateur sqlstate=%s => %s; ', code, case when code = '28000' then ok else ko end);
  end;
  reset role;

  -- T413 : a2 suspendu → a1 est le seul admin actif → refus TN001, rien supprimé
  update public.profiles set status = 'suspended' where id = a2;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', a1, 'role', 'authenticated')::text, true);
  begin
    perform public.delete_own_account();
    res := res || 'T413 KO (dernier admin supprimé); ';
  exception when others then
    get stacked diagnostics code = returned_sqlstate;
    res := res || format('T413 dernier admin sqlstate=%s => %s; ', code, case when code = 'TN001' then ok else ko end);
  end;
  reset role;
  select count(*) into n from auth.users where id = a1;
  res := res || format('T413b compte conservé %s/1 => %s; ', n, case when n = 1 then ok else ko end);

  -- a2 réactivé → a1 peut se supprimer
  update public.profiles set status = 'active' where id = a2;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', a1, 'role', 'authenticated')::text, true);
  perform public.delete_own_account();
  reset role;
  select count(*) into n from auth.users where id = a1;
  res := res || format('T404 admin avec un autre admin actif supprimé (reste %s) => %s; ', n, case when n = 0 then ok else ko end);

  -- T410/T411 : utilisateur ordinaire
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  perform public.delete_own_account();
  reset role;
  select count(*) into n  from auth.users      where id = u;
  select count(*) into n2 from public.profiles where id = u;
  select count(*) into n3 from auth.sessions   where user_id = u;
  select count(*) into n4 from public.events   where created_by = u;
  res := res || format('T410 auth=%s profil=%s sessions=%s => %s; ', n, n2, n3, case when n + n2 + n3 = 0 then ok else ko end);
  res := res || format('T411 tournois restants=%s => %s; ', n4, case when n4 = 0 then ok else ko end);

  -- T414 : compte suspendu peut se supprimer
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', s, 'role', 'authenticated')::text, true);
  perform public.delete_own_account();
  reset role;
  select count(*) into n from auth.users where id = s;
  res := res || format('T414 suspendu supprimé (reste %s) => %s; ', n, case when n = 0 then ok else ko end);

  -- T415 : le témoin et l'autre admin sont intacts
  select count(*) into n from auth.users where id in (o, a2);
  res := res || format('T415 autres comptes intacts %s/2 => %s; ', n, case when n = 2 then ok else ko end);

  raise exception 'RESULTATS: %', res;
end $$;
