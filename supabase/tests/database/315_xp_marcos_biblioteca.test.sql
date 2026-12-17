-- Fase 13C: XP por marcos de tamanho da biblioteca (ADR-066).

begin;

select plan(19);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local'),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'c@teste.local');

insert into public.games (id, title)
select private.uuid_generate_v7(), 'Jogo ' || n from generate_series(1, 30) as n;

create function pg_temp.add_games(p_user uuid, p_origin public.data_origin, p_from integer, p_to integer)
returns void language sql as $$
  insert into public.user_games (id, user_id, game_id, status, origin)
  select private.uuid_generate_v7(), p_user, g.id, 'BACKLOG', p_origin
  from (
    select id, row_number() over (order by title) as n from public.games
  ) g where g.n between p_from and p_to
$$;

create function pg_temp.milestones(p_user uuid) returns text language sql as $$
  select coalesce(string_agg(amount::text, ',' order by amount), '-')
  from public.xp_events where user_id = p_user and rule_key = 'LIBRARY_MILESTONE'
$$;

select is((select count(*)::integer from public.library_milestones), 9, 'nove marcos cadastrados');

-- Marco dos 10 jogos ---------------------------------------------------------------------------

select pg_temp.add_games('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'MANUAL', 1, 9);
select is(pg_temp.milestones('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), '-', '9 jogos: ainda sem marco');

select pg_temp.add_games('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'MANUAL', 10, 10);
select is(pg_temp.milestones('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), '10', '10 jogos: marco de 10 XP');
select is(
  (select source_type from public.xp_events where rule_key = 'LIBRARY_MILESTONE'),
  'library', 'a fonte do marco é a biblioteca'
);

-- Por jogo continua igual: 10 jogos × 10 XP + o marco.
select is(
  (select sum(amount)::integer from public.xp_events where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  110, 'XP por jogo adicionado segue valendo (10 × 10) mais o marco (10)'
);

-- Idempotência e lixeira ------------------------------------------------------------------------

update public.user_games set deleted_at = now()
where id = (select id from public.user_games where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' order by id limit 1);
select is(pg_temp.milestones('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), '10', 'biblioteca que encolhe não perde o marco');
update public.user_games set deleted_at = null where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
select is(pg_temp.milestones('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), '10', 'voltar da lixeira não credita de novo');
select pg_temp.add_games('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'MANUAL', 11, 11);
select is(pg_temp.milestones('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), '10', 'passar do marco não repete');

-- Marco dos 25 ----------------------------------------------------------------------------------

select pg_temp.add_games('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'MANUAL', 12, 25);
select is(pg_temp.milestones('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), '10,20', '25 jogos: mais 20 XP');

-- Importação: conta para o tamanho, mas não rende XP por item -------------------------------------------

select pg_temp.add_games('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'IMPORT', 1, 10);
select is(pg_temp.milestones('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'), '10', 'importar 10 jogos cruza o marco de 10');
select is(
  (select count(*)::integer from public.xp_events
   where user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' and rule_key <> 'LIBRARY_MILESTONE'),
  0, 'nenhum XP por item importado'
);

-- Reconstrução e retroatividade --------------------------------------------------------------------

select private.rebuild_xp('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
select is(pg_temp.milestones('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), '10,20', 'rebuild_xp refaz os marcos');
select is(
  (select total_xp from public.user_levels where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  (select sum(amount)::integer from public.xp_events where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  'cache = soma do ledger'
);

-- Biblioteca que já existia antes dos marcos (gatilho desligado só aqui): o retroativo credita uma vez.
set constraints all immediate;
alter table public.user_games disable trigger user_games_xp_library;
select pg_temp.add_games('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'MANUAL', 1, 10);
set constraints all immediate;
alter table public.user_games enable trigger user_games_xp_library;
select is(pg_temp.milestones('cccccccc-cccc-4ccc-8ccc-cccccccccccc'), '-', 'sem o gatilho, nada creditado ainda');
select private.xp_library_milestones('cccccccc-cccc-4ccc-8ccc-cccccccccccc');
select is(pg_temp.milestones('cccccccc-cccc-4ccc-8ccc-cccccccccccc'), '10', 'o crédito retroativo vale uma vez');
select private.xp_library_milestones('cccccccc-cccc-4ccc-8ccc-cccccccccccc');
select is(pg_temp.milestones('cccccccc-cccc-4ccc-8ccc-cccccccccccc'), '10', 'repetir não duplica');

-- O cliente não escolhe o valor ----------------------------------------------------------------------

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select throws_ok(
  $$ select private.grant_xp('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'LIBRARY_MILESTONE', 'library', gen_random_uuid(), now(), 9999) $$,
  '42501', null, 'cliente não chama grant_xp com valor próprio'
);
select throws_ok(
  $$ update public.library_milestones set amount = 9999 $$,
  '42501', null, 'cliente não altera os marcos'
);
select is(
  (select label from public.xp_history(50) where rule_key = 'LIBRARY_MILESTONE' order by amount desc limit 1),
  'Sua biblioteca chegou a 25 jogos',
  'o histórico diz "Sua biblioteca chegou a 25 jogos"'
);

select * from finish();
rollback;
