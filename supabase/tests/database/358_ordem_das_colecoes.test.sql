-- ADR-112: Rara → Épica → Lendária, trava no resgate e retrato das missões.
begin;
select plan(19);

insert into auth.users (id, email) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local');
create function pg_temp.a() returns uuid language sql immutable as $$ select 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid $$;
create function pg_temp.id(p_key text) returns uuid language sql as $$ select id from public.rewards where key = p_key $$;
create function pg_temp.skin(p_asset text) returns jsonb language sql as
  $$ select s from jsonb_array_elements(private.wardrobe_at(pg_temp.a(), current_date) -> 'skins') s where s ->> 'asset_ref' = p_asset $$;

select is(
  (select count(*)::int from (
    select string_agg(rarity::text, '>' order by sort_order) as o from public.rewards where collection is not null group by collection
  ) x where x.o = 'RARE>EPIC>LEGENDARY'), 6, 'as seis coleções têm uma de cada');
select is(
  (select count(*)::int from public.rewards r join public.rewards p on p.id = r.requires_reward_id
   where p.collection = r.collection and p.sort_order < r.sort_order), 12, 'épica e lendária pedem a anterior da mesma coleção');
select is((select count(*)::int from public.rewards where requires_reward_id is not null and collection is null), 0, 'fora das coleções, nada pede outra');
select is(
  (select count(*)::int from public.rewards r where r.rarity = 'EPIC' and r.collection is not null
    and (select count(*) from public.quests q where q.reward_id = r.id) <> 2), 0, 'cada épica tem duas missões');

-- Oito jogos de aventura zerados, um por dia, em seis gêneros.
insert into public.games (id, title)
select ('01920000-0000-7000-8000-0000003580' || lpad(n::text, 2, '0'))::uuid, 'Jogo ' || n from generate_series(1, 16) n;
insert into public.game_genres (game_id, genre_id)
select ('01920000-0000-7000-8000-0000003580' || lpad(n::text, 2, '0'))::uuid, (select id from public.genres where slug = 'adventure')
from generate_series(1, 16) n;
insert into public.game_genres (game_id, genre_id)
select ('01920000-0000-7000-8000-0000003580' || lpad(x.n::text, 2, '0'))::uuid, x.id
from (select id, row_number() over (order by slug) as n from public.genres where slug <> 'adventure') x where x.n <= 6;
insert into public.user_games (id, user_id, game_id, status)
select ('01920000-0000-7000-8000-0000358a00' || lpad(n::text, 2, '0'))::uuid, pg_temp.a(), ('01920000-0000-7000-8000-0000003580' || lpad(n::text, 2, '0'))::uuid, 'PLAYING'
from generate_series(1, 16) n;
insert into public.game_completions (id, user_id, user_game_id, date_precision, visibility, server_seq, created_at)
select ('01920000-0000-7000-8000-0000358c00' || lpad(n::text, 2, '0'))::uuid, pg_temp.a(), ('01920000-0000-7000-8000-0000358a00' || lpad(n::text, 2, '0'))::uuid,
  'UNKNOWN', 'PRIVATE', 0, timestamptz '2026-11-01 15:00Z' + n * interval '1 day'
from generate_series(1, 16) n;
-- A data de criação é do servidor; aqui ela é espalhada para testar o dia de cada missão.
set local session_replication_role = replica;
update public.game_completions set created_at = timestamptz '2026-11-01 15:00Z' + right(id::text, 2)::int * interval '1 day';
set local session_replication_role = origin;

select ok((select bool_and((q ->> 'done')::boolean) from jsonb_array_elements(pg_temp.skin('skin-navegador') -> 'quests') q), 'missões da épica já cumpridas');
select is(pg_temp.skin('skin-navegador') ->> 'requires', pg_temp.id('SKIN_CAPITA')::text, 'o guarda-roupa diz qual vem antes');
select throws_ok(
  format('select private.claim_skin_at(%L, %L, current_date)', pg_temp.a(), pg_temp.id('SKIN_NAVEGADOR')),
  '42501', 'resgate antes a etapa anterior da coleção', 'mesmo cumprida, a épica espera a rara');
select lives_ok(format('select private.claim_skin_at(%L, %L, current_date)', pg_temp.a(), pg_temp.id('SKIN_CAPITA')), 'resgata a rara');
select is(pg_temp.skin('skin-capita') -> 'quests' -> 0 ->> 'value', '16', 'o retrato guarda o resultado');
select is(pg_temp.skin('skin-capita') -> 'quests' -> 0 ->> 'reached_on', '2026-11-06', 'e o dia em que a quinta entrou');
select lives_ok(format('select private.claim_skin_at(%L, %L, current_date)', pg_temp.a(), pg_temp.id('SKIN_NAVEGADOR')), 'agora a épica');
select throws_ok(
  format('select private.claim_skin_at(%L, %L, current_date)', pg_temp.a(), pg_temp.id('SKIN_CORSARIO')),
  '42501', 'ainda faltam etapas desta missão', 'a lendária abre, mas tem as missões dela');

update public.quests set target = 99 where key = 'CAPITA_1';
select is(pg_temp.skin('skin-capita') -> 'quests' -> 0 ->> 'target', '5', 'mudar a missão não muda o histórico');
select lives_ok(format('select private.claim_skin_at(%L, %L, current_date)', pg_temp.a(), pg_temp.id('SKIN_CAPITA')), 'resgatar de novo não faz nada');

-- Quem ganhou antes da regra continua com a skin e segue da próxima.
insert into public.user_rewards (user_id, reward_id) values (pg_temp.a(), pg_temp.id('SKIN_RONIN'));
select isnt(pg_temp.skin('skin-ronin') ->> 'unlocked_at', null, 'épica sem a rara continua sendo da pessoa');
select is(pg_temp.skin('skin-ronin') -> 'quests', '[]'::jsonb, 'sem retrato, lista vazia');

insert into public.game_sessions (id, user_id, user_game_id, local_date, duration_seconds, server_seq, created_at)
select ('01920000-0000-7000-8000-00000358e00' || n)::uuid, pg_temp.a(), '01920000-0000-7000-8000-0000358a0001', current_date, 5400, 0,
  timestamptz '2026-12-01 15:00Z' + n * interval '1 day' from generate_series(1, 4) n;
set local session_replication_role = replica;
update public.game_sessions set created_at = timestamptz '2026-12-01 15:00Z' + right(id::text, 1)::int * interval '1 day';
set local session_replication_role = origin;
select is(private.quest_value(pg_temp.a(), 'HOURS', null, null, current_date), 6, 'horas somadas');
select is(private.quest_reached(pg_temp.a(), 'HOURS', null, null, current_date, 3), date '2026-12-03', 'horas: o dia em que a soma chegou lá');
select is(has_function_privilege('authenticated', 'private.quest_items(uuid, text, text[], date, date)', 'execute'), false, 'contagem é interna');

select * from finish();
rollback;
