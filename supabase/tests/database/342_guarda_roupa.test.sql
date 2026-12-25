-- Fase 15.3 (ADR-094): guarda-roupa — skins por nível, missão e evento.

begin;

select plan(28);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');
insert into public.games (id, title, first_release_on, first_release_precision)
select ('01920000-0000-7000-8000-00000034200' || n)::uuid, 'Jogo ' || n, make_date(1970 + n * 10, 1, 1), 'YEAR'
from generate_series(1, 5) n;
insert into public.game_genres (game_id, genre_id)
select g.id, x.id from public.games g cross join public.genres x
where g.title like 'Jogo _' and x.slug = 'shooter';

create function pg_temp.skin(p_key text) returns uuid language sql as
  $$ select id from public.rewards where key = p_key $$;
create function pg_temp.a() returns uuid language sql immutable as
  $$ select 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid $$;
create function pg_temp.valor(p_metric text, p_from date, p_to date) returns integer language sql as
  $$ select private.quest_value(pg_temp.a(), p_metric, null, p_from, p_to) $$;

select ok((select count(*) >= 10 from public.rewards where type = 'CHARACTER_SKIN'), 'dez skins ou mais no catálogo');
select is(
  (select count(*)::int from public.rewards r where r.by_quests and not exists (select 1 from public.quests q where q.reward_id = r.id)),
  0, 'toda skin de missão tem etapas');
select is(
  (select count(*)::int from public.quests q where q.genres is not null
    and exists (select 1 from unnest(q.genres) s where not exists (select 1 from public.genres g where g.slug = s))),
  0, 'os gêneros das missões existem');

-- A zera 5 jogos de tiro: três há tempos, dois em fevereiro de 2027 (um em co-op, nota 9).
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select public.add_to_library(('01920000-0000-7000-8000-00000342a00' || n)::uuid, ('01920000-0000-7000-8000-00000034200' || n)::uuid)
from generate_series(1, 5) n;
select public.save_completion(('01920000-0000-7000-8000-00000342c00' || n)::uuid, ('01920000-0000-7000-8000-00000342a00' || n)::uuid,
  'DAY', '2020-03-10') from generate_series(1, 3) n;
reset role;
select is(private.quest_value(pg_temp.a(), 'GAMES', array['shooter'], null, '2026-12-26'), 3, 'missão de gênero conta a história toda');
select throws_ok(
  format('select private.claim_skin_at(%L, %L, %L)', pg_temp.a(), pg_temp.skin('SKIN_CYBER'), '2026-12-26'),
  '42501', 'ainda faltam etapas desta missão', 'missão incompleta não entrega');

insert into public.game_completions (id, user_id, user_game_id, completed_on, date_precision, mode, rating, visibility, server_seq)
values ('01920000-0000-7000-8000-00000342c004', pg_temp.a(), '01920000-0000-7000-8000-00000342a004', '2027-02-10', 'DAY', 'COOP_LOCAL', 9, 'PRIVATE', 0),
       ('01920000-0000-7000-8000-00000342c005', pg_temp.a(), '01920000-0000-7000-8000-00000342a005', '2027-02-11', 'DAY', 'SOLO', 7, 'PRIVATE', 0);
select lives_ok(
  format('select private.claim_skin_at(%L, %L, %L)', pg_temp.a(), pg_temp.skin('SKIN_CYBER'), '2027-02-12'), 'cinco jogos de tiro: ganha');
select is((select count(*)::int from public.user_rewards where user_id = pg_temp.a() and reward_id = pg_temp.skin('SKIN_CYBER')), 1, 'gravada uma vez');

-- Lendárias: só depois da data e sem importação.
select is(pg_temp.valor('GAMES', '2026-12-26', '2027-12-31'), 2, 'lendária ignora o que veio antes');
select is(pg_temp.valor('COOP_GAMES', '2026-12-26', '2027-12-31'), 1, 'co-op');
select is(pg_temp.valor('HIGH_RATED', '2026-12-26', '2027-12-31'), 1, 'nota 9 ou mais');
select is(pg_temp.valor('DECADES', '2026-12-26', '2027-12-31'), 2, 'décadas de lançamento diferentes');
insert into public.game_completions (id, user_id, user_game_id, completed_on, date_precision, visibility, origin, server_seq)
values ('01920000-0000-7000-8000-00000342c006', pg_temp.a(), '01920000-0000-7000-8000-00000342a001', '2027-02-12', 'DAY', 'PRIVATE', 'IMPORT', 0);
select is(pg_temp.valor('GAMES', '2026-12-26', '2027-12-31'), 2, 'importado não conta na lendária');
insert into public.game_completions (id, user_id, user_game_id, completed_on, date_precision, visibility, server_seq, created_at)
values ('01920000-0000-7000-8000-00000342c007', pg_temp.a(), '01920000-0000-7000-8000-00000342a002', '2027-02-13', 'DAY', 'PRIVATE', 0, now() + interval '1 minute');
select is(pg_temp.valor('REPLAYS', '2026-12-26', '2027-12-31'), 1, 'rejogar é concluir o que já tinha conclusão');

