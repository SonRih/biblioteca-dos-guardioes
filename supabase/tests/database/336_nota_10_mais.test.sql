-- Fase 14.6G (ADR-085): nota 10+ (selo "obra-prima") sem abrir a escala de 1 a 10.

begin;

select plan(10);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');
insert into public.games (id, title) values
  ('01920000-0000-7000-8000-000000336001', 'Mafia: Definitive Edition'),
  ('01920000-0000-7000-8000-000000336002', 'Cyberpunk 2077'),
  ('01920000-0000-7000-8000-000000336003', 'Skyrim');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select public.add_to_library('01920000-0000-7000-8000-00000336a001', '01920000-0000-7000-8000-000000336001');
select public.add_to_library('01920000-0000-7000-8000-00000336a003', '01920000-0000-7000-8000-000000336003');

-- Pelo app: 10 + selo.
update public.user_games set rating = 10, masterpiece = true where id = '01920000-0000-7000-8000-00000336a001';
select is((select masterpiece from public.my_library() where title = 'Mafia: Definitive Edition'), true,
  'nota 10 com o selo 10+ aparece em my_library');
update public.user_games set rating = 9 where id = '01920000-0000-7000-8000-00000336a001';
select is((select masterpiece from public.user_games where id = '01920000-0000-7000-8000-00000336a001'), false,
  'mudar a nota para 9 tira o selo');
update public.user_games set rating = 8, masterpiece = true where id = '01920000-0000-7000-8000-00000336a001';
select is((select masterpiece from public.user_games where id = '01920000-0000-7000-8000-00000336a001'), false,
  'selo com nota diferente de 10 não fica');

-- Escrita offline (sync_update_user_game) aceita o selo.
select is(
  (public.sync_update_user_game('01920000-0000-7000-8000-00000336a001', null, '{}'::jsonb,
    '{"rating": 10, "masterpiece": true}'::jsonb) ->> 'result'),
  'APPLIED', 'sincronização aceita o selo');
select is((select masterpiece from public.user_games where id = '01920000-0000-7000-8000-00000336a001'), true,
  'e grava');

-- Planilha com 11: conclusão com 10, jogo novo com 10 e o selo.
select public.import_completions('[
  {"line":2,"title":"Cyberpunk 2077","date_on":"2024-01-10","precision":"DAY","rating":11,"game_id":"01920000-0000-7000-8000-000000336002"}
]'::jsonb, true, '01920000-0000-7000-8000-00000336e001');
select results_eq(
  $$ select ug.rating, ug.masterpiece, c.rating from public.user_games ug
     join public.game_completions c on c.user_game_id = ug.id
     where ug.game_id = '01920000-0000-7000-8000-000000336002' $$,
  $$ values (10.0::numeric, true, 10.0::numeric) $$,
  'planilha: 11 vira conclusão 10 e jogo 10+'
);

-- Jogo que já tem nota própria diferente: a conclusão entra com 10, o jogo segue como estava.
update public.user_games set rating = 8 where id = '01920000-0000-7000-8000-00000336a003';
select public.import_completions('[
  {"line":3,"title":"Skyrim","date_on":"2015-05-01","precision":"DAY","rating":11}
]'::jsonb, true, '01920000-0000-7000-8000-00000336e002');
select results_eq(
  $$ select rating, masterpiece from public.user_games where id = '01920000-0000-7000-8000-00000336a003' $$,
  $$ values (8.0::numeric, false) $$,
  'nota própria diferente de 10 não é trocada nem ganha selo'
);

select throws_ok(
  $$ select public.import_completions('[{"line":4,"title":"X","precision":"UNKNOWN","rating":12}]'::jsonb, false) $$,
  '22023', null, 'acima de 11 continua recusado'
);

-- Isolamento: B não mexe no selo de A.
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is_empty(
  $$ update public.user_games set masterpiece = false where id = '01920000-0000-7000-8000-00000336a001' returning id $$,
  'B não tira o selo de A'
);
select throws_ok(
  $$ select public.sync_update_user_game('01920000-0000-7000-8000-00000336a001', null, '{}'::jsonb, '{"masterpiece": false}'::jsonb) $$,
  'P0002', null, 'nem pela sincronização'
);

select * from finish();
rollback;
