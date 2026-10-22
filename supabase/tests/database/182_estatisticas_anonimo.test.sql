-- Fase 6C (ADR-046): anônimo lê panorama e mapa de atividade só quando a seção
-- "Estatísticas" do dono é PUBLIC, e só sobre o que é público.

begin;

select plan(11);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local');

insert into public.games (id, title) values
  ('01920000-0000-7000-8000-0000000002c1', 'Jogo Público'),
  ('01920000-0000-7000-8000-0000000002c2', 'Jogo Privado');

insert into public.user_games (id, user_id, game_id, status, visibility) values
  ('01920000-0000-7000-8000-00000002a001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   '01920000-0000-7000-8000-0000000002c1', 'PLAYING', 'PUBLIC'),
  ('01920000-0000-7000-8000-00000002a002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   '01920000-0000-7000-8000-0000000002c2', 'PLAYING', 'PRIVATE');

insert into public.game_sessions (id, user_id, user_game_id, local_date, tz, duration_seconds) values
  ('01920000-0000-7000-8000-00000002d001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   '01920000-0000-7000-8000-00000002a001', '2025-03-10', 'America/Sao_Paulo', 3600),
  ('01920000-0000-7000-8000-00000002d002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   '01920000-0000-7000-8000-00000002a002', '2025-03-11', 'America/Sao_Paulo', 7200);

-- A biblioteca é pública; só a seção "Estatísticas" muda entre os casos.
update public.user_settings set library_visibility = 'PUBLIC', stats_visibility = 'PRIVATE'
where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

set local role anon;
set local request.jwt.claims to '{"role": "anon"}';

select throws_ok(
  $$ select public.stats_overview('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') $$,
  '42501', null, 'PRIVATE: anônimo não lê o panorama'
);
select throws_ok(
  $$ select public.activity_heatmap(2025, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') $$,
  '42501', null, 'PRIVATE: anônimo não lê o mapa de atividade'
);

reset role;
update public.user_settings set stats_visibility = 'FRIENDS'
where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
set local role anon;
set local request.jwt.claims to '{"role": "anon"}';

select throws_ok(
  $$ select public.stats_overview('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') $$,
  '42501', null, 'FRIENDS: anônimo não é amigo de ninguém'
);
select throws_ok(
  $$ select public.activity_heatmap(2025, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') $$,
  '42501', null, 'FRIENDS: nem o mapa de atividade'
);

reset role;
update public.user_settings set stats_visibility = 'PUBLIC'
where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
set local role anon;
set local request.jwt.claims to '{"role": "anon"}';

select is(
  (public.stats_overview('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') -> 'library' ->> 'total')::int, 1,
  'PUBLIC: anônimo conta só o jogo público'
);
select is(
  (public.stats_overview('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '2025-01-01', '2025-12-31')
    -> 'playtime' ->> 'sessions_seconds')::int, 3600,
  'PUBLIC: e só o tempo das sessões de jogos públicos'
);
select is(
  (public.activity_heatmap(2025, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') ->> 'active_days')::int, 1,
  'PUBLIC: mapa de atividade só com o dia do jogo público'
);
select throws_ok(
  $$ select public.stats_overview() $$,
  '42501', null, 'anônimo sem p_user_id: não há "minhas" estatísticas'
);
select throws_ok(
  $$ select public.year_recap(2025, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') $$,
  '42501', null, 'resumo do ano segue só para quem tem conta'
);
select throws_ok(
  $$ select public.journey_milestones('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') $$,
  '42501', null, 'marcos seguem só para quem tem conta'
);
select throws_ok(
  $$ select public.stats_rankings('top_games_by_time', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') $$,
  '42501', null, 'rankings seguem só para quem tem conta'
);

select * from finish();
rollback;
