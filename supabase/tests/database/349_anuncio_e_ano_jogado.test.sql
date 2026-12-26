-- ADR-101: anúncio uma semana antes, prêmios da Páscoa e da Festa Junina e o tempo do ano.
begin;

select plan(20);

insert into auth.users (id, email) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local');

create function pg_temp.w(p_day date) returns jsonb language sql as
  $$ select private.wardrobe_at('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', p_day) $$;
create function pg_temp.festas(p_day date) returns text language sql as
  $$ select coalesce(string_agg(e ->> 'series', ',' order by e ->> 'starts_on'), '')
     from jsonb_array_elements(pg_temp.w(p_day) -> 'events') e where e ->> 'kind' = 'QUESTS' $$;
create function pg_temp.tem_skin(p_day date, p_asset text) returns boolean language sql as
  $$ select exists (select 1 from jsonb_array_elements(pg_temp.w(p_day) -> 'skins') s where s ->> 'asset_ref' = p_asset) $$;

-- 1. Uma semana antes, nem um dia a mais --------------------------------------------------------------------
-- Páscoa de 2027: 28/03; a festa vai de 21/03 a 04/04.
select ok(pg_temp.festas('2027-03-13') not like '%PASCOA%', 'oito dias antes a Páscoa não aparece');
select ok(pg_temp.festas('2027-03-14') like '%PASCOA%', 'sete dias antes ela é anunciada');
select is(pg_temp.festas('2027-05-24'), '', 'fora de época não há festa nenhuma');
select is(pg_temp.festas('2027-05-25'), 'FESTA_JUNINA', 'a Festa Junina é anunciada em 25 de maio');
select is((pg_temp.w('2027-05-24') -> 'event')::text, 'null', 'a versão anterior do app segue o mesmo prazo');
select is(pg_temp.festas('2026-12-26'), '', 'em dezembro nada do ano que vem aparece');

-- 2. A skin da festa também espera o anúncio ----------------------------------------------------------------
select is(pg_temp.tem_skin('2027-03-13', 'skin-toca'), false, 'a skin da Páscoa não aparece antes');
select is(pg_temp.tem_skin('2027-03-14', 'skin-toca'), true, 'e aparece com o anúncio');
select is(pg_temp.tem_skin('2027-04-05', 'skin-toca'), false, 'some quando a festa acaba');
insert into public.user_rewards (user_id, reward_id, evidence)
select 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', id, '{}' from public.rewards where key = 'SKIN_TOCA';
select is(pg_temp.tem_skin('2027-09-01', 'skin-toca'), true, 'quem tem a skin continua vendo');

-- 3. Prêmios das duas festas --------------------------------------------------------------------------------
select is(
  (select string_agg(asset_ref, ',' order by sort_order) from public.rewards where event_series in ('PASCOA', 'FESTA_JUNINA')),
  'skin-toca,banner-pascoa,sala-pascoa,skin-arraial,banner-arraial,sala-arraial', 'skin, banner e sala em cada festa');
select is((select count(*)::int from public.quests where event_series in ('PASCOA', 'FESTA_JUNINA')), 6, 'três missões em cada');

-- 4. O ano jogado: sessões ou tempo até zerar, o maior ------------------------------------------------------
insert into public.genres (id, slug, name) values
  ('01920000-0000-7000-8000-00000000a0e1', 'teste-acao', 'Ação (teste)'),
  ('01920000-0000-7000-8000-00000000a0e2', 'teste-tiro', 'Tiro (teste)');
insert into public.games (id, title) values
  ('01920000-0000-7000-8000-0000000000c1', 'Sessão Curta'),
  ('01920000-0000-7000-8000-0000000000c2', 'Zerado Longo'),
  ('01920000-0000-7000-8000-0000000000c3', 'Os Dois');
insert into public.game_genres (game_id, genre_id, is_primary) values
  ('01920000-0000-7000-8000-0000000000c1', '01920000-0000-7000-8000-00000000a0e2', true),
  ('01920000-0000-7000-8000-0000000000c2', '01920000-0000-7000-8000-00000000a0e1', true);
insert into public.user_games (id, user_id, game_id, status) values
  ('01920000-0000-7000-8000-00000000a001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-0000000000c1', 'PLAYING'),
  ('01920000-0000-7000-8000-00000000a002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-0000000000c2', 'PLAYING'),
  ('01920000-0000-7000-8000-00000000a003', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-0000000000c3', 'PLAYING');
insert into public.game_sessions (id, user_id, user_game_id, local_date, duration_seconds) values
  ('01920000-0000-7000-8000-00000000e001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000000a001', '2025-05-10', 3600),
  ('01920000-0000-7000-8000-00000000e002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-00000000a003', '2025-05-11', 7200);

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select public.save_completion('01920000-0000-7000-8000-00000000c101', '01920000-0000-7000-8000-00000000a002', 'YEAR', '2025-01-01', p_duration_seconds => 108000);
select public.save_completion('01920000-0000-7000-8000-00000000c102', '01920000-0000-7000-8000-00000000a003', 'DAY', '2025-05-12', p_duration_seconds => 5400);
select public.save_completion('01920000-0000-7000-8000-00000000c103', '01920000-0000-7000-8000-00000000a001', 'DAY', '2024-05-12', p_duration_seconds => 900000);

select is(
  (select string_agg((x ->> 'title') || '=' || (x ->> 'value'), ',') from jsonb_array_elements(public.year_recap(2025) -> 'year_games') x),
  'Zerado Longo=108000,Os Dois=7200,Sessão Curta=3600',
  'o tempo até zerar vence a sessão curta, sem somar os dois e sem puxar outro ano');
select is((public.year_recap(2025) ->> 'year_seconds')::int, 118800, 'total do ano');
select is(public.year_recap(2025) #>> '{year_genres,0,label}', 'Ação (teste)', 'o gênero do ano segue o mesmo tempo');
select is((public.year_recap(2025) #>> '{year_genres,1,value}')::int, 3600, 'e o segundo também');
select is(public.year_recap(2025) #>> '{top_games,0,title}', 'Os Dois', 'o tempo medido continua como era');
select is((public.year_recap(2023) ->> 'year_games'), '[]', 'ano vazio');

reset role;
select is(has_function_privilege('anon', 'private.year_played(uuid, date, date)', 'execute'), false, 'visitante não chama o tempo do ano');
select is(has_function_privilege('authenticated', 'private.event_notice()', 'execute'), false, 'o prazo é interno');

select * from finish();
rollback;
