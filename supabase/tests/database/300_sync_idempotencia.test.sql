-- Fase 10 (ADR-058): toda escrita da jornada é idempotente pelo id gerado no cliente.
-- Reenviar a mesma mutação não duplica linha, evento, XP, atividade nem medalha.
-- "snap()" conta tudo isso; depois do reenvio a contagem tem de ser a mesma.

begin;

select plan(34);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');
insert into public.games (id, title) values
  ('01920000-0000-7000-8000-0000000300c1', 'Jogo Catálogo'),
  ('01920000-0000-7000-8000-0000000300c2', 'Jogo Lista de Desejos');

create function pg_temp.snap() returns text language sql as $$
  select format('xp=%s act=%s medalhas=%s jogos=%s concl=%s eventos=%s part=%s sess=%s mom=%s notas=%s plat=%s snaps=%s cols=%s itens=%s wish=%s compras=%s',
    (select count(*) from public.xp_events),
    (select count(*) from public.activities),
    (select count(*) from public.user_platform_achievements),
    (select count(*) from public.user_games),
    (select count(*) from public.game_completions),
    (select count(*) from public.user_game_status_events),
    (select count(*) from public.completion_participants),
    (select count(*) from public.game_sessions),
    (select count(*) from public.game_moments),
    (select count(*) from public.user_game_private_notes),
    (select count(*) from public.user_game_platforms),
    (select count(*) from public.playtime_snapshots),
    (select count(*) from public.collections),
    (select count(*) from public.collection_games),
    (select count(*) from public.wishlist_items),
    (select count(*) from public.game_purchases));
$$;
create function pg_temp.mark() returns void language sql as $$ select set_config('t.snap', pg_temp.snap(), false); $$;
grant execute on function pg_temp.snap(), pg_temp.mark() to authenticated;

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

-- create_manual_game ------------------------------------------------------------------------------

select lives_ok($$ select public.create_manual_game('01920000-0000-7000-8000-0000000300a1', 'Meu Jogo Manual') $$, 'create_manual_game');
select lives_ok($$ select public.create_manual_game('01920000-0000-7000-8000-0000000300a1', 'Meu Jogo Manual') $$, 'create_manual_game repetido');
select is((select count(*)::integer from public.games where id = '01920000-0000-7000-8000-0000000300a1'), 1, 'create_manual_game: uma linha');

-- add_to_library (COMPLETED cria conclusão, XP e atividade) ---------------------------------------------

select pg_temp.mark();
select lives_ok(
  $$ select public.add_to_library('01920000-0000-7000-8000-0000000300b1', '01920000-0000-7000-8000-0000000300a1', 'COMPLETED',
       p_completion_id => '01920000-0000-7000-8000-0000000300e1', p_completed_on => current_date, p_completed_precision => 'DAY') $$,
  'add_to_library com conclusão'
);
select pg_temp.mark();
select lives_ok(
  $$ select public.add_to_library('01920000-0000-7000-8000-0000000300b1', '01920000-0000-7000-8000-0000000300a1', 'COMPLETED',
       p_completion_id => '01920000-0000-7000-8000-0000000300e1', p_completed_on => current_date, p_completed_precision => 'DAY') $$,
  'add_to_library repetido'
);
select is(pg_temp.snap(), current_setting('t.snap'), 'add_to_library: sem duplicar linha, evento, XP, atividade nem medalha');

-- set_status ---------------------------------------------------------------------------------------------

select lives_ok(
  $$ select public.set_status('01920000-0000-7000-8000-0000000300b1', 'PLAYING', '01920000-0000-7000-8000-0000000300f1') $$,
  'set_status'
);
select pg_temp.mark();
select lives_ok(
  $$ select public.set_status('01920000-0000-7000-8000-0000000300b1', 'PLAYING', '01920000-0000-7000-8000-0000000300f1') $$,
  'set_status repetido'
);
select is(pg_temp.snap(), current_setting('t.snap'), 'set_status: o evento não se repete');

-- complete_game --------------------------------------------------------------------------------------------

select lives_ok(
  $$ select public.complete_game('01920000-0000-7000-8000-0000000300b1', '01920000-0000-7000-8000-0000000300e2', 'DAY', current_date) $$,
  'complete_game'
);
select pg_temp.mark();
select lives_ok(
  $$ select public.complete_game('01920000-0000-7000-8000-0000000300b1', '01920000-0000-7000-8000-0000000300e2', 'DAY', current_date) $$,
  'complete_game repetido'
);
select is(pg_temp.snap(), current_setting('t.snap'), 'complete_game: sem segunda conclusão, XP ou atividade');

-- save_completion (com participante por nome) ------------------------------------------------------------------

select lives_ok(
  $$ select public.save_completion('01920000-0000-7000-8000-0000000300e3', '01920000-0000-7000-8000-0000000300b1',
       'DAY', current_date, p_participants => array['Zé', 'Maria'], p_notes => 'nota') $$,
  'save_completion'
);
select pg_temp.mark();
select lives_ok(
  $$ select public.save_completion('01920000-0000-7000-8000-0000000300e3', '01920000-0000-7000-8000-0000000300b1',
       'DAY', current_date, p_participants => array['Zé', 'Maria'], p_notes => 'nota') $$,
  'save_completion repetido'
);
select is(pg_temp.snap(), current_setting('t.snap'), 'save_completion: nem conclusão, nem participante, nem XP, nem atividade repetidos');

