-- ADR-125: missão escolhida, medidas novas, pedestais e boas-vindas.

begin;

select plan(66);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');

create function pg_temp.a() returns uuid language sql immutable as $$ select 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid $$;
create function pg_temp.premio(p_key text) returns uuid language sql as $$ select id from public.rewards where key = p_key $$;
create function pg_temp.hoje() returns date language sql as $$ select private.user_local_date(pg_temp.a(), now()) $$;
create function pg_temp.id(p_kind text, n integer) returns uuid language sql immutable as
  $$ select ('01920000-0000-7000-8000-0000365' || p_kind || lpad(n::text, 4, '0'))::uuid $$;
create function pg_temp.peca(p_ref text) returns jsonb language sql as $$
  select x from (
    select s as x from jsonb_array_elements(private.wardrobe_at(pg_temp.a(), pg_temp.hoje()) -> 'skins') s
    union all select p from jsonb_array_elements(private.wardrobe_at(pg_temp.a(), pg_temp.hoje()) -> 'pieces') p
    union all select d from jsonb_array_elements(private.wardrobe_at(pg_temp.a(), pg_temp.hoje()) -> 'stands') d
  ) t where x ->> 'asset_ref' = p_ref
$$;
create function pg_temp.passo(p_ref text, n integer) returns text language sql as
  $$ select pg_temp.peca(p_ref) -> 'quests' -> n ->> 'value' $$;
create function pg_temp.valor(p_metric text, p_genres text[] default null) returns integer language sql as
  $$ select value from private.quest_progress(pg_temp.a(), p_metric, p_genres, 1,
       array[pg_temp.hoje() - 40], array[pg_temp.hoje()], array[null::timestamptz], array[null::timestamptz]) $$;
-- A hora em que o fato entrou é do servidor; aqui ela é escolhida para separar as missões.
create function pg_temp.entrou(p_kind text, n integer, p_at timestamptz) returns void language plpgsql as $$
begin
  set local session_replication_role = replica;
  if p_kind = 'c' then update public.game_completions set created_at = p_at where id = pg_temp.id('c', n);
  elsif p_kind = 'e' then update public.game_sessions set created_at = p_at where id = pg_temp.id('e', n);
  else update public.game_moments set created_at = p_at where id = pg_temp.id('d', n);
  end if;
  set local session_replication_role = origin;
end;
$$;

-- ------------------------------------------------------------ catálogo
select is(
  (select count(*)::int from public.rewards r where r.by_quests and not exists (select 1 from public.quests q where q.reward_id = r.id)),
  0, 'todo prêmio de missão tem etapas');
select is(
  (select count(*)::int from (
    select string_agg(concat_ws(':', q.metric, q.genres::text, q.target), ',' order by q.metric, q.genres, q.target) as passos
    from public.quests q where q.reward_id is not null group by q.reward_id
  ) x group by x.passos having count(*) > 1 limit 1),
  null, 'não há duas missões iguais');
select is(
  (select count(*)::int from public.quests q where q.genres is not null
    and exists (select 1 from unnest(q.genres) s where not exists (select 1 from public.genres g where g.slug = s))),
  0, 'os gêneros existem');
select results_eq(
  $$ select rarity::text, min(n)::int, max(n)::int from (
       select r.rarity, (select count(*) from public.quests q where q.reward_id = r.id) as n from public.rewards r where r.by_quests
     ) x group by rarity order by rarity::text $$,
  $$ values ('EPIC', 2, 3), ('LEGENDARY', 3, 4), ('RARE', 1, 3), ('UNCOMMON', 1, 2) $$,
  'quanto mais raro, mais etapas');
select is(
  (select string_agg(asset_ref || ' ' || min_level, ', ' order by min_level) from public.rewards where min_level is not null),
  'skin-arcade 10, skin-neon 20, skin-cristal 30, skin-dragao 50', 'as quatro de nível agora abrem uma missão');
select is((select count(*)::int from public.rewards where type = 'CHARACTER_SKIN' and unlock_level is not null), 0, 'nenhuma skin vem sozinha');
select is((select count(*)::int from public.rewards where type = 'CHARACTER_STAND' and by_quests), 12, 'doze pedestais de missão');
select is((select count(*)::int from public.rewards where type = 'CHARACTER_AURA' and by_quests), 20, 'vinte efeitos de missão');

