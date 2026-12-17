-- Tests d'intégration T124–T125 (+ non-régression de la liste admin). Tout est annulé à la fin.
do $$
declare
  u   uuid := 'ccccccc1-0000-4000-8000-000000000001';
  adm uuid := 'ccccccc2-0000-4000-8000-000000000002';
  n int; n2 int; th text; rws int; res text := '';
begin
  insert into auth.users (id, instance_id, aud, role, email) values
    (u,   '00000000-0000-0000-0000-000000000000','authenticated','authenticated','u@test.dev'),
    (adm, '00000000-0000-0000-0000-000000000000','authenticated','authenticated','adm@test.dev');
  update public.profiles set role='admin' where id = adm;

  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub',u,'role','authenticated')::text, true);

  update public.profiles set theme = 'chaleureux' where id = u;
  get diagnostics rws = row_count;
  select theme into th from public.profiles where id = u;
  res := res || format('T124 choix du thème : %s ligne, thème=%s => %s; ', rws, th, case when rws=1 and th='chaleureux' then 'OK' else 'KO' end);

  begin
    update public.profiles set theme = 'rose' where id = u;
    res := res || 'T125 KO (thème inconnu accepté); ';
  exception when check_violation then res := res || 'T125 OK (thème inconnu refusé); '; end;

  update public.profiles set theme = null where id = u;
  get diagnostics rws = row_count;
  res := res || format('Retour au défaut (null) : %s ligne => %s; ', rws, case when rws=1 then 'OK' else 'KO' end);

  perform set_config('request.jwt.claims', json_build_object('sub',adm,'role','authenticated')::text, true);
  select count(*), count(theme) into n, n2 from public.admin_list_users();
  res := res || format('Liste admin avec colonne theme : %s lignes => %s', n, case when n>=2 then 'OK' else 'KO' end);

  raise exception 'RESULTATS: %', res;
end $$;
