-- Fase 9C (ADR-035, ADR-057): atividades geradas por triggers com idempotência,
-- visibilidade calculada na leitura (reclassificação de cada elo da cadeia, lixeira,
-- preferências), importação sem atividade, payload sem conteúdo privado, reações e
-- comentários (só quem vê, bloqueio, limite, exclusão de conta) e social sem XP.

begin;

select plan(79);

select is((select count(*)::integer from public.activities), 0, 'o feed começa vazio (sem atividades retroativas)');

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local'),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'c@teste.local');

insert into public.games (id, title) values
  ('01920000-0000-7000-8000-0000000007c1', 'Jogo do Feed'),
  ('01920000-0000-7000-8000-0000000007c2', 'Outro Jogo');
insert into public.user_games (id, user_id, game_id, status, visibility) values
  ('01920000-0000-7000-8000-00000007a001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   '01920000-0000-7000-8000-0000000007c1', 'PLAYING', 'PUBLIC'),
  ('01920000-0000-7000-8000-00000007a002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   '01920000-0000-7000-8000-0000000007c2', 'PLAYING', 'PUBLIC');
update public.user_settings set library_visibility = 'PUBLIC', achievements_visibility = 'FRIENDS'
where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
-- A é amiga de B; C é estranho.
insert into public.friendships (requester_id, addressee_id, status) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'ACCEPTED');

-- O cenário (amizade, jogos) já gerou medalhas e XP: o teste parte do feed limpo.
delete from public.activities;
-- Nível e medalhas do motor de XP ficam desligados até a seção própria deles.
insert into public.feed_preferences (user_id, level_up, platform_achievement)
values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', false, false);


-- Geração -------------------------------------------------------------------------------------------

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select lives_ok(
  $$ select public.save_completion('01920000-0000-7000-8000-00000007b001', '01920000-0000-7000-8000-00000007a001',
       'DAY', (now() at time zone 'America/Sao_Paulo')::date, p_visibility => 'PUBLIC', p_notes => 'segredo da observação') $$,
  'A conclui o jogo (recente, pública)'
);
select results_eq(
  $$ select type::text, source_type, (payload ->> 'ordinal')::integer from public.activities $$,
  $$ values ('COMPLETION'::text, 'completion'::text, 1) $$,
  'a primeira conclusão gera COMPLETION'
);
select lives_ok(
  $$ select public.save_completion('01920000-0000-7000-8000-00000007b001', '01920000-0000-7000-8000-00000007a001',
       'DAY', (now() at time zone 'America/Sao_Paulo')::date, p_rating => 8::smallint) $$,
  'editar a conclusão não gera outra atividade'
);
select is((select count(*)::integer from public.activities), 1, 'idempotente por fonte');
select lives_ok(
  $$ select public.save_completion('01920000-0000-7000-8000-00000007b002', '01920000-0000-7000-8000-00000007a001',
       'DAY', (now() at time zone 'America/Sao_Paulo')::date, p_visibility => 'PUBLIC', p_mode => 'COOP_ONLINE') $$,
  'A zera de novo (replay)'
);
select results_eq(
  $$ select type::text, (payload ->> 'ordinal')::integer from public.activities order by (payload ->> 'ordinal')::integer $$,
  $$ values ('COMPLETION'::text, 1), ('REPLAY_COMPLETION'::text, 2) $$,
  'o replay gera REPLAY_COMPLETION com o ordinal'
);
select lives_ok(
  $$ select public.save_completion('01920000-0000-7000-8000-00000007b003', '01920000-0000-7000-8000-00000007a002',
       'YEAR', '2015-01-01', p_visibility => 'PUBLIC') $$,
  'A lança uma conclusão antiga'
);
select is(
  (select count(*)::integer from public.activities where user_game_id = '01920000-0000-7000-8000-00000007a002'),
  0, 'conclusão antiga não vira atividade (antienchente)'
);
select is(
  (select count(*)::integer from public.activities where payload::text ilike '%segredo%'), 0,
  'o payload nunca carrega observações'
);
select is(
  (select count(*)::integer from public.activities a
   where exists (select 1 from jsonb_object_keys(a.payload) k where k not in ('game_id', 'ordinal', 'level', 'achievement_id', 'tier'))),
  0, 'o payload só tem ids e contagens'
);

-- Importação: sem atividade -----------------------------------------------------------------------

reset role;
insert into public.game_completions (id, user_id, user_game_id, completed_on, date_precision, visibility, origin)
values ('01920000-0000-7000-8000-00000007b004', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        '01920000-0000-7000-8000-00000007a002', (now() at time zone 'America/Sao_Paulo')::date, 'DAY', 'PUBLIC', 'IMPORT');
select is(
  (select count(*)::integer from public.activities where source_id = '01920000-0000-7000-8000-00000007b004'),
  0, 'fonte importada não gera atividade'
);

-- Visibilidade na leitura: dono, amigo, estranho ---------------------------------------------------------

set local role authenticated;
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is((select count(*)::integer from public.feed('FRIENDS')), 2, 'o amigo vê as duas atividades públicas no feed');
select is((select count(*)::integer from public.feed('ME')), 0, 'o filtro "só eu" não traz as de amigos');
select is((select count(*)::integer from public.feed('ALL')), 2, 'todas = amigos e você');

set local request.jwt.claims to '{"sub": "cccccccc-cccc-4ccc-8ccc-cccccccccccc", "role": "authenticated"}';
select is((select count(*)::integer from public.feed('ALL')), 0, 'o estranho não tem amigos: feed vazio');
select is(
  (select count(*)::integer from public.activities), 2,
  'o estranho lê as atividades PÚBLICAS pela RLS (como lê o perfil público)'
);

set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select is((select count(*)::integer from public.feed('ME')), 2, 'A vê as próprias');
select is((select count(*)::integer from public.feed('FRIENDS')), 0, 'A sem atividades de amigos');

-- Reclassificação de cada elo da cadeia ----------------------------------------------------------------

select lives_ok(
  $$ select public.save_completion('01920000-0000-7000-8000-00000007b001', '01920000-0000-7000-8000-00000007a001',
       'DAY', (now() at time zone 'America/Sao_Paulo')::date, p_visibility => 'FRIENDS') $$,
  'A rebaixa a conclusão para FRIENDS'
);
set local request.jwt.claims to '{"sub": "cccccccc-cccc-4ccc-8ccc-cccccccccccc", "role": "authenticated"}';
select is((select count(*)::integer from public.activities), 1, 'FRIENDS some para o estranho (sobra só o replay público)');
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is((select count(*)::integer from public.feed('FRIENDS')), 2, 'e continua para o amigo');

set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select lives_ok(
  $$ select public.save_completion('01920000-0000-7000-8000-00000007b001', '01920000-0000-7000-8000-00000007a001',
       'DAY', (now() at time zone 'America/Sao_Paulo')::date, p_visibility => 'PRIVATE') $$,
  'A rebaixa a conclusão para PRIVATE'
);
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is((select count(*)::integer from public.feed('FRIENDS')), 1, 'PRIVATE some para o amigo');
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select is((select count(*)::integer from public.feed('ME')), 2, 'o dono continua vendo a própria');
select lives_ok(
  $$ select public.save_completion('01920000-0000-7000-8000-00000007b001', '01920000-0000-7000-8000-00000007a001',
       'DAY', (now() at time zone 'America/Sao_Paulo')::date, p_visibility => 'PUBLIC') $$,
  'A devolve a conclusão para PUBLIC'
);
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is((select count(*)::integer from public.feed('FRIENDS')), 2, 'a atividade volta (calculada na leitura)');

-- Jogo (user_game) PRIVATE
reset role;
update public.user_games set visibility = 'PRIVATE' where id = '01920000-0000-7000-8000-00000007a001';
set local role authenticated;
select is((select count(*)::integer from public.feed('FRIENDS')), 0, 'rebaixar o jogo esconde as duas');
reset role;
update public.user_games set visibility = 'PUBLIC' where id = '01920000-0000-7000-8000-00000007a001';

-- Biblioteca PRIVATE
update public.user_settings set library_visibility = 'PRIVATE' where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
set local role authenticated;
select is((select count(*)::integer from public.feed('FRIENDS')), 0, 'rebaixar a biblioteca esconde');
reset role;
update public.user_settings set library_visibility = 'PUBLIC' where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

-- Lixeira esconde; restaurar mostra
update public.game_completions set deleted_at = now() where id = '01920000-0000-7000-8000-00000007b002';
set local role authenticated;
select is((select count(*)::integer from public.feed('FRIENDS')), 1, 'fonte na lixeira esconde a atividade');
reset role;
update public.game_completions set deleted_at = null where id = '01920000-0000-7000-8000-00000007b002';
set local role authenticated;
select is((select count(*)::integer from public.feed('FRIENDS')), 2, 'restaurar mostra de novo');

-- Preferências ---------------------------------------------------------------------------------------------

set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select is(public.my_feed_preferences() -> 'confirmed', 'false'::jsonb, 'antes da etapa de feed, não confirmado');
select is(public.my_feed_preferences() #>> '{types,COMPLETION}', 'true', 'padrão: conclusão ligada');
select is(public.my_feed_preferences() #>> '{types,MOMENT}', 'false', 'padrão: momento desligado');
select throws_ok($$ select public.set_feed_preferences('{"INEXISTENTE": true}') $$, '22P02', null, 'tipo desconhecido é recusado');
select throws_ok($$ select public.set_feed_preferences('{"COMPLETION": "sim"}') $$, '22023', null, 'valor precisa ser booleano');
select is(
  public.set_feed_preferences('{"COMPLETION": false, "MOMENT": true}') #>> '{types,COMPLETION}', 'false',
  'desligar COMPLETION'
);
select is(public.my_feed_preferences() -> 'confirmed', 'true'::jsonb, 'a escolha marca a etapa como confirmada');
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is(
  (select count(*)::integer from public.feed('FRIENDS')), 1,
  'tipo desligado esconde as existentes desse tipo (só o replay segue)'
);
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select lives_ok($$ select public.set_feed_preferences('{"COMPLETION": true}') $$, 'religar COMPLETION');
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is((select count(*)::integer from public.feed('FRIENDS')), 2, 'religar mostra de novo');

-- Medalhas: seção achievements_visibility (A = FRIENDS) e importação ----------------------------------------

reset role;
update public.feed_preferences set platform_achievement = true where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
insert into public.user_platform_achievements (user_id, achievement_id, tier, evidence)
select 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', pa.id, 'GOLD', '{"value": 5, "threshold": 1, "imported": 0}'
from public.platform_achievements pa order by pa.key limit 1;
insert into public.user_platform_achievements (user_id, achievement_id, tier, evidence)
select 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', pa.id, 'GOLD', '{"value": 5, "threshold": 5, "imported": 5}'
from public.platform_achievements pa order by pa.key offset 1 limit 1;
select is(
  (select count(*)::integer from public.activities where type = 'PLATFORM_ACHIEVEMENT'), 1,
  'medalha manual gera atividade; a liberada só por importação, não'
);
set local role authenticated;
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is(
  (select count(*)::integer from public.feed('FRIENDS') where type = 'PLATFORM_ACHIEVEMENT'), 1,
  'o amigo vê a medalha (seção em FRIENDS)'
);
set local request.jwt.claims to '{"sub": "cccccccc-cccc-4ccc-8ccc-cccccccccccc", "role": "authenticated"}';
select is(
  (select count(*)::integer from public.activities where type = 'PLATFORM_ACHIEVEMENT'), 0,
  'o estranho não vê a medalha de uma seção só para amigos'
);
reset role;
update public.user_settings set achievements_visibility = 'PRIVATE' where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
set local role authenticated;
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is(
  (select count(*)::integer from public.feed('FRIENDS') where type = 'PLATFORM_ACHIEVEMENT'), 0,
  'rebaixar a seção de medalhas esconde a atividade'
);

-- Conquistas do jogo: uma atividade por jogo e dia -----------------------------------------------------------

set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
insert into public.user_game_achievements (id, user_game_id, custom_name, date_precision) values
  ('01920000-0000-7000-8000-00000007e001', '01920000-0000-7000-8000-00000007a001', 'Platina', 'UNKNOWN'),
  ('01920000-0000-7000-8000-00000007e002', '01920000-0000-7000-8000-00000007a001', 'Segredo', 'UNKNOWN'),
  ('01920000-0000-7000-8000-00000007e003', '01920000-0000-7000-8000-00000007a001', 'Chefe final', 'UNKNOWN');
select is(
  (select count(*)::integer from public.activities where type = 'GAME_ACHIEVEMENTS_DAILY'), 1,
  'três conquistas no mesmo dia viram uma atividade'
);
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is(
  (select achievement_count from public.feed('FRIENDS') where type = 'GAME_ACHIEVEMENTS_DAILY'), 3,
  'o card traz a contagem (não os nomes)'
);

-- Reações ------------------------------------------------------------------------------------------------------

select is(
  public.react_activity((select activity_id from public.feed('FRIENDS') where type = 'COMPLETION'), true), 1,
  'B curte a atividade de A'
);
select is(
  public.react_activity((select activity_id from public.feed('FRIENDS') where type = 'COMPLETION'), true), 1,
  'curtir de novo é idempotente'
);
select is(
  (select i_reacted from public.feed('FRIENDS') where type = 'COMPLETION'), true, 'o card mostra que B curtiu'
);
set local request.jwt.claims to '{"sub": "cccccccc-cccc-4ccc-8ccc-cccccccccccc", "role": "authenticated"}';
select throws_ok(
  $$ select public.react_activity((select id from public.activities where type = 'COMPLETION'), true) $$,
  'P0002', null, 'quem não é amigo não reage (nem a uma atividade pública)'
);
select throws_ok(
  $$ select public.add_comment((select id from public.activities where type = 'COMPLETION'), 'oi') $$,
  'P0002', null, 'nem comenta'
);
select is((select count(*)::integer from public.reactions), 0, 'quem está fora do círculo (estranho) não lê curtidas, mesmo de atividade pública') ;

-- Comentários ----------------------------------------------------------------------------------------------------

set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select throws_ok(
  $$ select public.add_comment((select id from public.activities where type = 'COMPLETION'), '   ') $$,
  '22023', null, 'comentário vazio'
);
select throws_ok(
  $$ select public.add_comment((select id from public.activities where type = 'COMPLETION'), repeat('x', 1001)) $$,
  '22023', null, 'comentário com mais de 1000 caracteres'
);
select throws_ok(
  $$ select public.add_comment((select id from public.activities where type = 'COMPLETION'), E'oi\x01') $$,
  '22023', null, 'caractere de controle é recusado (texto puro)'
);
select lives_ok(
  $$ select public.add_comment((select id from public.activities where type = 'COMPLETION'), '  Parabéns!  ') $$,
  'B comenta'
);
select results_eq(
  $$ select body, can_delete from public.activity_comments((select id from public.activities where type = 'COMPLETION')) $$,
  $$ values ('Parabéns!'::text, true) $$,
  'o comentário é guardado sem espaços e o autor pode apagar'
);
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select is(
  (select can_delete from public.activity_comments((select id from public.activities where type = 'COMPLETION'))),
  true, 'o dono da atividade pode apagar qualquer comentário nela'
);
select is((public.social_counters() ->> 'feed_news')::integer, 2, 'A tem uma curtida e um comentário novos');
select lives_ok($$ select public.mark_feed_seen() $$, 'A vê as novidades');
select is((public.social_counters() ->> 'feed_news')::integer, 0, 'o contador zera');

-- Social não gera XP -------------------------------------------------------------------------------------------------

reset role;
select is(
  (select count(*)::integer from public.xp_events where source_type not in ('COMPLETION', 'COMPLETION_REPLAY', 'MILESTONE')
     and user_id in ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb')
     and source_type in ('REACTION', 'COMMENT', 'FRIENDSHIP')),
  0, 'reação, comentário e amizade não geram XP (ADR-028)'
);

-- Apagar comentário -------------------------------------------------------------------------------------------------

set local role authenticated;
set local request.jwt.claims to '{"sub": "cccccccc-cccc-4ccc-8ccc-cccccccccccc", "role": "authenticated"}';
select throws_ok(
  $$ select public.delete_comment((select id from public.comments)) $$, 'P0002', null,
  'terceiro não apaga comentário alheio'
);
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select lives_ok($$ select public.delete_comment((select id from public.comments)) $$, 'o dono da atividade apaga o comentário de B');
select is((select count(*)::integer from public.comments), 0, 'comentário apagado de vez');

-- Bloqueio: não interage e não vê o outro -------------------------------------------------------------------------------

set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select lives_ok(
  $$ select public.add_comment((select id from public.activities where type = 'COMPLETION'), 'ainda aqui') $$,
  'B comenta de novo'
);
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select lives_ok($$ select public.block_user('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb') $$, 'A bloqueia B');
select is((select count(*)::integer from public.comments), 0, 'A não vê mais o comentário de B');
select is((public.social_counters() ->> 'feed_news')::integer, 0, 'nem conta como novidade');
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is((select count(*)::integer from public.feed('ALL')), 0, 'B perde o feed de A (bloquear desfaz a amizade)');
select throws_ok(
  $$ select public.react_activity((select id from public.activities where type = 'COMPLETION'), true) $$,
  'P0002', null, 'B bloqueado não reage'
);

-- Limites ----------------------------------------------------------------------------------------------------------------

reset role;
insert into public.friendships (requester_id, addressee_id, status) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'ACCEPTED');
insert into private.social_rate_events (user_id, action)
select 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'comment' from generate_series(1, 60);
insert into private.social_rate_events (user_id, action)
select 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'reaction' from generate_series(1, 200);
set local role authenticated;
set local request.jwt.claims to '{"sub": "cccccccc-cccc-4ccc-8ccc-cccccccccccc", "role": "authenticated"}';
select throws_ok(
  $$ select public.add_comment((select id from public.activities where type = 'COMPLETION'), 'oi') $$,
  'P0001', null, 'limite diário de comentários'
);
select throws_ok(
  $$ select public.react_activity((select id from public.activities where type = 'COMPLETION'), true) $$,
  'P0001', null, 'limite diário de reações'
);

-- Anônimo ----------------------------------------------------------------------------------------------------------------------

set local role anon;
select throws_ok($$ select * from public.activities $$, '42501', null, 'anônimo não lê atividades');
select throws_ok($$ select * from public.feed() $$, '42501', null, 'anônimo não chama o feed');

-- Apagar de vez a fonte leva a atividade; excluir a conta apaga os comentários ---------------------------------------------

reset role;
delete from public.game_completions where id = '01920000-0000-7000-8000-00000007b002';
select is(
  (select count(*)::integer from public.activities where source_id = '01920000-0000-7000-8000-00000007b002'), 0,
  'apagar a conclusão de vez leva a atividade'
);
insert into public.comments (activity_id, author_id, body)
select id, 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'comentário do C' from public.activities where type = 'COMPLETION';
delete from auth.users where id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
select is(
  (select count(*)::integer from public.comments where author_id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'), 0,
  'os comentários de quem exclui a conta são apagados'
);
select is(
  (select count(*)::integer from public.activities where type = 'COMPLETION'), 1,
  'e a atividade do dono segue'
);

select * from finish();
rollback;