-- ------------------------------------------------------------ biblioteca de A
insert into public.companions (id, user_id, name) values
  (pg_temp.id('b', 1), pg_temp.a(), 'Diego'), (pg_temp.id('b', 2), pg_temp.a(), 'Bia');
insert into public.franchises (id, igdb_id, kind, slug, name) values (pg_temp.id('f', 1), 999365, 'COLLECTION', 'saga-teste', 'Saga (teste)');
-- 1 a 3: da mesma saga, um retrô, um deste ano; 4 e 5: de tiro.
insert into public.games (id, title, first_release_on, first_release_precision)
select pg_temp.id('a', n), 'Jogo ' || n,
  case n when 1 then date '1995-01-01' when 2 then pg_temp.hoje() - 60 else date '2015-01-01' end, 'DAY'
from generate_series(1, 6) n;
insert into public.game_franchises (game_id, franchise_id) select pg_temp.id('a', n), pg_temp.id('f', 1) from generate_series(1, 3) n;
insert into public.game_genres (game_id, genre_id)
select pg_temp.id('a', n), (select id from public.genres where slug = case when n in (4, 5) then 'shooter' else 'adventure' end)
from generate_series(1, 6) n;
insert into public.user_games (id, user_id, game_id, status, primary_platform_id)
select pg_temp.id('8', n), pg_temp.a(), pg_temp.id('a', n), 'PLAYING',
  (select id from public.platforms order by slug offset (case when n = 1 then 0 else 1 end) limit 1)
from generate_series(1, 6) n;
set local session_replication_role = replica;
update public.user_games set created_at = now() - interval '45 days' where id in (pg_temp.id('8', 3), pg_temp.id('8', 4));
set local session_replication_role = origin;

-- ------------------------------------------------------------ escolher
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select throws_ok(
  format('select public.choose_quest(%L)', pg_temp.premio('SKIN_NATAL_2026')), '22023', 'esta recompensa não é de missão', 'presente não é missão');
select throws_ok(
  format('select public.choose_quest(%L)', pg_temp.premio('SKIN_ARCADE')), '42501', 'esta missão abre no nível 10', 'a de nível espera o nível');
select throws_ok(
  format('select public.choose_quest(%L)', pg_temp.premio('SKIN_VAZIO')), '42501', 'resgate antes a etapa anterior da coleção', 'a coleção segue a ordem');
select throws_ok(
  format('select public.claim_skin(%L)', pg_temp.premio('SKIN_CYBER')), '42501', 'ainda faltam etapas desta missão', 'sem escolher, nada se resgata');
select lives_ok(format('select public.choose_quest(%L)', pg_temp.premio('SKIN_CYBER')), 'escolhe a missão da skin');
select lives_ok(format('select public.choose_quest(%L)', pg_temp.premio('SKIN_CYBER')), 'escolher a mesma de novo não muda nada');
select lives_ok(format('select public.choose_quest(%L)', pg_temp.premio('PET_GATO')), 'uma de mascote ao mesmo tempo');
select lives_ok(format('select public.choose_quest(%L)', pg_temp.premio('AURA_CHAMAS')), 'e uma de efeito');
select is((select count(*)::int from public.quest_periods where ended_at is null), 3, 'três trilhas abertas');
select lives_ok(format('select public.choose_quest(%L)', pg_temp.premio('STAND_TABULEIRO')), 'pedestal divide a trilha com o efeito');
select is(
  (select string_agg(r.key, ', ' order by r.key) from public.quest_periods p join public.rewards r on r.id = p.reward_id where p.ended_at is null),
  'PET_GATO, SKIN_CYBER, STAND_TABULEIRO', 'e toma o lugar dele');
select is((select count(*)::int from public.quest_periods), 4, 'a trocada fica no histórico');
select throws_ok(
  $$ insert into public.quest_periods (user_id, reward_id, track) select auth.uid(), id, 'PET' from public.rewards where key = 'PET_LOBO' $$,
  '42501', null, 'ninguém escreve o próprio período');
