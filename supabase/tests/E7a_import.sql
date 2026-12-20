-- Test d'intégration E7a (annulé à la fin). Exécuter avec un compte propriétaire.
begin;
insert into auth.users (id, instance_id, aud, role, email) values
  ('aaaaaaaa-0000-4000-8000-0000000e7a01', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'e7a-admin@test.local'),
  ('bbbbbbbb-1111-4000-8000-0000000e7a02', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'e7a-user@test.local');
update public.profiles set role = 'admin' where id = 'aaaaaaaa-0000-4000-8000-0000000e7a01';
insert into public.import_tokens values (encode(sha256(convert_to('secret-de-test','UTF8')),'hex'), 'test');
create temp table r (t text, ok boolean);
grant all on r to authenticated, anon;

-- T950 : un utilisateur ordinaire est refusé
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-1111-4000-8000-0000000e7a02","role":"authenticated"}', true);
do $$ begin
  begin perform public.import_events('[]'::jsonb); insert into r values ('T950', false);
  exception when insufficient_privilege then insert into r values ('T950', true); end;
end $$;
-- T951 : un mauvais secret est refusé (rôle anonyme)
reset role; set local role anon;
select set_config('request.jwt.claims', '', true);
do $$ begin
  begin perform public.import_events('[]'::jsonb, 'mauvais'); insert into r values ('T951', false);
  exception when insufficient_privilege then insert into r values ('T951', true); end;
end $$;
-- T952 : sans secret, refus
do $$ begin
  begin perform public.import_pending_refs(5); insert into r values ('T952', false);
  exception when insufficient_privilege then insert into r values ('T952', true); end;
end $$;
-- T953 : le bon secret insère (liste seule)
do $$ begin perform public.import_events('[{"source_ref":"90001","name":"Open de test","city":"LYON","start_date":"2027-01-10","end_date":"2027-01-10","cadence":"classic","website_url":"https://www.echecs.asso.fr/FicheTournoi.aspx?Ref=90001","has_details":false}]'::jsonb, 'secret-de-test'); end $$;
reset role;
insert into r select 'T953', count(*)=1 and min(status)='published' and min(country)='FR' and min(created_by::text)=(select id::text from public.profiles where role='admin' and status='active' order by created_at limit 1) from public.events where source_ref='90001';
-- T954 : la liste seule laisse les détails à récupérer
set local role anon;
insert into r select 'T954', count(*)=1 from public.import_pending_refs(10, 'secret-de-test') x where x.source_ref='90001';
-- T955 : les détails mettent à jour sans doublon
do $$ begin perform public.import_events('[{"source_ref":"90001","name":"Open de test","city":"LYON","start_date":"2027-01-10","end_date":"2027-01-12","description":"Annonce","address":"1 rue X","organizer":"Club Y","rounds":5,"time_control":"90 + 30","fee_senior":"20 €","has_details":true}]'::jsonb, 'secret-de-test'); end $$;
reset role;
insert into r select 'T955', count(*)=1 and min(end_date)='2027-01-12' and min(rounds)=5 and bool_and(details_fetched_at is not null) from public.events where source_ref='90001';
-- T956 : une liste seule ultérieure n'efface pas les détails
set local role anon;
do $$ begin perform public.import_events('[{"source_ref":"90001","name":"Open de test","city":"LYON","start_date":"2027-01-10","end_date":"2027-01-10","has_details":false}]'::jsonb, 'secret-de-test'); end $$;
reset role;
insert into r select 'T956', min(end_date)='2027-01-12' and min(organizer)='Club Y' and min(cadence)='classic' from public.events where source_ref='90001';
-- T957 : plus rien à compléter
set local role anon;
insert into r select 'T957', count(*)=0 from public.import_pending_refs(10, 'secret-de-test') x where x.source_ref='90001';
-- T958 : l'admin connecté peut importer
reset role; set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-4000-8000-0000000e7a01","role":"authenticated"}', true);
do $$ begin perform public.import_events('[{"source_ref":"90002","name":"Autre open","city":"NICE","start_date":"2027-02-01","has_details":false}]'::jsonb); end $$;
reset role;
insert into r select 'T958', created_by='aaaaaaaa-0000-4000-8000-0000000e7a01' and end_date='2027-02-01' from public.events where source_ref='90002';
-- T959 : un utilisateur ne peut pas insérer directement une ligne « source »
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-1111-4000-8000-0000000e7a02","role":"authenticated"}', true);
do $$ begin
  begin insert into public.events (name, start_date, end_date, country, city, status, created_by, source, source_ref)
    values ('Faux', '2027-01-01', '2027-01-01', 'FR', 'X', 'pending', 'bbbbbbbb-1111-4000-8000-0000000e7a02', 'ffe', '90003');
    insert into r values ('T959', false);
  exception when insufficient_privilege or check_violation then insert into r values ('T959', true); end;
end $$;
-- T960 : charge trop grande refusée
reset role; set local role anon;
do $$ declare big jsonb; begin
  select jsonb_agg(jsonb_build_object('source_ref', g::text, 'name', 'N'||g, 'city', 'V', 'start_date', '2027-03-01')) into big from generate_series(1,201) g;
  begin perform public.import_events(big, 'secret-de-test'); insert into r values ('T960', false);
  exception when invalid_parameter_value then insert into r values ('T960', true); end;
end $$;
reset role;
select t, ok from r order by t;
rollback;