-- set_manual_playtime ------------------------------------------------------------------------------------------

select lives_ok(
  $$ select public.set_manual_playtime('01920000-0000-7000-8000-0000000300b1', '01920000-0000-7000-8000-000000030101', 7200) $$,
  'set_manual_playtime'
);
select pg_temp.mark();
select lives_ok(
  $$ select public.set_manual_playtime('01920000-0000-7000-8000-0000000300b1', '01920000-0000-7000-8000-000000030101', 7200) $$,
  'set_manual_playtime repetido'
);
select is(pg_temp.snap(), current_setting('t.snap'), 'set_manual_playtime: um snapshot só');

-- set_featured (estado, naturalmente idempotente) ---------------------------------------------------------------

select lives_ok($$ select public.set_featured('01920000-0000-7000-8000-0000000300b1', 1::smallint) $$, 'set_featured');
select lives_ok($$ select public.set_featured('01920000-0000-7000-8000-0000000300b1', 1::smallint) $$, 'set_featured repetido');

-- Escritas diretas: o mesmo id repetido é recusado (23505) e nada se duplica ------------------------------------

insert into public.game_sessions (id, user_game_id, duration_seconds)
values ('01920000-0000-7000-8000-000000030201', '01920000-0000-7000-8000-0000000300b1', 1800);
insert into public.game_moments (id, user_game_id, title, date_precision)
values ('01920000-0000-7000-8000-000000030202', '01920000-0000-7000-8000-0000000300b1', 'Momento', 'UNKNOWN');
insert into public.user_game_private_notes (id, user_game_id, body)
values ('01920000-0000-7000-8000-000000030203', '01920000-0000-7000-8000-0000000300b1', 'nota privada');
insert into public.user_game_platforms (id, user_game_id, platform_id)
values ('01920000-0000-7000-8000-000000030204', '01920000-0000-7000-8000-0000000300b1', (select id from public.platforms order by id limit 1));
select pg_temp.mark();
select throws_ok(
  $$ insert into public.game_sessions (id, user_game_id, duration_seconds)
     values ('01920000-0000-7000-8000-000000030201', '01920000-0000-7000-8000-0000000300b1', 1800) $$,
  '23505', null, 'sessão repetida: recusada pelo id'
);
select throws_ok(
  $$ insert into public.game_moments (id, user_game_id, title, date_precision)
     values ('01920000-0000-7000-8000-000000030202', '01920000-0000-7000-8000-0000000300b1', 'Momento', 'UNKNOWN') $$,
  '23505', null, 'momento repetido: recusado pelo id'
);
select throws_ok(
  $$ insert into public.user_game_private_notes (id, user_game_id, body)
     values ('01920000-0000-7000-8000-000000030203', '01920000-0000-7000-8000-0000000300b1', 'nota privada') $$,
  '23505', null, 'nota repetida: recusada pelo id'
);
select throws_ok(
  $$ insert into public.user_game_platforms (id, user_game_id, platform_id)
     values ('01920000-0000-7000-8000-000000030204', '01920000-0000-7000-8000-0000000300b1', (select id from public.platforms order by id limit 1)) $$,
  '23505', null, 'plataforma repetida: recusada pelo id'
);
select is(pg_temp.snap(), current_setting('t.snap'), 'escritas diretas repetidas: nada duplicado (XP, atividade e medalha incluídos)');

-- Lixeira ---------------------------------------------------------------------------------------------------------

select lives_ok($$ select public.trash_item('moment', '01920000-0000-7000-8000-000000030202') $$, 'trash_item');
select pg_temp.mark();
select lives_ok($$ select public.trash_item('moment', '01920000-0000-7000-8000-000000030202') $$, 'trash_item repetido');
select is(pg_temp.snap(), current_setting('t.snap'), 'trash_item repetido não muda nada');

-- Coleções ----------------------------------------------------------------------------------------------------------

insert into public.collections (id, name) values ('01920000-0000-7000-8000-000000030301', 'Lista');
select lives_ok(
  $$ select public.add_to_collection('01920000-0000-7000-8000-000000030302', '01920000-0000-7000-8000-000000030301', '01920000-0000-7000-8000-0000000300b1') $$,
  'add_to_collection'
);
select pg_temp.mark();
select lives_ok(
  $$ select public.add_to_collection('01920000-0000-7000-8000-000000030302', '01920000-0000-7000-8000-000000030301', '01920000-0000-7000-8000-0000000300b1') $$,
  'add_to_collection repetido'
);
select is(pg_temp.snap(), current_setting('t.snap'), 'add_to_collection: uma entrada só');

-- Wishlist: "Comprei" --------------------------------------------------------------------------------------------------

insert into public.wishlist_items (id, game_id) values ('01920000-0000-7000-8000-000000030401', '01920000-0000-7000-8000-0000000300c2');
select lives_ok(
  $$ select public.convert_wishlist_item('01920000-0000-7000-8000-000000030401', '01920000-0000-7000-8000-000000030402',
       'BACKLOG', null, 59.9) $$,
  'convert_wishlist_item'
);
select pg_temp.mark();
select lives_ok(
  $$ select public.convert_wishlist_item('01920000-0000-7000-8000-000000030401', '01920000-0000-7000-8000-000000030402',
       'BACKLOG', null, 59.9) $$,
  'convert_wishlist_item repetido'
);
select is(pg_temp.snap(), current_setting('t.snap'), 'convert_wishlist_item: um jogo e uma compra só');

select * from finish();
rollback;