select throws_ok($$ update public.quest_periods set started_at = now() - interval '1 year' $$, '42501', null, 'nem o começo dele');
reset role;
select is(pg_temp.peca('skin-cyber') ->> 'chosen', 'true', 'o guarda-roupa diz qual está escolhida');
select is(pg_temp.peca('skin-cacador') ->> 'chosen', 'false', 'e qual não está');
select is(pg_temp.peca('skin-arcade') ->> 'min_level', '10', 'e o nível que abre a missão');
select is(pg_temp.peca('pedestal-tabuleiro') ->> 'chosen', 'true', 'pedestal também');

-- ------------------------------------------------------------ só conta o que entra com a missão escolhida
-- Cyber: dois jogos de tiro e dez sessões. A escolha foi há dez dias; há cinco, a pessoa trocou por três dias pela do Caçador.
delete from public.quest_periods where track = 'SKIN';
insert into public.quest_periods (user_id, reward_id, track, started_at, ended_at) values
  (pg_temp.a(), pg_temp.premio('SKIN_CYBER'), 'SKIN', now() - interval '10 days', now() - interval '5 days'),
  (pg_temp.a(), pg_temp.premio('SKIN_CACADOR'), 'SKIN', now() - interval '5 days', now() - interval '2 days'),
  (pg_temp.a(), pg_temp.premio('SKIN_CYBER'), 'SKIN', now() - interval '2 days', null);
insert into public.game_completions (id, user_id, user_game_id, completed_on, date_precision, visibility, origin, server_seq) values
  (pg_temp.id('c', 1), pg_temp.a(), pg_temp.id('8', 4), pg_temp.hoje() - 20, 'DAY', 'PRIVATE', 'MANUAL', 0),
  (pg_temp.id('c', 2), pg_temp.a(), pg_temp.id('8', 4), pg_temp.hoje() - 1, 'DAY', 'PRIVATE', 'IMPORT', 0),
  (pg_temp.id('c', 3), pg_temp.a(), pg_temp.id('8', 5), pg_temp.hoje() - 4, 'DAY', 'PRIVATE', 'MANUAL', 0);
select is(pg_temp.passo('skin-cyber', 0), '0', 'data antiga, importado e o que entrou na troca não contam');
select pg_temp.entrou('c', 3, now() - interval '4 days');
select is(pg_temp.passo('skin-cyber', 0), '0', 'o jogo registrado com a outra missão é da outra');
select is(pg_temp.valor('GAMES', '{shooter}'), 2, 'embora esteja no período');
insert into public.game_completions (id, user_id, user_game_id, completed_on, date_precision, visibility, server_seq) values
  (pg_temp.id('c', 4), pg_temp.a(), pg_temp.id('8', 5), pg_temp.hoje() - 8, 'DAY', 'PRIVATE', 0);
select is(pg_temp.passo('skin-cyber', 0), '0', 'registrar hoje um jogo de quando ela não estava escolhida também não');
select pg_temp.entrou('c', 4, now() - interval '8 days');
select is(pg_temp.passo('skin-cyber', 0), '1', 'na primeira janela: conta');
insert into public.game_completions (id, user_id, user_game_id, completed_on, date_precision, visibility, server_seq) values
  (pg_temp.id('c', 5), pg_temp.a(), pg_temp.id('8', 4), pg_temp.hoje(), 'DAY', 'PRIVATE', 0);
select is(pg_temp.passo('skin-cyber', 0), '2', 'na segunda também: as janelas somam');
insert into public.game_completions (id, user_id, user_game_id, completed_on, date_precision, visibility, server_seq) values
  (pg_temp.id('c', 6), pg_temp.a(), pg_temp.id('8', 5), pg_temp.hoje(), 'DAY', 'PRIVATE', 0);
select is(pg_temp.passo('skin-cyber', 0), '2', 'o mesmo jogo nas duas janelas vale um');
select is((select count(*)::int from jsonb_array_elements(pg_temp.peca('skin-cacador') -> 'quests') q where (q ->> 'value')::int > 0), 0,
  'e o Caçador continua no zero: não era de RPG');

