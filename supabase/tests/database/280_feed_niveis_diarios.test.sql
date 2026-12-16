-- Fase 9.1A (ADR-057, emenda): LEVEL_UP agrupado por dia local, com o maior nível
-- do dia; reações e comentários preservados; junção dos duplicados antigos idempotente.

begin;

select plan(14);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local'),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'c@teste.local');
insert into public.friendships (requester_id, addressee_id, status) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'ACCEPTED'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'ACCEPTED');
update public.user_settings set achievements_visibility = 'FRIENDS'
where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
delete from public.activities;
delete from public.user_level_ups where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

create function pg_temp.level_up(p_level integer) returns void language sql as $$
  with e as (
    insert into public.xp_events (user_id, rule_key, source_type, source_id, amount, local_date)
    select 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', (select rule_key from public.xp_rules limit 1), 'user_game',
           private.uuid_generate_v7(), 1, private.local_date('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', now())
    returning id)
  insert into public.user_level_ups (user_id, level, xp_event_id)
  select 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', p_level, id from e;
$$;

-- Três subidas no mesmo dia: uma atividade, com o maior nível ----------------------------------

select pg_temp.level_up(2);
select is((select count(*)::integer from public.activities where type = 'LEVEL_UP'), 1, 'a primeira subida gera uma atividade');

set local role authenticated;
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select lives_ok(
  $$ select public.react_activity((select id from public.activities where type = 'LEVEL_UP'), true) $$,
  'B curte a atividade do dia'
);
select lives_ok(
  $$ select public.add_comment((select id from public.activities where type = 'LEVEL_UP'), 'Boa!') $$,
  'B comenta'
);
reset role;
select pg_temp.level_up(3);
select pg_temp.level_up(4);
select results_eq(
  $$ select count(*)::integer, max((payload ->> 'level')::integer) from public.activities where type = 'LEVEL_UP' $$,
  $$ values (1, 4) $$,
  'três subidas no dia viram uma atividade com o maior nível'
);
select is(
  (select count(*)::integer from public.reactions r join public.activities a on a.id = r.activity_id where a.type = 'LEVEL_UP'),
  1, 'a reação continua na atividade atualizada'
);
select is(
  (select count(*)::integer from public.comments c join public.activities a on a.id = c.activity_id where a.type = 'LEVEL_UP'),
  1, 'e o comentário também'
);
select is((select count(*)::integer from public.activities where type = 'LEVEL_UP'), 1, 'idempotente');

-- Dia diferente: outra atividade -----------------------------------------------------------------

update public.activities set aggregate_key = to_char(private.local_date('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', now()) - 1, 'YYYY-MM-DD'), occurred_at = now() - interval '1 day'
where type = 'LEVEL_UP';
select pg_temp.level_up(5);
select is(
  (select count(*)::integer from public.activities where type = 'LEVEL_UP'), 2,
  'dias diferentes geram atividades diferentes'
);

-- Visibilidade segue a seção de medalhas ----------------------------------------------------------------

set local role authenticated;
set local request.jwt.claims to '{"sub": "cccccccc-cccc-4ccc-8ccc-cccccccccccc", "role": "authenticated"}';
select is((select count(*)::integer from public.feed('FRIENDS') where type = 'LEVEL_UP'), 2, 'amigo vê os dois dias');
reset role;
update public.user_settings set achievements_visibility = 'PRIVATE' where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
set local role authenticated;
select is((select count(*)::integer from public.feed('FRIENDS') where type = 'LEVEL_UP'), 0, 'rebaixar a seção esconde');
reset role;

-- Junção dos duplicados antigos (um card por nível) ---------------------------------------------------------

delete from public.activities;
insert into public.activities (id, user_id, type, source_type, source_id, payload, occurred_at) values
  ('01920000-0000-7000-8000-00000028a001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'LEVEL_UP', 'level_up',
   '01920000-0000-7000-8000-00000028f001', '{"level": 2}', '2026-12-10 15:00+00'),
  ('01920000-0000-7000-8000-00000028a002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'LEVEL_UP', 'level_up',
   '01920000-0000-7000-8000-00000028f002', '{"level": 3}', '2026-12-10 16:00+00'),
  ('01920000-0000-7000-8000-00000028a003', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'LEVEL_UP', 'level_up',
   '01920000-0000-7000-8000-00000028f003', '{"level": 6}', '2026-12-11 15:00+00');
insert into public.reactions (activity_id, user_id) values
  ('01920000-0000-7000-8000-00000028a001', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'),
  ('01920000-0000-7000-8000-00000028a002', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'),
  ('01920000-0000-7000-8000-00000028a001', 'cccccccc-cccc-4ccc-8ccc-cccccccccccc');
insert into public.comments (activity_id, author_id, body) values
  ('01920000-0000-7000-8000-00000028a001', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'no nível 2');
select private.merge_level_up_activities();
select results_eq(
  $$ select (payload ->> 'level')::integer from public.activities where type = 'LEVEL_UP' order by 1 $$,
  $$ values (3), (6) $$, 'a junção deixa uma por dia, com o maior nível'
);
select is(
  (select count(*)::integer from public.reactions r join public.activities a on a.id = r.activity_id
   where a.payload ->> 'level' = '3'), 2,
  'as reações de todas passam para a que ficou, sem repetir a mesma pessoa'
);
select is(
  (select count(*)::integer from public.comments c join public.activities a on a.id = c.activity_id
   where a.payload ->> 'level' = '3'), 1,
  'o comentário acompanha'
);
select private.merge_level_up_activities();
select is((select count(*)::integer from public.activities where type = 'LEVEL_UP'), 2, 'reprocessar é idempotente');

select * from finish();
rollback;
