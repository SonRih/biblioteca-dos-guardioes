-- Fase 9.1B (doc 18): "Com quem mais zerou" soma amigos que confirmaram a participação
-- aos nomes soltos; pendente e recusado nunca entram; bloqueio tira o amigo.

begin;

select plan(7);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local'),
  ('dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'd@teste.local');
update public.profiles set display_name = 'Bia' where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
update public.profiles set display_name = 'Davi' where id = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
insert into public.games (id, title) values ('01920000-0000-7000-8000-0000000009c1', 'Jogo Coop');
insert into public.user_games (id, user_id, game_id, status, visibility) values
  ('01920000-0000-7000-8000-00000009a001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   '01920000-0000-7000-8000-0000000009c1', 'PLAYING', 'PRIVATE');
insert into public.friendships (requester_id, addressee_id, status) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'ACCEPTED'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'ACCEPTED');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

-- Conclusão 1: nome solto "bia" + amigo Bia. Conclusão 2: só o amigo Bia. D fica pendente.
select public.save_completion('01920000-0000-7000-8000-00000009b001', '01920000-0000-7000-8000-00000009a001',
  'DAY', '2026-05-01', p_participants => array['bia'],
  p_friend_ids => array['bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'dddddddd-dddd-4ddd-8ddd-dddddddddddd']::uuid[]);
select public.save_completion('01920000-0000-7000-8000-00000009b002', '01920000-0000-7000-8000-00000009a001',
  'DAY', '2026-06-01', p_friend_ids => array['bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb']::uuid[]);

select is(
  (select jsonb_agg(e - 'companion_id') from jsonb_array_elements(public.stats_completions('year') -> 'companions') e),
  '[{"name": "bia", "count": 1}]'::jsonb,
  'antes do aceite só o nome solto conta (pendente não entra)'
);

set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select public.respond_participation(participant_id, true) from public.my_participation_invites();
set local request.jwt.claims to '{"sub": "dddddddd-dddd-4ddd-8ddd-dddddddddddd", "role": "authenticated"}';
select public.respond_participation(participant_id, false) from public.my_participation_invites();

set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select results_eq(
  $$ select (e ->> 'count')::integer from jsonb_array_elements(public.stats_completions('year') -> 'companions') e $$,
  $$ values (2) $$,
  'Bia amiga soma ao nome solto da mesma pessoa: 2 conclusões, sem contar duas vezes na mesma'
);
select is(
  jsonb_array_length(public.stats_completions('year') -> 'companions'), 1,
  'recusado (Davi) nunca aparece'
);

select public.block_user('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
select is(
  (select lower(e ->> 'name') || ':' || (e ->> 'count')
   from jsonb_array_elements(public.stats_completions('year') -> 'companions') e), 'bia:2',
  'bloquear vira nome solto com o nome da época (ADR-014): segue contando, sem vínculo com o perfil'
);

select has_function('private', 'confirmed_companions', array['uuid[]'], 'helper existe');
select is(
  (select count(*)::integer from pg_proc where proname = 'confirmed_companions'
    and has_function_privilege('anon', oid, 'execute')),
  0, 'anônimo não executa o helper'
);
reset role;
select is(
  (select count(*)::integer from public.completion_participants where kind = 'USER'), 1,
  'bloquear desfaz o vínculo da Bia; só a recusa do Davi segue como USER'
);

select * from finish();
rollback;
