-- Fase 5B: momentos ligados a conclusões, conquistas com ícone https e miniaturas
-- de capturas no Storage (ADR-015, ADR-027, ADR-042).

begin;

select plan(24);

-- DELETE em storage.objects só passa com a flag que o storage-api liga; aqui ela
-- simula o storage-api, para que a RLS de DELETE seja o que está sob teste.
set local storage.allow_delete_query = 'true';

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@teste.local');
insert into public.games (id, title) values
  ('01920000-0000-7000-8000-0000000000c1', 'Alan Wake'),
  ('01920000-0000-7000-8000-0000000000c2', 'Counter-Strike 2');

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';

insert into public.user_games (id, game_id, status)
values ('01920000-0000-7000-8000-00000000a001', '01920000-0000-7000-8000-0000000000c1', 'PLAYING');
insert into public.user_games (id, game_id, status, tracking_mode)
values ('01920000-0000-7000-8000-00000000a002', '01920000-0000-7000-8000-0000000000c2', 'PLAYING', 'OPEN_ENDED');
select public.save_completion(
  '01920000-0000-7000-8000-00000000c001', '01920000-0000-7000-8000-00000000a001', 'YEAR', '2015-01-01');

-- Momentos ------------------------------------------------------------------------------------------------------

select lives_ok(
  $$ insert into public.game_moments (id, user_game_id, type, title, occurred_on, date_precision, completion_id)
     values ('01920000-0000-7000-8000-00000000d001', '01920000-0000-7000-8000-00000000a001', 'MOMENT',
             'O farol', '2015-01-01', 'YEAR', '01920000-0000-7000-8000-00000000c001') $$,
  'momento ligado a uma conclusão do mesmo jogo'
);
select throws_ok(
  $$ insert into public.game_moments (id, user_game_id, type, title, date_precision, completion_id)
     values ('01920000-0000-7000-8000-00000000d002', '01920000-0000-7000-8000-00000000a002', 'MILESTONE',
             'Diamante', 'UNKNOWN', '01920000-0000-7000-8000-00000000c001') $$,
  '23503', null, 'conclusão de outro jogo é recusada'
);
select lives_ok(
  $$ insert into public.game_moments (id, user_game_id, type, title, occurred_on, date_precision)
     values ('01920000-0000-7000-8000-00000000d003', '01920000-0000-7000-8000-00000000a002', 'MILESTONE',
             'Cheguei ao Diamante', '2026-09-01', 'MONTH') $$,
  'marco de jogo contínuo, com data parcial'
);
select throws_ok(
  $$ update public.game_moments set completion_id = '01920000-0000-7000-8000-00000000c001'
     where id = '01920000-0000-7000-8000-00000000d003' $$,
  '23503', null, 'editar o vínculo também respeita o jogo'
);
select lives_ok(
  $$ update public.game_moments set completion_id = null where id = '01920000-0000-7000-8000-00000000d001' $$,
  'desvincular é permitido'
);

-- Conquistas manuais ----------------------------------------------------------------------------------------------

select lives_ok(
  $$ insert into public.user_game_achievements (id, user_game_id, custom_name, unlocked_on, date_precision, icon_url)
     values ('01920000-0000-7000-8000-00000000f001', '01920000-0000-7000-8000-00000000a001', 'Caçador de garrafas',
             '2015-01-01', 'YEAR', 'https://exemplo.local/icone.png') $$,
  'conquista manual com ícone https'
);
select throws_ok(
  $$ insert into public.user_game_achievements (id, user_game_id, custom_name, date_precision, icon_url)
     values ('01920000-0000-7000-8000-00000000f002', '01920000-0000-7000-8000-00000000a001', 'X', 'UNKNOWN',
             'http://exemplo.local/icone.png') $$,
  '23514', null, 'ícone só por https'
);
select throws_ok(
  $$ insert into public.user_game_achievements (id, user_game_id, custom_name, date_precision, icon_url)
     values ('01920000-0000-7000-8000-00000000f003', '01920000-0000-7000-8000-00000000a001', 'X', 'UNKNOWN',
             'javascript:alert(1)') $$,
  '23514', null, 'esquema perigoso é recusado'
);
select throws_ok(
  $$ insert into public.user_game_achievements (id, user_game_id, custom_name, date_precision, icon_url)
     values ('01920000-0000-7000-8000-00000000f004', '01920000-0000-7000-8000-00000000a001', 'X', 'UNKNOWN',
             'https://a.local/"><script>') $$,
  '23514', null, 'URL com aspas ou sinais de tag é recusada'
);

-- Capturas e miniaturas ---------------------------------------------------------------------------------------------

insert into public.captures (id, user_game_id, mime_type, size_bytes, width, height, date_precision, has_thumbnail)
values ('01920000-0000-7000-8000-0000000000e1', '01920000-0000-7000-8000-00000000a001', 'image/png', 2048, 1920, 1080,
        'UNKNOWN', true);