insert into public.game_sessions (id, user_id, user_game_id, local_date, duration_seconds, server_seq)
select pg_temp.id('e', n), pg_temp.a(), pg_temp.id('8', 4), pg_temp.hoje(), case when n = 11 then 600 else 1800 end, 0 from generate_series(1, 11) n;
select is(pg_temp.passo('skin-cyber', 1), '10', 'dez sessões; a de dez minutos não conta');

-- ------------------------------------------------------------ resgatar
set local role authenticated;
select lives_ok(format('select public.claim_skin(%L)', pg_temp.premio('SKIN_CYBER')), 'missão feita: resgata');
select is((select count(*)::int from public.quest_periods where track = 'SKIN' and ended_at is null), 0, 'a trilha fica livre');
select throws_ok(
  format('select public.choose_quest(%L)', pg_temp.premio('SKIN_CYBER')), '22023', 'você já tem esta recompensa', 'não se escolhe o que já se tem');
select lives_ok($$ select public.set_character(null, '{"outfit": "cyber"}') $$, 'e veste');
select throws_ok($$ select public.set_character(null, '{"stand": "tabuleiro"}') $$, '42501', null, 'pedestal que falta não vai para baixo do personagem');
reset role;
select is(pg_temp.passo('skin-cyber', 0), '2', 'o retrato fica com o prêmio');
insert into public.user_rewards (user_id, reward_id) values (pg_temp.a(), pg_temp.premio('STAND_TABULEIRO'));
set local role authenticated;
select lives_ok($$ select public.set_character(null, '{"stand": "tabuleiro"}') $$, 'o ganho vai');
reset role;

-- ------------------------------------------------------------ medidas novas
delete from public.game_completions where user_id = pg_temp.a();
delete from public.game_sessions where user_id = pg_temp.a();
insert into public.game_completions (id, user_id, user_game_id, completed_on, date_precision, visibility, mode, kind, duration_seconds, server_seq) values
  (pg_temp.id('c', 11), pg_temp.a(), pg_temp.id('8', 1), pg_temp.hoje(), 'DAY', 'PRIVATE', 'COOP_LOCAL', 'MAIN', 108000, 0),
  (pg_temp.id('c', 12), pg_temp.a(), pg_temp.id('8', 2), pg_temp.hoje(), 'DAY', 'PRIVATE', 'SOLO', 'FULL', null, 0),
  (pg_temp.id('c', 13), pg_temp.a(), pg_temp.id('8', 3), pg_temp.hoje(), 'DAY', 'PRIVATE', 'COOP_ONLINE', 'CHALLENGE', 3600, 0),
  (pg_temp.id('c', 14), pg_temp.a(), pg_temp.id('8', 6), pg_temp.hoje(), 'DAY', 'PRIVATE', 'SOLO', 'MAIN', 7200, 0);
select is(pg_temp.valor('RETRO_GAMES'), 1, 'retrô: lançado há 15 anos ou mais');
select is(pg_temp.valor('NEW_GAMES'), 1, 'lançamento: zerado no primeiro ano');
select is(pg_temp.valor('FULL_GAMES'), 2, '100% ou desafio');
select is(pg_temp.valor('BACKLOG_GAMES'), 1, 'esperava na biblioteca havia um mês');
select is(pg_temp.valor('FRANCHISE_GAMES'), 3, 'três da mesma franquia');
select is(pg_temp.valor('PLATFORMS'), 2, 'em dois consoles');
select is(pg_temp.valor('LONG_GAMES'), 1, 'trinta horas até o fim');
insert into public.game_sessions (id, user_id, user_game_id, local_date, duration_seconds, server_seq) values
  (pg_temp.id('e', 21), pg_temp.a(), pg_temp.id('8', 6), pg_temp.hoje(), 7200, 0),
  (pg_temp.id('e', 22), pg_temp.a(), pg_temp.id('8', 6), pg_temp.hoje(), 1800, 0),
  (pg_temp.id('e', 23), pg_temp.a(), pg_temp.id('8', 6), pg_temp.hoje() - 1, 1800, 0),
  (pg_temp.id('e', 24), pg_temp.a(), pg_temp.id('8', 6), pg_temp.hoje() - 2, 300, 0);
