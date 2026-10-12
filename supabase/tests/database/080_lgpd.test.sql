-- Dados e LGPD (Fase 2C; doc 04 §7, ADR-019).

begin;

select plan(32);

insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local', '{"username": "alice"}'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local', '{"username": "bruno"}');
insert into public.games (id, title) values ('01920000-0000-7000-8000-0000000000c1', 'Hades');

insert into public.user_games (id, user_id, game_id) values
  ('01920000-0000-7000-8000-00000000a001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-0000000000c1'),
  ('01920000-0000-7000-8000-00000000b001', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '01920000-0000-7000-8000-0000000000c1');
insert into public.game_completions (id, user_id, user_game_id, date_precision) values
  ('01920000-0000-7000-8000-00000000b002', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '01920000-0000-7000-8000-00000000b001', 'UNKNOWN');
-- A marcado (como usuário cadastrado) na conclusão de B.
insert into public.completion_participants (id, user_id, completion_id, kind, participant_user_id, invite_status) values
  ('01920000-0000-7000-8000-00000000b003', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '01920000-0000-7000-8000-00000000b002',
   'USER', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'ACCEPTED');
insert into storage.objects (bucket_id, name, owner_id, metadata) values
  ('avatars', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/avatar/rosto.webp', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   '{"size": 1000, "mimetype": "image/webp"}'),
  ('avatars', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/avatar/rosto.webp', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
   '{"size": 1000, "mimetype": "image/webp"}');
insert into public.data_requests (id, user_id, type, status, completed_at, export_path) values
  ('01920000-0000-7000-8000-00000000a0d1', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'EXPORT', 'DONE', now() - interval '2 days',
   'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/01920000-0000-7000-8000-00000000a0d1.zip'),
  ('01920000-0000-7000-8000-00000000b0d1', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'EXPORT', 'DONE', now(),
   'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/01920000-0000-7000-8000-00000000b0d1.zip');

-- Cobertura do registro (ADR-019) ------------------------------------------------------------

-- Toda tabela de public com coluna de dono (user_id/owner_user_id) ou FK para
-- profiles/auth.users precisa estar no registro de dados pessoais.
select is_empty(
  $$ select distinct c.relname::text
     from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind = 'r'
       and (
         exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
                 and a.attname in ('user_id', 'owner_user_id'))
         or exists (select 1 from pg_constraint k where k.conrelid = c.oid and k.contype = 'f'
                    and k.confrelid in ('public.profiles'::regclass, 'auth.users'::regclass))
       )
     except
     select table_name from private.personal_data_registry $$,
  'toda tabela com dado pessoal está no registro (export e exclusão)'
);
select is_empty(
  $$ select r.table_name from private.personal_data_registry r
     where not exists (
       select 1 from information_schema.columns c
       where c.table_schema = 'public' and c.table_name = r.table_name and c.column_name = r.owner_column
     ) $$,
  'toda entrada do registro aponta para tabela e coluna existentes'
);

-- data_requests: A×B e anônimo ------------------------------------------------------------------

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select results_eq(
  'select id from public.data_requests',
  $$ values ('01920000-0000-7000-8000-00000000a0d1'::uuid) $$,
  'A só vê os próprios pedidos'
);
select throws_ok(
  $$ insert into public.data_requests (user_id, type) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'EXPORT') $$,
  '42501', null, 'cliente não cria pedido direto (só a Edge Function)'
);
select throws_ok($$ update public.data_requests set status = 'FAILED' $$, '42501', null, 'cliente não altera pedido');
select throws_ok($$ delete from public.data_requests $$, '42501', null, 'cliente não apaga pedido');
select throws_ok(
  $$ select public.export_user_data('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb') $$,
  '42501', null, 'cliente não chama a exportação direto'
);
select throws_ok(
  $$ select public.prepare_account_deletion('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb') $$,
  '42501', null, 'cliente não chama a preparação da exclusão'
);
select throws_ok($$ select public.purge_expired_trash() $$, '42501', null, 'cliente não dispara o expurgo');
select throws_ok($$ select * from public.list_expired_exports() $$, '42501', null, 'cliente não lista exportações vencidas');

