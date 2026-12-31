-- ADR-112: Rara → Épica → Lendária, trava no resgate e retrato das missões.
begin;
select plan(20);

insert into auth.users (id, email) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local');
create function pg_temp.a() returns uuid language sql immutable as $$ select 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid $$;
create function pg_temp.id(p_key text) returns uuid language sql as $$ select id from public.rewards where key = p_key $$;
create function pg_temp.skin(p_asset text) returns jsonb language sql as
  $$ select s from jsonb_array_elements(private.wardrobe_at(pg_temp.a(), current_date) -> 'skins') s where s ->> 'asset_ref' = p_asset $$;

select is(
  (select count(*)::int from (
    select string_agg(rarity::text, '>' order by sort_order) as o from public.rewards where collection is not null group by collection
  ) x where x.o = 'RARE>EPIC>LEGENDARY'), 9, 'as nove coleções têm uma de cada');
select is(
  (select count(*)::int from public.rewards r join public.rewards p on p.id = r.requires_reward_id
   where p.collection = r.collection and p.sort_order < r.sort_order), 18, 'épica e lendária pedem a anterior da mesma coleção');
select is((select count(*)::int from public.rewards where requires_reward_id is not null and collection is null), 0, 'fora das coleções, nada pede outra');
select is(
  (select count(*)::int from public.rewards r where r.rarity = 'EPIC' and r.collection is not null
    and (select count(*) from public.quests q where q.reward_id = r.id) < 2), 0, 'cada épica pede duas coisas ou mais');

-- A missão da Capitã escolhida em 1º de novembro; dezesseis jogos de aventura zerados, um por dia, e dez sessões.
insert into public.games (id, title)
select ('01920000-0000-7000-8000-0000003580' || lpad(n::text, 2, '0'))::uuid, 'Jogo ' || n from generate_series(1, 16) n;
insert into public.game_genres (game_id, genre_id)
select ('01920000-0000-7000-8000-0000003580' || lpad(n::text, 2, '0'))::uuid, (select id from public.genres where slug = 'adventure')
from generate_series(1, 16) n;
insert into public.user_games (id, user_id, game_id, status)
select ('01920000-0000-7000-8000-0000358a00' || lpad(n::text, 2, '0'))::uuid, pg_temp.a(), ('01920000-0000-7000-8000-0000003580' || lpad(n::text, 2, '0'))::uuid, 'PLAYING'
from generate_series(1, 16) n;
insert into public.game_completions (id, user_id, user_game_id, completed_on, date_precision, visibility, server_seq)
select ('01920000-0000-7000-8000-0000358c00' || lpad(n::text, 2, '0'))::uuid, pg_temp.a(), ('01920000-0000-7000-8000-0000358a00' || lpad(n::text, 2, '0'))::uuid,
  date '2026-11-01' + n, 'DAY', 'PRIVATE', 0
from generate_series(1, 16) n;
insert into public.game_sessions (id, user_id, user_game_id, local_date, duration_seconds, server_seq)
select ('01920000-0000-7000-8000-0000358e00' || lpad(n::text, 2, '0'))::uuid, pg_temp.a(), '01920000-0000-7000-8000-0000358a0001',
  date '2026-11-01' + n, 5400, 0 from generate_series(1, 10) n;
-- A data de criação é do servidor; aqui ela é espalhada para testar o dia de cada missão.
set local session_replication_role = replica;
update public.game_completions set created_at = timestamptz '2026-11-01 15:00Z' + right(id::text, 2)::int * interval '1 day';
update public.game_sessions set created_at = timestamptz '2026-11-01 15:00Z' + right(id::text, 2)::int * interval '1 day';
set local session_replication_role = origin;
insert into public.quest_periods (user_id, reward_id, track, started_at)
values (pg_temp.a(), pg_temp.id('SKIN_CAPITA'), 'SKIN', '2026-11-01 12:00Z');

select ok((select bool_and((q ->> 'done')::boolean) from jsonb_array_elements(pg_temp.skin('skin-capita') -> 'quests') q), 'missão da rara cumprida');
select is(pg_temp.skin('skin-navegador') ->> 'requires', pg_temp.id('SKIN_CAPITA')::text, 'o guarda-roupa diz qual vem antes');
select throws_ok(
  format('select private.choose_quest_for(%L, %L)', pg_temp.a(), pg_temp.id('SKIN_NAVEGADOR')),
  '42501', 'resgate antes a etapa anterior da coleção', 'a missão da épica só abre com a rara');
select throws_ok(
  format('select private.claim_skin_at(%L, %L, current_date)', pg_temp.a(), pg_temp.id('SKIN_NAVEGADOR')),
  '42501', 'resgate antes a etapa anterior da coleção', 'nem se resgata a épica antes dela');
select lives_ok(format('select private.claim_skin_at(%L, %L, current_date)', pg_temp.a(), pg_temp.id('SKIN_CAPITA')), 'resgata a rara');
select is(pg_temp.skin('skin-capita') -> 'quests' -> 0 ->> 'value', '16', 'o retrato guarda o resultado');
select is(pg_temp.skin('skin-capita') -> 'quests' -> 0 ->> 'reached_on', '2026-11-03', 'e o dia em que o segundo jogo entrou');
select is(pg_temp.skin('skin-capita') -> 'quests' -> 1 ->> 'reached_on', '2026-11-09', 'e a oitava sessão');
select lives_ok(format('select private.choose_quest_for(%L, %L)', pg_temp.a(), pg_temp.id('SKIN_NAVEGADOR')), 'agora a missão da épica abre');
select throws_ok(
  format('select private.claim_skin_at(%L, %L, current_date)', pg_temp.a(), pg_temp.id('SKIN_NAVEGADOR')),
  '42501', 'ainda faltam etapas desta missão', 'e começa do zero');

update public.quests set target = 99 where key = 'SKIN_CAPITA_1';
select is(pg_temp.skin('skin-capita') -> 'quests' -> 0 ->> 'target', '2', 'mudar a missão não muda o histórico');
select lives_ok(format('select private.claim_skin_at(%L, %L, current_date)', pg_temp.a(), pg_temp.id('SKIN_CAPITA')), 'resgatar de novo não faz nada');

-- Quem ganhou antes da regra continua com a skin e segue da próxima.
insert into public.user_rewards (user_id, reward_id) values (pg_temp.a(), pg_temp.id('SKIN_RONIN'));
select isnt(pg_temp.skin('skin-ronin') ->> 'unlocked_at', null, 'épica sem a rara continua sendo da pessoa');
select is(pg_temp.skin('skin-ronin') -> 'quests', '[]'::jsonb, 'sem retrato, lista vazia');

select results_eq(
  $$ select value, reached_on from private.quest_progress(pg_temp.a(), 'HOURS', null, 3,
       array['2026-11-01'::date], array[current_date], array[null::timestamptz], array[null::timestamptz]) $$,
  $$ values (15, date '2026-11-03') $$, 'horas somadas, e o dia em que a soma chegou lá');
select is(
  has_function_privilege('authenticated', 'private.quest_items(uuid, text, text[], date, date, timestamptz, timestamptz)', 'execute'),
  false, 'contagem é interna');

select * from finish();
rollback;
