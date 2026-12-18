-- Fase 14.2A (ADR-071): companheiros de jornada — criação automática, unicidade por nome
-- normalizado, junção, ligação com amigo, privacidade e "Com quem mais zerou".

begin;

select plan(31);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local'),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'c@teste.local');
update public.profiles set username = 'ana_teste' where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
update public.profiles set username = 'bia_teste' where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
update public.profiles set username = 'caio_teste' where id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

insert into public.friendships (requester_id, addressee_id, status) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'ACCEPTED');

insert into public.games (id, title) values
  ('01920000-0000-7000-8000-000000323001', 'Brick by Brick'),
  ('01920000-0000-7000-8000-000000323002', 'Lego Marvel');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

select public.add_to_library('01920000-0000-7000-8000-00000000a001', '01920000-0000-7000-8000-000000323001');
select public.add_to_library('01920000-0000-7000-8000-00000000a002', '01920000-0000-7000-8000-000000323002');

-- Nome novo numa conclusão cria o companheiro, uma vez, sem diferenciar caixa e acento.
select public.save_completion('01920000-0000-7000-8000-00000000b001', '01920000-0000-7000-8000-00000000a001', 'DAY', '2026-01-26', p_mode => 'COOP_ONLINE', p_participants => array['Gih', 'Sônia']);
select public.save_completion('01920000-0000-7000-8000-00000000b002', '01920000-0000-7000-8000-00000000a002', 'DAY', '2026-02-10', p_mode => 'COOP_ONLINE', p_participants => array['GIH', 'sonia']);

select is((select count(*)::int from public.companions), 2, 'grafias iguais viram um só companheiro');
select is((select count(distinct companion_id)::int from public.completion_participants where kind = 'GUEST'), 2, 'os participantes apontam para os 2 companheiros');
select is((select display_name from public.completion_participants where completion_id = '01920000-0000-7000-8000-00000000b002' and display_name = 'GIH'), 'GIH', 'o texto da época é mantido no histórico');
select is((select name from public.companions where name_key = 'gih'), 'Gih', 'o companheiro guarda a primeira grafia');

-- Lista do Salão: contagens.
select results_eq(
  $$ select name, completions_count, games_count from public.list_companions() order by name $$,
  $$ values ('Gih'::text, 2, 2), ('Sônia'::text, 2, 2) $$,
  'list_companions conta conclusões e jogos'
);

-- Jogos com um companheiro.
select is((select count(*)::int from public.companion_completions((select id from public.companions where name_key = 'gih'))), 2, 'companion_completions lista os 2 jogos');
select is((select game_title from public.companion_completions((select id from public.companions where name_key = 'gih')) limit 1), 'Lego Marvel', 'mais recente primeiro');

-- save_companion: cria, edita, recusa nome repetido e id fora de v7.
select lives_ok($$ select public.save_companion('01920000-0000-7000-8000-00000000c001', 'SamuraiK', 'Samurai', 'Joga à noite', '#aa3355', '🗡️') $$, 'cria companheiro');
select is((select nickname from public.companions where id = '01920000-0000-7000-8000-00000000c001'), 'Samurai', 'apelido guardado');
select throws_ok($$ select public.save_companion('01920000-0000-7000-8000-00000000c002', 'samuraik') $$, '23505', null, 'nome repetido (sem caixa) é recusado');
select throws_ok($$ select public.save_companion('00000000-0000-4000-8000-00000000c003', 'Alguém') $$, '22023', null, 'id precisa ser v7');
select throws_ok($$ select public.save_companion('01920000-0000-7000-8000-00000000c004', 'Cor ruim', null, null, 'vermelho') $$, '23514', null, 'cor inválida');
select lives_ok($$ select public.save_companion('01920000-0000-7000-8000-00000000c001', 'SamuraiK', null, 'Nota nova') $$, 'edita o mesmo companheiro');
select is((select note from public.companions where id = '01920000-0000-7000-8000-00000000c001'), 'Nota nova', 'edição aplicada');

-- Junção: "Sônia" e "Sonia2" viram um só, sem duplicar a participação.
select public.save_completion('01920000-0000-7000-8000-00000000b001', '01920000-0000-7000-8000-00000000a001', 'DAY', '2026-01-26', p_participants => array['Gih', 'Sônia', 'Sonia2']);
select is((select count(*)::int from public.companions where name_key in ('sonia', 'sonia2')), 2, 'antes da junção há dois');
select lives_ok($$ select public.merge_companions((select id from public.companions where name_key = 'sonia2'), (select id from public.companions where name_key = 'sonia')) $$, 'junta');
select is((select count(*)::int from public.companions where name_key in ('sonia', 'sonia2')), 1, 'depois da junção há um');
select is((select count(*)::int from public.completion_participants where deleted_at is null and completion_id = '01920000-0000-7000-8000-00000000b001' and companion_id = (select id from public.companions where name_key = 'sonia')), 1, 'a participação não duplica na mesma conclusão');
select lives_ok($$ select public.merge_companions('01920000-0000-7000-8000-00000000dead', (select id from public.companions where name_key = 'sonia')) $$, 'repetir a junção é idempotente');
select throws_ok($$ select public.merge_companions(id, id) from public.companions limit 1 $$, '22023', null, 'não junta consigo mesmo');

-- Ligação com amigo do site: só amigo aceito.
select lives_ok($$ select public.link_companion((select id from public.companions where name_key = 'gih'), 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb') $$, 'liga a um amigo');
select is((select linked_username from public.list_companions() where name = 'Gih'), 'bia_teste', 'o Salão mostra o amigo ligado');
select throws_ok($$ select public.link_companion((select id from public.companions where name_key = 'sonia'), 'cccccccc-cccc-4ccc-8ccc-cccccccccccc') $$, 'P0001', null, 'quem não é amigo não é ligado');
select throws_ok($$ select public.link_companion((select id from public.companions where name_key = 'sonia'), 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb') $$, '23505', null, 'o mesmo amigo não liga a dois companheiros');

-- Apagar: só quem não tem conclusões.
select throws_ok($$ select public.delete_companion((select id from public.companions where name_key = 'gih')) $$, 'P0001', null, 'com conclusões, junte em vez de apagar');
select lives_ok($$ select public.delete_companion('01920000-0000-7000-8000-00000000c001') $$, 'apaga quem não tem conclusões');

-- Estatística "Com quem mais zerou": por companheiro, com o id.
select is((public.stats_completions('year') -> 'companions' -> 0 ->> 'name'), 'Gih', 'estatística: o primeiro companheiro');
select isnt((public.stats_completions('year') -> 'companions' -> 0 ->> 'companion_id'), null, 'estatística traz o id do companheiro');

-- Privacidade: outro usuário não vê nem edita os companheiros do dono.
set local request.jwt.claims to '{"sub": "cccccccc-cccc-4ccc-8ccc-cccccccccccc", "role": "authenticated"}';
select is((select count(*)::int from public.companions), 0, 'RLS: outro usuário não lê companheiros alheios');
select throws_ok($$ select public.companion_completions((select id from public.companions limit 1)) $$, 'P0002', null, 'sem acesso ao companheiro de outro');
select throws_ok($$ insert into public.companions (id, name) values ('01920000-0000-7000-8000-00000000c009', 'Direto') $$, '42501', null, 'escrita direta na tabela é recusada');

select * from finish();
rollback;