select is(pg_temp.valor('DAYS'), 2, 'dias diferentes com quinze minutos ou mais');
select is(pg_temp.valor('LONG_SESSIONS'), 1, 'sessão de duas horas');
insert into public.completion_participants (id, user_id, completion_id, kind, companion_id, display_name) values
  (pg_temp.id('9', 1), pg_temp.a(), pg_temp.id('c', 11), 'GUEST', pg_temp.id('b', 1), 'Diego'),
  (pg_temp.id('9', 2), pg_temp.a(), pg_temp.id('c', 13), 'GUEST', pg_temp.id('b', 1), 'Diego'),
  (pg_temp.id('9', 3), pg_temp.a(), pg_temp.id('c', 13), 'GUEST', pg_temp.id('b', 2), 'Bia');
select is(pg_temp.valor('SQUAD'), 2, 'companheiros diferentes em co-op');
insert into public.completion_notes (id, completion_id, user_id, body) values
  (pg_temp.id('7', 1), pg_temp.id('c', 11), pg_temp.a(), 'O final me pegou de surpresa.'),
  (pg_temp.id('7', 2), pg_temp.id('c', 12), pg_temp.a(), 'Curto.');
update public.user_games set review = 'Vale cada hora, do começo ao fim.' where id = pg_temp.id('8', 3);
select is(pg_temp.valor('STORIES'), 2, 'história contada: observação ou resenha com mais de vinte letras');

-- ------------------------------------------------------------ boas-vindas
create function pg_temp.boas(p_day date) returns jsonb language sql as
  $$ select e from jsonb_array_elements(private.wardrobe_at(pg_temp.a(), p_day) -> 'events') e where e ->> 'key' = 'BOAS_VINDAS' $$;
select is(pg_temp.boas('2026-12-30'), null, 'antes de existir, nada');
select results_eq(
  $$ select e ->> 'kind', e ->> 'open', e ->> 'claimed', e ->> 'forever', jsonb_array_length(e -> 'prizes') from pg_temp.boas('2031-05-10') e $$,
  $$ values ('GIFT', 'true', 'false', 'true', 2) $$, 'espera por quem chega, em qualquer ano');
select is(pg_temp.peca('skin-estandarte'), null, 'fechado, não conta o que tem dentro');
select lives_ok(format('select private.claim_gift_at(%L, %L, pg_temp.hoje())', pg_temp.a(), 'BOAS_VINDAS'), 'abre');
select is(pg_temp.boas(pg_temp.hoje()) ->> 'claimed', 'true', 'no dia, ainda aparece aberto');
select is(pg_temp.peca('skin-estandarte') ->> 'rarity', 'LEGENDARY', 'traz uma skin lendária');
select isnt(pg_temp.peca('mascote-caramelo') ->> 'unlocked_at', null, 'e o Vira-lata Caramelo');
select is(jsonb_array_length(pg_temp.peca('mascote-caramelo') -> 'quests'), 0, 'sem missão');
set local session_replication_role = replica;
update public.user_rewards set unlocked_at = now() - interval '2 days' where reward_id in (pg_temp.premio('SKIN_ESTANDARTE'), pg_temp.premio('PET_CARAMELO'));
set local session_replication_role = origin;
select is(pg_temp.boas(pg_temp.hoje()), null, 'depois some');

-- ------------------------------------------------------------ outros
set local role authenticated;
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is((select count(*)::int from public.quest_periods), 0, 'ninguém vê a missão do outro');
select is(
  (select count(*)::int from jsonb_array_elements(public.my_wardrobe() -> 'skins') s where s ->> 'chosen' = 'true' or s ->> 'unlocked_at' is not null),
  0, 'nem no guarda-roupa');
select throws_ok($$ select * from private.rewards_before_reset $$, '42501', null, 'a cópia do recomeço é interna');
reset role;
set local role anon;
select throws_ok(format('select public.choose_quest(%L)', pg_temp.premio('SKIN_CYBER')), '42501', null, 'visitante não escolhe');
reset role;

select * from finish();
rollback;
