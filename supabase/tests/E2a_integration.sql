-- Tests d'intégration E2a (T110–T123). À exécuter dans l'éditeur SQL Supabase ou via `execute_sql`.
-- Tout est annulé à la fin (RAISE EXCEPTION) : aucune donnée de test n'est conservée.
-- Résultat attendu : un message « RESULTATS: » où chaque test se termine par OK.
do $$
declare
  u   uuid := 'aaaaaaa1-0000-4000-8000-000000000001';
  adm uuid := 'aaaaaaa2-0000-4000-8000-000000000002';
  v   uuid := 'aaaaaaa3-0000-4000-8000-000000000003';
  n int; n2 int; rws int; dn text; un text; r public.profiles; bu timestamptz; res text := '';
  ok text := 'OK'; ko text := 'KO';
begin
  insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data) values
    (u,   '00000000-0000-0000-0000-000000000000','authenticated','authenticated','u@test.dev',   '{"full_name":"<b>Ulysse</b> Test"}'),
    (adm, '00000000-0000-0000-0000-000000000000','authenticated','authenticated','adm@test.dev', '{"role":"admin"}'),
    (v,   '00000000-0000-0000-0000-000000000000','authenticated','authenticated','v@test.dev',   '{}');
  insert into auth.sessions (id, user_id) values (gen_random_uuid(), u);

  -- T110 : trigger de création de profil (la métadonnée "role":"admin" est ignorée)
  select count(*) into n from public.profiles where id in (u,adm,v) and role='user' and status='active';
  res := res || format('T110 profils créés (user/active) %s/3 => %s; ', n, case when n=3 then ok else ko end);

  -- T111 : nom nettoyé et pseudo généré
  select display_name, username into dn, un from public.profiles where id = u;
  res := res || format('T111 nom=%L pseudo valide=%s => %s; ', dn, un ~ '^user_[0-9a-f]{12}$', case when dn='Ulysse Test' and un ~ '^user_[0-9a-f]{12}$' then ok else ko end);

  -- amorçage du premier admin (comme dans le README)
  update public.profiles set role='admin' where id = adm;

  -- ===== en tant qu'utilisateur u =====
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub',u,'role','authenticated')::text, true);

  begin
    update public.profiles set role='admin' where id = u;
    res := res || 'T112 KO (auto-promotion acceptée); ';
  exception when insufficient_privilege then res := res || 'T112 OK (auto-promotion refusée); '; end;

  update public.profiles set display_name = 'Ulysse M.' where id = u;
  get diagnostics rws = row_count;
  res := res || format('T113 modif de son nom : %s ligne => %s; ', rws, case when rws=1 then ok else ko end);

  select count(*) into n from public.profiles where id = adm;
  res := res || format('T114 lecture du profil d''un autre : %s (attendu 0) => %s; ', n, case when n=0 then ok else ko end);

  begin
    perform * from public.admin_list_users();
    res := res || 'T115 KO (liste admin accessible à un user); ';
  exception when insufficient_privilege then res := res || 'T115 OK (liste admin refusée à un user); '; end;

  begin
    insert into public.events (name,start_date,end_date,country,city,created_by)
      values ('Tournoi actif','2027-05-01','2027-05-02','FR','Lyon',u);
    res := res || 'Contrôle : un actif peut créer un événement OK; ';
  exception when others then res := res || 'Contrôle KO : un actif ne peut pas créer d''événement; '; end;

  -- ===== en tant qu'admin =====
  perform set_config('request.jwt.claims', json_build_object('sub',adm,'role','authenticated')::text, true);

  select count(*), count(email) into n, n2 from public.admin_list_users();
  res := res || format('T121 liste admin : %s lignes, %s e-mails => %s; ', n, n2, case when n>=3 and n2=n then ok else ko end);

  begin
    perform public.admin_set_user(adm, 'user', null);
    res := res || 'T117 KO (auto-modification acceptée); ';
  exception when insufficient_privilege then
    res := res || format('T117 auto-modification refusée (%s) => %s; ', sqlerrm, case when sqlerrm='cannot_modify_self' then ok else ko end);
  end;

  select * into r from public.admin_set_user(u, 'moderator', 'suspended');
  res := res || format('T116a retour : role=%s status=%s => %s; ', r.role, r.status, case when r.role='moderator' and r.status='suspended' then ok else ko end);

  reset role;
  select banned_until into bu from auth.users where id = u;
  select count(*) into n from auth.sessions where user_id = u;
  res := res || format('T116b banned_until posé=%s, sessions restantes=%s => %s; ', bu > now() + interval '50 years', n, case when bu > now() + interval '50 years' and n=0 then ok else ko end);

  -- ===== u est maintenant suspendu =====
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub',u,'role','authenticated')::text, true);

  begin
    insert into public.events (name,start_date,end_date,country,city,created_by)
      values ('Tournoi suspendu','2027-05-01','2027-05-02','FR','Lyon',u);
    res := res || 'T120 KO (suspendu a créé un événement); ';
  exception when insufficient_privilege then res := res || 'T120 OK (suspendu : événement refusé); '; end;

  update public.profiles set display_name = 'Piraté' where id = u;
  get diagnostics rws = row_count;
  res := res || format('T122 suspendu modifie son profil : %s ligne (attendu 0) => %s; ', rws, case when rws=0 then ok else ko end);

  -- ===== réactivation =====
  perform set_config('request.jwt.claims', json_build_object('sub',adm,'role','authenticated')::text, true);
  select * into r from public.admin_set_user(u, null, 'active');
  reset role;
  select banned_until into bu from auth.users where id = u;
  res := res || format('T123 réactivation : status=%s, banned_until=%s => %s; ', r.status, coalesce(bu::text,'null'), case when r.status='active' and bu is null then ok else ko end);

  -- ===== suppression =====
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub',adm,'role','authenticated')::text, true);
  perform public.admin_delete_user(v);
  reset role;
  select count(*) into n from public.profiles where id = v;
  select count(*) into n2 from auth.users where id = v;
  res := res || format('T118 suppression : profil=%s, compte=%s (attendu 0/0) => %s; ', n, n2, case when n=0 and n2=0 then ok else ko end);

  -- ===== anonyme =====
  set local role anon;
  begin
    perform count(*) from public.profiles;
    res := res || 'T119a KO (anonyme lit profiles); ';
  exception when insufficient_privilege then res := res || 'T119a OK (anonyme : profiles refusé); '; end;
  begin
    perform * from public.admin_list_users();
    res := res || 'T119b KO (anonyme appelle la fonction admin); ';
  exception when insufficient_privilege then res := res || 'T119b OK (anonyme : fonction admin refusée)'; end;

  raise exception 'RESULTATS: %', res;  -- annule toute la transaction
end $$;
