-- ADR-099 e ADR-100: vitrine do herói (título, sala e pose conferidos pelo servidor, só do dono) e
-- calendário de festas (Páscoa calculada, datas derivadas, baú do Carnaval).

begin;

select plan(26);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');
insert into public.games (id, title)
select ('01920000-0000-7000-8000-0000003480' || lpad(n::text, 2, '0'))::uuid, 'Jogo ' || n from generate_series(1, 8) n;
insert into public.user_games (id, user_id, game_id, status, visibility)
select ('01920000-0000-7000-8000-0000003481' || lpad(n::text, 2, '0'))::uuid, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  ('01920000-0000-7000-8000-0000003480' || lpad(n::text, 2, '0'))::uuid, 'PLAYING', 'PRIVATE' from generate_series(1, 8) n;

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

-- Ana: dois jogos, com três anos e pouco entre eles.
select public.save_completion('01920000-0000-7000-8000-000000348201', '01920000-0000-7000-8000-000000348101',
  'DAY', '2022-05-10', p_participants => array['Ana'], p_duration_seconds => 360000);
select public.save_completion('01920000-0000-7000-8000-000000348202', '01920000-0000-7000-8000-000000348102',
  'DAY', '2025-08-10', p_participants => array['Ana']);

create temp table h as select id from public.list_companions() where name = 'Ana';
create temp view titles as select x ->> 'key' as key, (x ->> 'value')::int as value, (x ->> 'done')::boolean as done
  from jsonb_array_elements(public.companion_titles((select id from h))) x;

select is((select count(*)::int from titles), 10, 'dez títulos, com o caminho de cada um');
select is(
  (select string_agg(key, ',' order by key) from titles where done),
  'MARATONA,PRIMEIRA_FASE,VELHA_GUARDA',
  'dois jogos, 100 h e três anos de história: três títulos'
);
select is((select value from titles where key = 'ANO_DE_OURO'), 1, 'ano de ouro conta o melhor ano');

select lives_ok(
  $$ select public.set_companion_display((select id from h), 'VELHA_GUARDA', 1::smallint, null) $$,
  'escolhe título conquistado e sala liberada'
);
select is(
  (select concat_ws('/', title_key, room_level, coalesce(pose, 'de pé')) from public.list_companions() where name = 'Ana'),
  'VELHA_GUARDA/1/de pé', 'a lista devolve a vitrine'
);
select throws_ok(
  $$ select public.set_companion_display((select id from h), 'REVANCHE') $$,
  '42501', null, 'título não conquistado é recusado'
);
select throws_ok(
  $$ select public.set_companion_display((select id from h), 'INVENTADO') $$,
  '42501', null, 'título que não existe é recusado'
);
select throws_ok(
  $$ select public.set_companion_display((select id from h), null, 2::smallint) $$,
  '42501', null, 'sala acima do nível é recusada'
);
select throws_ok(
  $$ select public.set_companion_display((select id from h), null, null, 'vitoria') $$,
  '42501', null, 'pose antes do nível 3 é recusada'
);

select public.save_completion(('01920000-0000-7000-8000-0000003482' || lpad(n::text, 2, '0'))::uuid,
  ('01920000-0000-7000-8000-0000003481' || lpad(n::text, 2, '0'))::uuid, 'DAY', '2025-09-10', p_participants => array['Ana'])
from generate_series(3, 8) n;
select lives_ok(
  $$ select public.set_companion_display((select id from h), 'ANO_DE_OURO', 2::smallint, 'vitoria') $$,
  'com 8 jogos, a pose e a sala abrem'
);
select throws_ok(
  $$ select public.set_companion_display((select id from h), null, null, 'outra') $$,
  '23514', null, 'pose desconhecida é recusada'
);

-- Outra pessoa não lê nem muda.
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select throws_ok($$ select public.companion_titles((select id from h)) $$, 'P0002', null, 'B não lê os títulos de A');
select throws_ok(
  $$ select public.set_companion_display((select id from h), 'PRIMEIRA_FASE') $$, 'P0002', null, 'B não muda o herói de A'
);

reset role;
select is(
  (select array_agg(private.partnership_rank(n) order by n) from unnest(array[0, 1, 2, 3, 7, 8, 14, 15, 29, 30]) n),
  array[0, 1, 1, 2, 2, 3, 3, 4, 4, 5], 'faixas iguais às do app'
);
select is(
  (select array_agg(private.easter_sunday(y) order by y) from unnest(array[2024, 2025, 2026, 2027, 2028, 2030, 2038]) y),
  array['2024-03-31', '2025-04-20', '2026-04-05', '2027-03-28', '2028-04-16', '2030-04-21', '2038-04-25']::date[],
  'domingo de Páscoa bate com o calendário'
);
select results_eq(
  $$ select starts_on, ends_on from public.events where key = 'CARNAVAL_2027' $$,
  $$ values ('2027-02-02'::date, '2027-02-16'::date) $$, 'Carnaval de 2027: uma semana em volta da terça, dia 9'
);
select is((select count(*)::int from public.events where series = 'PASCOA'), 10, 'dez anos de cada festa');
select is((select event_edition from public.rewards where key = 'BANNER_CARNAVAL'), null, 'a festa volta: o banner não é de edição única');

create temp table ev as select private.wardrobe_at('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '2027-02-05') as w;
select ok(
  (select w -> 'events' @> '[{"key": "CABRA_2027", "open": true}, {"key": "CARNAVAL_2027", "open": true}]' from ev),
  'as duas festas abertas ao mesmo tempo'
);
select throws_ok(
  $$ select private.claim_event_prize_at('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'CARNAVAL_2027',
    (select id from public.rewards where key = 'SKIN_FREVO'), '2027-02-05') $$,
  null, null, 'sem cumprir as missões, o baú não abre'
);
insert into public.game_sessions (id, user_id, user_game_id, started_at, local_date, duration_seconds, server_seq)
select private.uuid_generate_v7(), 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-000000348101',
  '2027-02-03 12:00+00'::timestamptz + n * interval '1 hour', '2027-02-03', 3600, 0 from generate_series(1, 3) n;
insert into public.game_completions (id, user_id, user_game_id, completed_on, date_precision)
values (private.uuid_generate_v7(), 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-000000348101',
  '2027-02-04', 'DAY');
select lives_ok(
  $$ select private.claim_event_prize_at('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'CARNAVAL_2027',
    (select id from public.rewards where key = 'SKIN_FREVO'), '2027-02-05') $$,
  'três sessões e um jogo zerado abrem o baú'
);

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select ok(jsonb_array_length(public.festival_calendar()) >= 6, 'o calendário traz as festas do ano');
select is(
  (select bool_and((x ->> 'ready')::boolean) from jsonb_array_elements(public.festival_calendar()) x
    where x ->> 'series' in ('CARNAVAL', 'PASCOA', 'FESTA_JUNINA')), true, 'Carnaval, Páscoa e Festa Junina prontos'
);
select is(
  (select bool_or((x ->> 'ready')::boolean) from jsonb_array_elements(public.festival_calendar()) x
    where x ->> 'series' in ('FOLCLORE', 'HALLOWEEN')), true, 'Folclore e Halloween também'
);
select throws_ok($$ insert into public.events (key, series, name, starts_on, ends_on, needs)
  values ('FALSA_2027', 'CARNAVAL', 'Falsa', '2027-01-01', '2027-01-02', 1) $$, '42501', null, 'cliente não cria festa');
set local role anon;
select throws_ok($$ select public.festival_calendar() $$, '42501', null, 'visitante não lê o calendário');

select * from finish();
rollback;