select results_eq(
  $$ select storage_path, thumb_path from public.captures where id = '01920000-0000-7000-8000-0000000000e1' $$,
  $$ values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/captures/01920000-0000-7000-8000-0000000000e1.png',
             'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/captures/01920000-0000-7000-8000-0000000000e1.thumb.webp') $$,
  'caminho da miniatura derivado do original'
);
select throws_ok(
  $$ update public.captures set has_thumbnail = false where id = '01920000-0000-7000-8000-0000000000e1' $$,
  '42501', null, 'has_thumbnail não é editável pelo cliente'
);

-- Objetos: o dono envia a miniatura na própria pasta.
select lives_ok(
  $$ insert into storage.objects (bucket_id, name, owner_id, metadata) values
       ('captures', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/captures/01920000-0000-7000-8000-0000000000e1.png',
        'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '{"size": 2048, "mimetype": "image/png"}'),
       ('captures', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/captures/01920000-0000-7000-8000-0000000000e1.thumb.webp',
        'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '{"size": 40000, "mimetype": "image/webp"}') $$,
  'dono envia original e miniatura'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name, owner_id, metadata) values
       ('captures', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/captures/01920000-0000-7000-8000-0000000000e2.thumb.webp',
        'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '{"size": 600000, "mimetype": "image/webp"}') $$,
  '42501', null, 'miniatura acima de 512 kB é recusada'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name, owner_id, metadata) values
       ('captures', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/captures/01920000-0000-7000-8000-0000000000e2.thumb.png',
        'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '{"size": 4000, "mimetype": "image/png"}') $$,
  '42501', null, 'miniatura só em WebP'
);
select is_empty(
  $$ delete from storage.objects
     where name = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/captures/01920000-0000-7000-8000-0000000000e1.thumb.webp'
     returning 1 $$,
  'miniatura de captura existente não é apagada como órfã'
);

-- Visibilidade: captura pública num jogo e biblioteca públicos.
update public.user_games set visibility = 'PUBLIC' where id = '01920000-0000-7000-8000-00000000a001';
update public.captures set visibility = 'PUBLIC' where id = '01920000-0000-7000-8000-0000000000e1';
reset role;
update public.user_settings set library_visibility = 'PUBLIC', profile_visibility = 'PUBLIC'
where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

-- Isolamento A × B ---------------------------------------------------------------------------------------------------

set local role authenticated;
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';

select results_eq(
  $$ select count(*)::int from storage.objects
     where name like 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/captures/01920000-0000-7000-8000-0000000000e1%' $$,
  $$ values (2) $$,
  'B lê original e miniatura de uma captura pública de A'
);
select throws_ok(
  $$ insert into public.game_moments (id, user_game_id, title, date_precision)
     values ('01920000-0000-7000-8000-00000000d010', '01920000-0000-7000-8000-00000000a001', 'Intruso', 'UNKNOWN') $$,
  '23503', null, 'B não cria momento no jogo de A'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name, owner_id, metadata) values
       ('captures', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/captures/01920000-0000-7000-8000-0000000000e3.thumb.webp',
        'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '{"size": 4000, "mimetype": "image/webp"}') $$,
  '42501', null, 'B não envia miniatura na pasta de A'
);
select is_empty(
  $$ delete from storage.objects where name like 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/%' returning 1 $$,
  'B não apaga arquivos de A'
);

-- Captura privada: a miniatura some para B junto com o original.
reset role;
update public.captures set visibility = 'PRIVATE' where id = '01920000-0000-7000-8000-0000000000e1';
set local role authenticated;
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is_empty(
  $$ select 1 from storage.objects
     where name like 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/captures/01920000-0000-7000-8000-0000000000e1%' $$,
  'captura privada: B não lê original nem miniatura'
);

reset role;
set local role anon;
set local request.jwt.claims to '{"role": "anon"}';
select is_empty(
  $$ select 1 from storage.objects where name like 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/%' $$,
  'anônimo não lê capturas privadas'
);

-- Expurgo inclui a miniatura -------------------------------------------------------------------------------------------

reset role;
update public.captures set deleted_at = now() - interval '31 days', deleted_batch_id = id
where id = '01920000-0000-7000-8000-0000000000e1';
select results_eq(
  $$ select path from public.list_expired_trash_objects()
     where path like 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/captures/01920000-0000-7000-8000-0000000000e1%'
     order by path $$,
  $$ values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/captures/01920000-0000-7000-8000-0000000000e1.png'),
            ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/captures/01920000-0000-7000-8000-0000000000e1.thumb.webp') $$,
  'expurgo lista original e miniatura'
);
select ok(
  not has_function_privilege('anon', 'private.tg_game_moments_completion()', 'execute'),
  'trigger nova não é executável por anon'
);
select col_has_check('public', 'user_game_achievements', 'icon_url', 'icon_url tem CHECK');

select * from finish();

rollback;
