-- Fase 10 (ADR-058): sync_pull (só do próprio usuário, cursor, paginação, tombstones) e as
-- escritas com base de conflito (sync_set_status, sync_update_user_game).

begin;

select plan(28);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');
insert into public.games (id, title) values
  ('01920000-0000-7000-8000-0000000301c1', 'Jogo 1'),
  ('01920000-0000-7000-8000-0000000301c2', 'Jogo 2');
insert into public.user_games (id, user_id, game_id, status, visibility) values
  ('01920000-0000-7000-8000-0000000301a1', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-0000000301c1', 'PLAYING', 'PUBLIC'),
  ('01920000-0000-7000-8000-0000000301a2', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '01920000-0000-7000-8000-0000000301c2', 'PLAYING', 'PRIVATE');
insert into public.game_moments (id, user_id, user_game_id, title, date_precision) values
  ('01920000-0000-7000-8000-0000000301b1', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '01920000-0000-7000-8000-0000000301a1', 'Momento A', 'UNKNOWN'),
  ('01920000-0000-7000-8000-0000000301b2', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '01920000-0000-7000-8000-0000000301a2', 'Momento B', 'UNKNOWN');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

-- sync_pull ---------------------------------------------------------------------------------------------------

select ok(
  (select bool_and((e -> 'r' ->> 'user_id') = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')
   from jsonb_array_elements(public.sync_pull(0, 1000) -> 'rows') e),
  'o pull de A só traz linhas de A'
);
select is(
  (select count(*)::integer from jsonb_array_elements(public.sync_pull(0, 1000) -> 'rows') e
   where e ->> 't' = 'game_moments' and e -> 'r' ->> 'title' = 'Momento B'),
  0, 'nada de B chega para A'
);
select ok((public.sync_pull(0, 1000) -> 'progress') is not null, 'a primeira página traz XP e medalhas (só leitura)');
select is(public.sync_pull(0, 1000, false) -> 'progress', 'null'::jsonb, 'sem pedir progresso, não vem');

-- Paginação por cursor, sem repetir nem perder linhas.
create temp table pages (n int, seqs bigint[]) on commit drop;
grant all on pages to authenticated;
do $$
declare
  v_cursor bigint := 0;
  v_page jsonb;
  v_n integer := 0;
begin
  loop
    v_page := public.sync_pull(v_cursor, 2, false);
    v_n := v_n + 1;
    insert into pages select v_n, array(select (e ->> 'seq')::bigint from jsonb_array_elements(v_page -> 'rows') e);
    v_cursor := (v_page ->> 'cursor')::bigint;
    exit when not (v_page ->> 'has_more')::boolean or v_n > 50;
  end loop;
end $$;
select ok((select count(*) from pages) > 1, 'o pull pagina (várias páginas com limite 2)');
select is(
  (select count(*)::integer from (select unnest(seqs) s from pages) x),
  (select count(distinct s)::integer from (select unnest(seqs) s from pages) x),
  'nenhuma linha se repete entre as páginas'
);
select is(
  (select count(*)::integer from (select unnest(seqs) s from pages) x),
  (select count(*)::integer from jsonb_array_elements(public.sync_pull(0, 1000, false) -> 'rows') e),
  'as páginas somam todas as linhas'
);
select ok(
  (select bool_and(seqs[1] <= seqs[array_upper(seqs, 1)]) from pages where array_length(seqs, 1) > 0),
  'cada página vem em ordem de server_seq'
);

-- Cursor: depois do último, nada novo; uma mudança aparece com seq maior.
select is(
  jsonb_array_length(public.sync_pull((public.sync_pull(0, 1000, false) ->> 'cursor')::bigint, 100, false) -> 'rows'),
  0, 'com o cursor no fim, o pull vem vazio'
);
select lives_ok(
  $$ select public.trash_item('moment', '01920000-0000-7000-8000-0000000301b1') $$,
  'A joga o momento na lixeira'
);
select is(
  (select e -> 'r' ->> 'id' from jsonb_array_elements(public.sync_pull(0, 1000, false) -> 'rows') e
   where e ->> 't' = 'game_moments' and e -> 'r' ->> 'deleted_at' is not null),
  '01920000-0000-7000-8000-0000000301b1',
  'o tombstone (deleted_at) chega pelo pull'
);

-- B só recebe o que é de B.
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select ok(
  (select bool_and((e -> 'r' ->> 'user_id') = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb')
   from jsonb_array_elements(public.sync_pull(0, 1000) -> 'rows') e),
  'o pull de B só traz linhas de B'
);
set local role anon;
select throws_ok($$ select public.sync_pull(0, 10) $$, '42501', null, 'anônimo não chama o pull');
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

-- sync_set_status ------------------------------------------------------------------------------------------------

select is(
  public.sync_set_status('01920000-0000-7000-8000-0000000301a1', 'ON_HOLD', '01920000-0000-7000-8000-0000000301e1', 'PLAYING', 'TAKING_BREAK') ->> 'result',
  'APPLIED', 'status com a base certa é aplicado'
);
select is(
  public.sync_set_status('01920000-0000-7000-8000-0000000301a1', 'ON_HOLD', '01920000-0000-7000-8000-0000000301e1', 'PLAYING', 'TAKING_BREAK') ->> 'result',
  'APPLIED', 'o reenvio do mesmo evento não repete nada'
);
select is(
  (select count(*)::integer from public.user_game_status_events where id = '01920000-0000-7000-8000-0000000301e1'),
  1, 'um evento só'
);
-- Outro aparelho já mudou para DROPPED; este achava que era ON_HOLD e quer PLAYING.
select public.set_status('01920000-0000-7000-8000-0000000301a1', 'DROPPED', '01920000-0000-7000-8000-0000000301e2');
select is(
  public.sync_set_status('01920000-0000-7000-8000-0000000301a1', 'PLAYING', '01920000-0000-7000-8000-0000000301e3', 'ON_HOLD') -> 'conflicts' -> 'status' ->> 'server',
  'DROPPED', 'mudou nos dois lados para valores diferentes: CONFLICT com a versão do servidor'
);
select is(
  (select status::text from public.user_games where id = '01920000-0000-7000-8000-0000000301a1'),
  'DROPPED', 'no conflito nada é sobrescrito'
);
select is(
  public.sync_set_status('01920000-0000-7000-8000-0000000301a1', 'DROPPED', '01920000-0000-7000-8000-0000000301e4', 'ON_HOLD') ->> 'result',
  'APPLIED', 'se o servidor já está no valor desejado, não há conflito'
);

-- sync_update_user_game ----------------------------------------------------------------------------------------------

create temp table base (v integer) on commit drop;
grant all on base to authenticated;
insert into base select row_version from public.user_games where id = '01920000-0000-7000-8000-0000000301a1';

select is(
  public.sync_update_user_game('01920000-0000-7000-8000-0000000301a1', (select v from base),
    '{"rating": null}'::jsonb, '{"rating": 8}'::jsonb) ->> 'result',
  'APPLIED', 'versão igual: aplica'
);
select is(
  (select rating::integer from public.user_games where id = '01920000-0000-7000-8000-0000000301a1'), 8, 'nota gravada'
);
-- Aparelho antigo (base v) muda a resenha: o servidor não mexeu na resenha, mescla campo a campo.
select is(
  public.sync_update_user_game('01920000-0000-7000-8000-0000000301a1', (select v from base),
    '{"review": null}'::jsonb, '{"review": "ótimo"}'::jsonb) ->> 'result',
  'APPLIED', 'base antiga, campo que o servidor não mudou: mescla'
);
select is(
  (select rating::integer from public.user_games where id = '01920000-0000-7000-8000-0000000301a1'), 8, 'a nota do outro lado fica'
);
-- Aparelho antigo muda a nota para 5, mas o servidor já tem 8 (base nula): CONFLICT, nada aplicado.
select is(
  public.sync_update_user_game('01920000-0000-7000-8000-0000000301a1', (select v from base),
    '{"rating": null}'::jsonb, '{"rating": 5}'::jsonb) -> 'conflicts' -> 'rating' ->> 'server',
  '8.0', 'avaliação mudada nos dois lados: conflito para o usuário'
);
select is(
  (select rating::integer from public.user_games where id = '01920000-0000-7000-8000-0000000301a1'), 8, 'conflito não sobrescreve'
);
-- Visibilidade: a mais restritiva vence.
update public.user_games set visibility = 'PRIVATE' where id = '01920000-0000-7000-8000-0000000301a1';
select is(
  public.sync_update_user_game('01920000-0000-7000-8000-0000000301a1', (select v from base),
    '{"visibility": "PUBLIC"}'::jsonb, '{"visibility": "FRIENDS"}'::jsonb) ->> 'visibility',
  'PRIVATE', 'visibilidade: vence a mais restritiva (a do servidor)'
);
select throws_ok(
  $$ select public.sync_update_user_game('01920000-0000-7000-8000-0000000301a1', 1, '{}'::jsonb, '{"status": "DROPPED"}'::jsonb) $$,
  '22023', null, 'campo fora da lista é recusado'
);
select throws_ok(
  $$ select public.sync_update_user_game('01920000-0000-7000-8000-0000000301a2', 1, '{}'::jsonb, '{"rating": 3}'::jsonb) $$,
  'P0002', null, 'jogo de outra pessoa: não encontrado (IDOR)'
);

select * from finish();
rollback;
