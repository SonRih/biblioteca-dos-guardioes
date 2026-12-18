-- Fase 7C (ADR-049): estante do Hall por ano (série anual com co-op) e Hall
-- no perfil público, que lê só as conclusões que a RLS libera para quem olha.

begin;

select plan(6);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');

insert into public.games (id, title) values
  ('01920000-0000-7000-8000-0000000003c1', 'Zerado Público'),
  ('01920000-0000-7000-8000-0000000003c2', 'Zerado Privado');

insert into public.user_games (id, user_id, game_id, status, visibility) values
  ('01920000-0000-7000-8000-00000003a001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   '01920000-0000-7000-8000-0000000003c1', 'COMPLETED', 'PUBLIC'),
  ('01920000-0000-7000-8000-00000003a002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   '01920000-0000-7000-8000-0000000003c2', 'COMPLETED', 'PUBLIC');

insert into public.game_completions
  (id, user_id, user_game_id, completed_on, date_precision, kind, mode, visibility) values
  ('01920000-0000-7000-8000-00000003b001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   '01920000-0000-7000-8000-00000003a001', '2025-02-10', 'DAY', 'MAIN', 'SOLO', 'PUBLIC'),
  ('01920000-0000-7000-8000-00000003b002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   '01920000-0000-7000-8000-00000003a001', '2025-08-01', 'MONTH', 'FULL', 'COOP_ONLINE', 'PUBLIC'),
  ('01920000-0000-7000-8000-00000003b003', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   '01920000-0000-7000-8000-00000003a002', '2025-01-01', 'YEAR', 'MAIN', 'COOP_LOCAL', 'PRIVATE');

update public.user_settings set library_visibility = 'PUBLIC'
where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

-- Dono: a série anual traz zerados, replays e co-op do ano (precisão YEAR entra).
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select is(
  (select jsonb_agg(e - 'duration_seconds' - 'with_duration') from jsonb_array_elements(public.stats_completions('year') -> 'series') e),
  '[{"start": "2025-01-01", "total": 3, "first": 2, "replays": 1, "coop": 2}]'::jsonb,
  'estante: 2025 com 3 conclusões, 2 primeiras, 1 replay e 2 em co-op'
);

-- Outro usuário: só as conclusões PUBLIC de A, nunca a PRIVATE.
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';

select results_eq(
  $$ select id from public.game_completions
     where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' order by id $$,
  $$ values ('01920000-0000-7000-8000-00000003b001'::uuid), ('01920000-0000-7000-8000-00000003b002'::uuid) $$,
  'B lê só as conclusões públicas de A'
);
select throws_ok(
  $$ select public.stats_completions('year', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') $$,
  '42501', null, 'B não lê a estante de A (seção Estatísticas privada)'
);

-- Anônimo: o mesmo recorte público.
reset role;
set local role anon;
set local request.jwt.claims to '{"role": "anon"}';

select is(
  (select count(*)::int from public.game_completions
   where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  2, 'anônimo lê só as conclusões públicas'
);

-- Biblioteca privada: a visibilidade efetiva é a mais restritiva da cadeia.
reset role;
update public.user_settings set library_visibility = 'PRIVATE'
where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
set local role anon;
set local request.jwt.claims to '{"role": "anon"}';

select is(
  (select count(*)::int from public.game_completions
   where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  0, 'biblioteca privada esconde todas as conclusões do anônimo'
);

-- Lixeira: conclusão apagada some do Hall público.
reset role;
update public.user_settings set library_visibility = 'PUBLIC'
where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
update public.game_completions set deleted_at = now()
where id = '01920000-0000-7000-8000-00000003b002';
set local role anon;
set local request.jwt.claims to '{"role": "anon"}';

select is(
  (select count(*)::int from public.game_completions
   where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  1, 'conclusão na lixeira não aparece para o anônimo'
);

select * from finish();
rollback;
