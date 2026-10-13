-- Fase 4B: my_library, playtime_breakdown (ADR-016) e set_featured.

begin;

select plan(19);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');
insert into public.games (id, title) values
  ('01920000-0000-7000-8000-0000000000c1', 'Just Cause 3'),
  ('01920000-0000-7000-8000-0000000000c2', 'Borderlands 2'),
  ('01920000-0000-7000-8000-0000000000c3', 'The Division 2');
insert into public.game_genres (game_id, genre_id, is_primary)
select '01920000-0000-7000-8000-0000000000c1', id, true from public.genres where slug = 'shooter';

insert into public.user_games (id, user_id, game_id, status, hold_reason) values
  ('01920000-0000-7000-8000-00000000a001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-0000000000c1', 'PLAYING', null),
  ('01920000-0000-7000-8000-00000000a002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-0000000000c2', 'ON_HOLD', 'WAITING_GROUP'),
  ('01920000-0000-7000-8000-00000000a003', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-0000000000c3', 'BACKLOG', null),
  ('01920000-0000-7000-8000-00000000b001', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '01920000-0000-7000-8000-0000000000c1', 'BACKLOG', null);

-- Just Cause 3: Steam 20 h + Epic 10 h (+ Playnite 25 h, agregadora) + 1 h de sessões.
insert into public.playtime_snapshots (id, user_id, user_game_id, source, total_seconds, as_of) values
  ('01920000-0000-7000-8000-00000000f001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000000a001', 'STEAM', 36000, now() - interval '3 days'),
  ('01920000-0000-7000-8000-00000000f002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000000a001', 'STEAM', 72000, now() - interval '1 day'),
  ('01920000-0000-7000-8000-00000000f003', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000000a001', 'EPIC', 36000, now()),
  ('01920000-0000-7000-8000-00000000f004', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000000a001', 'PLAYNITE', 90000, now());
insert into public.game_sessions (id, user_id, user_game_id, duration_seconds) values
  ('01920000-0000-7000-8000-00000000f005', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000000a001', 3600);

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

-- Tempo por fonte -------------------------------------------------------------------------------

select results_eq(
  $$ select source, total_seconds, included, auto_excluded
     from public.playtime_breakdown(array['01920000-0000-7000-8000-00000000a001'::uuid]) order by source $$,
  $$ values ('EPIC'::text, 36000::bigint, true, false),
            ('PLAYNITE'::text, 90000::bigint, false, true),
            ('SESSIONS'::text, 3600::bigint, true, false),
            ('STEAM'::text, 72000::bigint, true, false) $$,
  'último snapshot de cada fonte; agregadora fora por padrão; sessões somam'
);
select is(
  (select playtime_seconds from public.my_library() where title = 'Just Cause 3'),
  111600::bigint, 'total = Steam 20 h + Epic 10 h + sessões 1 h (31 h)'
);

update public.user_games set excluded_playtime_sources = '{EPIC}' where id = '01920000-0000-7000-8000-00000000a001';
select is(
  (select playtime_seconds from public.my_library() where title = 'Just Cause 3'),
  75600::bigint, 'desmarcar uma fonte tira ela do total'
);
update public.user_games set excluded_playtime_sources = '{}', forced_playtime_sources = '{PLAYNITE}'
where id = '01920000-0000-7000-8000-00000000a001';
select is(
  (select included from public.playtime_breakdown(array['01920000-0000-7000-8000-00000000a001'::uuid]) where source = 'PLAYNITE'),
  true, 'forçar a agregadora a inclui'
);
update public.user_games set forced_playtime_sources = '{}' where id = '01920000-0000-7000-8000-00000000a001';

-- Biblioteca --------------------------------------------------------------------------------------

select is((select count(*) from public.my_library()), 3::bigint, 'A vê os 3 jogos da sua biblioteca');
select results_eq(
  $$ select status::text, hold_reason::text from public.my_library() where title = 'Borderlands 2' $$,
  $$ values ('ON_HOLD'::text, 'WAITING_GROUP'::text) $$,
  'pausa com contexto vem na lista'
);
select is(
  (select cardinality(genre_ids) from public.my_library() where title = 'Just Cause 3'), 1,
  'gêneros do jogo'
);
select ok(
  (select last_activity_at is not null and last_session_on is not null from public.my_library() where title = 'Just Cause 3'),
  'última atividade e última sessão'
);

reset role;
update public.user_games set deleted_at = now(), deleted_batch_id = '01920000-0000-7000-8000-00000000e001'
where id = '01920000-0000-7000-8000-00000000a003';
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select is((select count(*) from public.my_library()), 2::bigint, 'itens na lixeira não aparecem');

-- Destaques ----------------------------------------------------------------------------------------

select lives_ok(
  $$ select public.set_featured('01920000-0000-7000-8000-00000000a001', 1::smallint) $$,
  'define o jogo principal'
);
select lives_ok(
  $$ select public.set_featured('01920000-0000-7000-8000-00000000a002', 1::smallint) $$,
  'outro jogo assume a posição principal'
);
select results_eq(
  $$ select title, featured_slot from public.my_library() order by title $$,
  $$ values ('Borderlands 2'::text, 1::smallint), ('Just Cause 3'::text, null::smallint) $$,
  'a troca libera a posição anterior (sem violar a unicidade)'
);
select lives_ok(
  $$ select public.set_featured('01920000-0000-7000-8000-00000000a001', 2::smallint) $$,
  'secundário'
);
select lives_ok(
  $$ select public.set_featured('01920000-0000-7000-8000-00000000a001', null) $$,
  'remove o destaque'
);
select throws_ok(
  $$ select public.set_featured('01920000-0000-7000-8000-00000000a001', 5::smallint) $$,
  '22023', null, 'posição fora de 1–4'
);
select throws_ok(
  $$ select public.set_featured('01920000-0000-7000-8000-00000000a003', 1::smallint) $$,
  'P0002', null, 'item na lixeira não vira destaque'
);

-- Isolamento ---------------------------------------------------------------------------------------

set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select results_eq(
  'select title from public.my_library()',
  $$ values ('Just Cause 3'::text) $$,
  'B só vê a própria biblioteca'
);
select throws_ok(
  $$ select public.set_featured('01920000-0000-7000-8000-00000000a001', 1::smallint) $$,
  'P0002', null, 'B não mexe no destaque de A'
);

set local role anon;
set local request.jwt.claims to '{"role": "anon"}';
select throws_ok('select * from public.my_library()', '42501', null, 'anônimo não lista biblioteca');

select * from finish();

rollback;