-- Evento.
select is(private.wardrobe_at(pg_temp.a(), '2026-10-01') -> 'event', 'null'::jsonb, 'longe demais: sem evento');
select results_eq(
  $$ select starts_on, ends_on, needs::int from public.events where key = 'CABRA_2027' $$,
  $$ values ('2027-01-30'::date, '2027-03-30'::date, 2) $$, 'sete dias antes da virada, por dois meses');
select is(private.wardrobe_at(pg_temp.a(), '2027-01-10') #>> '{event,open}', 'false', 'antes da data: aparece fechado');
select is(private.wardrobe_at(pg_temp.a(), '2027-01-10') #>> '{event,done}', '0', 'antes da data nada conta');
select is(private.wardrobe_at(pg_temp.a(), '2027-02-14') #>> '{event,done}', '1', 'zerou um jogo durante o evento');
select throws_ok(
  format('select private.claim_event_prize_at(%L, %L, %L, %L)', pg_temp.a(), 'CABRA_2027', pg_temp.skin('SKIN_CABRA'), '2027-02-14'),
  '42501', 'ainda faltam missões do evento', 'uma missão não abre o baú');
insert into public.game_sessions (id, user_id, user_game_id, started_at, local_date, duration_seconds, server_seq)
select ('01920000-0000-7000-8000-00000342500' || n)::uuid, pg_temp.a(), '01920000-0000-7000-8000-00000342a004',
  '2027-02-08 12:00+00'::timestamptz + n * interval '1 hour', '2027-02-08', 1800, 0 from generate_series(1, 5) n;
select throws_ok(
  format('select private.claim_event_prize_at(%L, %L, %L, %L)', pg_temp.a(), 'CABRA_2027', pg_temp.skin('SKIN_CABRA'), '2027-03-31'),
  '22023', 'o baú deste evento só abre durante o evento', 'depois do evento o baú fecha');
select throws_ok(
  format('select private.claim_event_prize_at(%L, %L, %L, %L)', pg_temp.a(), 'CABRA_2027', pg_temp.skin('SKIN_DRAGAO'), '2027-02-14'),
  '22023', 'prêmio ou evento inválido', 'só os prêmios do evento');

-- A escolha vale pela edição: simula o resgate feito dentro das datas.
update public.events set starts_on = current_date - 10, ends_on = current_date + 10 where key = 'CABRA_2027';
update public.quests set target = 1 where event_series = 'ANO_DA_CABRA';
insert into public.game_moments (id, user_id, user_game_id, type, title, occurred_on, date_precision, visibility, server_seq)
values ('01920000-0000-7000-8000-00000342e001', pg_temp.a(), '01920000-0000-7000-8000-00000342a004', 'MOMENT', 'Festa', current_date, 'DAY', 'PRIVATE', 0);
insert into public.game_completions (id, user_id, user_game_id, completed_on, date_precision, visibility, server_seq)
values ('01920000-0000-7000-8000-00000342c008', pg_temp.a(), '01920000-0000-7000-8000-00000342a003', current_date, 'DAY', 'PRIVATE', 0);
select lives_ok(
  format('select private.claim_event_prize_at(%L, %L, %L, current_date)', pg_temp.a(), 'CABRA_2027', pg_temp.skin('SKIN_CABRA')),
  'duas missões: escolhe a skin');
select throws_ok(
  format('select private.claim_event_prize_at(%L, %L, %L, current_date)', pg_temp.a(), 'CABRA_2027', pg_temp.skin('BANNER_CABRA')),
  '42501', 'você já escolheu o prêmio deste evento', 'um prêmio por edição');

-- O personagem só veste o que foi ganho, e só o dono pede.
set local role authenticated;
select lives_ok($$ select public.set_character(null, '{"outfit": "cyber", "hat": "cyber"}') $$, 'veste a skin ganha');
select throws_ok($$ select public.set_character(null, '{"outfit": "dragao"}') $$, '42501',
  'esta skin ainda não foi conquistada', 'não veste a que não ganhou');
select is(
  (select count(*)::int from jsonb_array_elements(public.my_rewards()) r where r ->> 'type' = 'CHARACTER_SKIN'),
  0, 'skin não entra na lista de títulos e molduras');
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is(
  (select count(*)::int from jsonb_array_elements(public.my_wardrobe() -> 'skins') s where s ->> 'unlocked_at' is not null),
  0, 'o guarda-roupa de B é só dele');
reset role;
set local role anon;
select throws_ok('select public.my_wardrobe()', '42501', null, 'anônimo não lê');
reset role;

select * from finish();
rollback;