set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is(
  (select count(*) from public.data_requests where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  0::bigint, 'B não vê pedidos de A'
);

set local role anon;
set local request.jwt.claims to '{"role": "anon"}';
select throws_ok('select * from public.data_requests', '42501', null, 'anônimo não lê pedidos');
select throws_ok('select * from public.list_trash()', '42501', null, 'anônimo não lista lixeira');

-- Exportação (service role) ------------------------------------------------------------------------

set local role service_role;

create temporary table _export as
select public.export_user_data('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') as doc;

select is((select doc -> 'account' ->> 'email' from _export), 'a@teste.local', 'export traz a conta');
select is(
  (select jsonb_array_length(doc -> 'tables' -> 'user_games') from _export), 1,
  'export traz a biblioteca do usuário'
);
select is(
  (select doc -> 'tables' -> 'profiles' -> 0 ->> 'username' from _export), 'alice', 'export traz o perfil'
);
select ok(
  (select doc::text not like '%bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb%' from _export),
  'export de A não contém nenhum dado de B'
);
select is(
  (select doc -> 'storage_files' -> 0 ->> 'path' from _export),
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/avatar/rosto.webp',
  'export lista os arquivos do Storage do usuário'
);
-- O registro é privado: a comparação roda como dono do banco.
reset role;
select ok(
  (select (select array_agg(k order by k) from jsonb_object_keys(doc -> 'tables') k)
     = (select array_agg(table_name order by table_name) from private.personal_data_registry where in_export)
   from _export),
  'export cobre todas as tabelas do registro'
);
set local role service_role;
select throws_ok(
  $$ select public.export_user_data('cccccccc-cccc-4ccc-8ccc-cccccccccccc') $$,
  'P0002', null, 'usuário inexistente'
);

-- Exclusão de conta: passo 1 (ADR-019) ---------------------------------------------------------

select is(public.prepare_account_deletion('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 1, 'uma participação anonimizada');
select results_eq(
  $$ select kind::text, participant_user_id, display_name from public.completion_participants
     where id = '01920000-0000-7000-8000-00000000b003' $$,
  $$ values ('REMOVED'::text, null::uuid, null::text) $$,
  'participação de A na conclusão de B vira "Jogador removido"'
);
-- Na aplicação, quem apaga o usuário é o Auth (admin API), não a service role por SQL.
reset role;
select lives_ok(
  $$ delete from auth.users where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' $$,
  'depois da anonimização, a conta sai em cascata'
);
set local role service_role;
select is(
  (select count(*) from public.game_completions where id = '01920000-0000-7000-8000-00000000b002'),
  1::bigint, 'a conclusão de B continua'
);
select is(
  (select count(*) from public.data_requests where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  1::bigint, 'pedidos de A sobrevivem (prova de atendimento, sem FK)'
);

-- Expurgo ----------------------------------------------------------------------------------------

insert into public.captures (id, user_id, user_game_id, mime_type, size_bytes, date_precision) values
  ('01920000-0000-7000-8000-00000000b004', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '01920000-0000-7000-8000-00000000b001', 'image/png', 10, 'UNKNOWN'),
  ('01920000-0000-7000-8000-00000000b005', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '01920000-0000-7000-8000-00000000b001', 'image/png', 10, 'UNKNOWN');
update public.captures set deleted_at = now() - interval '31 days', deleted_batch_id = '01920000-0000-7000-8000-00000000b0e1'
where id = '01920000-0000-7000-8000-00000000b004';
update public.captures set deleted_at = now() - interval '29 days', deleted_batch_id = '01920000-0000-7000-8000-00000000b0e2'
where id = '01920000-0000-7000-8000-00000000b005';

select results_eq(
  'select bucket, path from public.list_expired_trash_objects()',
  $$ values ('captures'::text, 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/captures/01920000-0000-7000-8000-00000000b004.png'::text) $$,
  'lista só os arquivos vencidos (mais de 30 dias)'
);
select is(public.purge_expired_trash(), 1, 'expurgo apaga só o vencido');
select is(
  (select count(*) from public.captures where id = '01920000-0000-7000-8000-00000000b005'), 1::bigint,
  'item com menos de 30 dias continua na lixeira'
);
select results_eq(
  'select request_id from public.list_expired_exports()',
  $$ values ('01920000-0000-7000-8000-00000000a0d1'::uuid) $$,
  'exportação com mais de 24 h está vencida'
);

-- Lixeira (UI) -------------------------------------------------------------------------------------

set local role authenticated;
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select results_eq(
  'select batch_id, entity, game_title, item_count from public.list_trash()',
  $$ values ('01920000-0000-7000-8000-00000000b0e2'::uuid, 'capture'::text, 'Hades'::text, 1) $$,
  'lixeira lista o lote do dono, com o jogo'
);

-- Agendamento ---------------------------------------------------------------------------------------

reset role;
select is(
  (select schedule from cron.job where jobname = 'purge-trash-daily'), '15 3 * * *',
  'expurgo agendado diariamente'
);
select lives_ok($$ select private.invoke_purge_trash() $$, 'sem segredos no Vault, o job não faz nada (e não falha)');

select * from finish();

rollback;
