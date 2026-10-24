-- Fase 9A (ADR-018, ADR-056): matriz de visibilidade com amizades de verdade.
--
-- Quem olha: dono, amigo, não amigo autenticado, bloqueado (pelo dono), quem
-- bloqueou o dono e anônimo. Em cada valor (PRIVATE, FRIENDS, PUBLIC), aplicado
-- a toda a cadeia, em todas as superfícies que existem: perfil (bio),
-- biblioteca, jogo manual, sessões, conclusões, Hall, momentos, capturas,
-- listas e seus jogos, wishlist, estatísticas, medalhas e vitrine. Compras e
-- observações da conclusão nunca aparecem para ninguém além do dono.
-- Depois, rebaixar um elo da cadeia esconde o que depende dele.

begin;

select plan(25);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'dono@teste.local'),
  ('f0f0f0f0-f0f0-4f0f-8f0f-f0f0f0f0f0f0', 'amigo@teste.local'),
  ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', 'nao-amigo@teste.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'bloqueado@teste.local'),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'bloqueou@teste.local');

-- Amizades: amigo aceito; o bloqueado e quem bloqueou eram amigos antes.
insert into public.friendships (requester_id, addressee_id, status, blocked_by) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'f0f0f0f0-f0f0-4f0f-8f0f-f0f0f0f0f0f0', 'ACCEPTED', null),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'ACCEPTED', null),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'ACCEPTED', null);

set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select public.block_user('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
set local request.jwt.claims to '{"sub": "cccccccc-cccc-4ccc-8ccc-cccccccccccc", "role": "authenticated"}';
select public.block_user('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
reset role;

-- Conteúdo do dono: um de cada superfície.
update public.profile_bios set bio = 'Olá!' where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
insert into public.games (id, title, owner_user_id) values
  ('01920000-0000-7000-8000-0000000006c1', 'Jogo Manual do Dono', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
insert into public.games (id, title) values ('01920000-0000-7000-8000-0000000006c2', 'Desejado');
insert into public.user_games (id, user_id, game_id, status, visibility) values
  ('01920000-0000-7000-8000-00000006a001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   '01920000-0000-7000-8000-0000000006c1', 'PLAYING', 'PRIVATE');
insert into public.game_sessions (id, user_id, user_game_id, local_date, duration_seconds) values
  ('01920000-0000-7000-8000-00000006a101', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   '01920000-0000-7000-8000-00000006a001', '2026-05-01', 3600);
insert into public.game_completions (id, user_id, user_game_id, completed_on, date_precision, visibility) values
  ('01920000-0000-7000-8000-00000006b001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   '01920000-0000-7000-8000-00000006a001', '2026-05-02', 'DAY', 'PRIVATE');
insert into public.completion_notes (id, user_id, completion_id, body) values
  ('01920000-0000-7000-8000-00000006b101', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   '01920000-0000-7000-8000-00000006b001', 'Só eu sei.');
insert into public.game_moments (id, user_id, user_game_id, title, date_precision, visibility) values
  ('01920000-0000-7000-8000-00000006d001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   '01920000-0000-7000-8000-00000006a001', 'Chefe final', 'UNKNOWN', 'PRIVATE');
insert into public.captures (id, user_id, user_game_id, mime_type, size_bytes, width, height, date_precision, visibility) values
  ('01920000-0000-7000-8000-00000006e001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   '01920000-0000-7000-8000-00000006a001', 'image/png', 2048, 640, 360, 'UNKNOWN', 'PRIVATE');
insert into public.collections (id, user_id, name, visibility) values
  ('01920000-0000-7000-8000-00000006f001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Favoritos', 'PRIVATE');
insert into public.collection_games (id, user_id, collection_id, user_game_id) values
  ('01920000-0000-7000-8000-00000006f101', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   '01920000-0000-7000-8000-00000006f001', '01920000-0000-7000-8000-00000006a001');
insert into public.wishlist_items (id, user_id, game_id, visibility, current_price_amount) values
  ('01920000-0000-7000-8000-0000000060a1', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   '01920000-0000-7000-8000-0000000006c2', 'PRIVATE', 99.9);
insert into public.game_purchases (id, user_id, user_game_id, amount, purchased_precision) values
  ('01920000-0000-7000-8000-0000000060b1', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
   '01920000-0000-7000-8000-00000006a001', 49.9, 'UNKNOWN');
-- A conclusão desbloqueou o Zerador Bronze; ele vai para a vitrine.
insert into public.profile_showcase (user_id, slot, user_platform_achievement_id)
select u.user_id, 1, u.id from public.user_platform_achievements u
join public.platform_achievements a on a.id = u.achievement_id
where u.user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' and a.key = 'ZERADOR' and u.tier = 'BRONZE';

-- Aplica o mesmo valor a toda a cadeia (seções do perfil e itens).
create function public._matriz_nivel(p_visibility public.visibility)
returns void
language plpgsql
as $$
declare
  v_owner uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
begin
  update public.user_settings
  set profile_visibility = p_visibility, library_visibility = p_visibility, stats_visibility = p_visibility,
      achievements_visibility = p_visibility, wishlist_visibility = p_visibility
  where user_id = v_owner;
  update public.user_games set visibility = p_visibility where user_id = v_owner;
  update public.game_completions set visibility = p_visibility where user_id = v_owner;
  update public.game_moments set visibility = p_visibility where user_id = v_owner;
  update public.captures set visibility = p_visibility where user_id = v_owner;
  update public.collections set visibility = p_visibility where user_id = v_owner;
  update public.wishlist_items set visibility = p_visibility where user_id = v_owner;
end;
$$;

-- Há algo visível para quem consulta? Sem privilégio na tabela conta como "não".
create function public._matriz_ve(p_sql text)
returns boolean
language plpgsql
as $$
declare
  v_seen boolean;
begin
  execute 'select exists (' || p_sql || ')' into v_seen;
  return v_seen;
exception
  when insufficient_privilege then
    return false;
end;
$$;

-- O que quem consulta enxerga do dono, superfície por superfície (1 = vê, 0 = não).
create function public._matriz()
returns text
language plpgsql
as $$
declare
  v_owner text := '''aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa''';
  v_result text := '';
  v_item record;
begin
  for v_item in
    select * from (values
      (1, 'bio', 'select 1 from public.profile_bios where user_id = ' || v_owner),
      (2, 'biblioteca', 'select 1 from public.user_games where user_id = ' || v_owner),
      (3, 'jogo', 'select 1 from public.games where owner_user_id = ' || v_owner),
      (4, 'sessoes', 'select 1 from public.game_sessions where user_id = ' || v_owner),
      (5, 'conclusoes', 'select 1 from public.game_completions where user_id = ' || v_owner),
      (6, 'hall', 'select 1 from public.game_completions c join public.user_games ug on ug.id = c.user_game_id '
                  || 'join public.games g on g.id = ug.game_id where c.deleted_at is null and c.user_id = ' || v_owner),
      (7, 'momentos', 'select 1 from public.game_moments where user_id = ' || v_owner),
      (8, 'capturas', 'select 1 from public.captures where user_id = ' || v_owner),
      (9, 'listas', 'select 1 from public.collections where user_id = ' || v_owner),
      (10, 'lista_jogos', 'select 1 from public.collection_games where user_id = ' || v_owner),
      (11, 'wishlist', 'select 1 from public.wishlist_items where user_id = ' || v_owner),
      (12, 'estatisticas', 'select 1 where public.stats_overview(' || v_owner || ') is not null'),
      (13, 'medalhas', 'select 1 from public.user_platform_achievements where user_id = ' || v_owner),
      (14, 'vitrine', 'select 1 from public.profile_showcase where user_id = ' || v_owner),
      (15, 'compras', 'select 1 from public.game_purchases where user_id = ' || v_owner),
      (16, 'observacoes', 'select 1 from public.completion_notes where user_id = ' || v_owner)
    ) as t (ord, name, query)
    order by ord
  loop
    v_result := v_result || v_item.name || '=' || case when public._matriz_ve(v_item.query) then '1' else '0' end || ' ';
  end loop;
  return pg_catalog.rtrim(v_result);
end;
$$;

grant execute on function public._matriz(), public._matriz_ve(text) to anon, authenticated;

-- Expectativas.
create function public._matriz_esperado(p_perfil text)
returns text
language sql
immutable
as $$
  select case p_perfil
    when 'dono' then 'bio=1 biblioteca=1 jogo=1 sessoes=1 conclusoes=1 hall=1 momentos=1 capturas=1 listas=1 lista_jogos=1 wishlist=1 estatisticas=1 medalhas=1 vitrine=1 compras=1 observacoes=1'
    when 've' then 'bio=1 biblioteca=1 jogo=1 sessoes=1 conclusoes=1 hall=1 momentos=1 capturas=1 listas=1 lista_jogos=1 wishlist=1 estatisticas=1 medalhas=1 vitrine=1 compras=0 observacoes=0'
    when 'nada' then 'bio=0 biblioteca=0 jogo=0 sessoes=0 conclusoes=0 hall=0 momentos=0 capturas=0 listas=0 lista_jogos=0 wishlist=0 estatisticas=0 medalhas=0 vitrine=0 compras=0 observacoes=0'
  end;
$$;
grant execute on function public._matriz_esperado(text) to anon, authenticated;

-- PRIVATE ------------------------------------------------------------------------------------

select public._matriz_nivel('PRIVATE');
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select is(public._matriz(), public._matriz_esperado('dono'), 'PRIVATE · dono vê tudo');
set local request.jwt.claims to '{"sub": "f0f0f0f0-f0f0-4f0f-8f0f-f0f0f0f0f0f0", "role": "authenticated"}';
select is(public._matriz(), public._matriz_esperado('nada'), 'PRIVATE · amigo não vê nada');
set local request.jwt.claims to '{"sub": "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee", "role": "authenticated"}';
select is(public._matriz(), public._matriz_esperado('nada'), 'PRIVATE · não amigo não vê nada');
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is(public._matriz(), public._matriz_esperado('nada'), 'PRIVATE · bloqueado não vê nada');
set local request.jwt.claims to '{"sub": "cccccccc-cccc-4ccc-8ccc-cccccccccccc", "role": "authenticated"}';
select is(public._matriz(), public._matriz_esperado('nada'), 'PRIVATE · quem bloqueou não vê nada');
reset role;
set local role anon;
set local request.jwt.claims to '{"role": "anon"}';
select is(public._matriz(), public._matriz_esperado('nada'), 'PRIVATE · anônimo não vê nada');

-- FRIENDS ------------------------------------------------------------------------------------

reset role;
select public._matriz_nivel('FRIENDS');
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select is(public._matriz(), public._matriz_esperado('dono'), 'FRIENDS · dono vê tudo');
set local request.jwt.claims to '{"sub": "f0f0f0f0-f0f0-4f0f-8f0f-f0f0f0f0f0f0", "role": "authenticated"}';
select is(public._matriz(), public._matriz_esperado('ve'), 'FRIENDS · amigo vê tudo, menos compras e observações');
set local request.jwt.claims to '{"sub": "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee", "role": "authenticated"}';
select is(public._matriz(), public._matriz_esperado('nada'), 'FRIENDS · não amigo não vê nada');
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is(public._matriz(), public._matriz_esperado('nada'), 'FRIENDS · bloqueado (ex-amigo) não vê nada');
set local request.jwt.claims to '{"sub": "cccccccc-cccc-4ccc-8ccc-cccccccccccc", "role": "authenticated"}';
select is(public._matriz(), public._matriz_esperado('nada'), 'FRIENDS · quem bloqueou (ex-amigo) não vê nada');
reset role;
set local role anon;
set local request.jwt.claims to '{"role": "anon"}';
select is(public._matriz(), public._matriz_esperado('nada'), 'FRIENDS · anônimo não vê nada');

-- PUBLIC -------------------------------------------------------------------------------------

reset role;
select public._matriz_nivel('PUBLIC');
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select is(public._matriz(), public._matriz_esperado('dono'), 'PUBLIC · dono vê tudo');
set local request.jwt.claims to '{"sub": "f0f0f0f0-f0f0-4f0f-8f0f-f0f0f0f0f0f0", "role": "authenticated"}';
select is(public._matriz(), public._matriz_esperado('ve'), 'PUBLIC · amigo vê, menos compras e observações');
set local request.jwt.claims to '{"sub": "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee", "role": "authenticated"}';
select is(public._matriz(), public._matriz_esperado('ve'), 'PUBLIC · não amigo vê, menos compras e observações');
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is(public._matriz(), public._matriz_esperado('ve'), 'PUBLIC · bloqueado vê como um não amigo');
set local request.jwt.claims to '{"sub": "cccccccc-cccc-4ccc-8ccc-cccccccccccc", "role": "authenticated"}';
select is(public._matriz(), public._matriz_esperado('ve'), 'PUBLIC · quem bloqueou vê como um não amigo');
reset role;
set local role anon;
set local request.jwt.claims to '{"role": "anon"}';
select is(public._matriz(), public._matriz_esperado('ve'), 'PUBLIC · anônimo vê, menos compras e observações');

-- Rebaixar um elo da cadeia (tudo FRIENDS, um elo PRIVATE) esconde do amigo o que depende dele.
reset role;
select public._matriz_nivel('FRIENDS');
update public.user_settings set library_visibility = 'PRIVATE' where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
set local role authenticated;
set local request.jwt.claims to '{"sub": "f0f0f0f0-f0f0-4f0f-8f0f-f0f0f0f0f0f0", "role": "authenticated"}';
select is(
  public._matriz(),
  'bio=1 biblioteca=0 jogo=0 sessoes=0 conclusoes=0 hall=0 momentos=0 capturas=0 listas=0 lista_jogos=0 wishlist=1 estatisticas=1 medalhas=1 vitrine=1 compras=0 observacoes=0',
  'biblioteca "Só eu": o amigo perde jogos, jornada e listas'
);

reset role;
select public._matriz_nivel('FRIENDS');
update public.user_games set visibility = 'PRIVATE' where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
set local role authenticated;
set local request.jwt.claims to '{"sub": "f0f0f0f0-f0f0-4f0f-8f0f-f0f0f0f0f0f0", "role": "authenticated"}';
select is(
  public._matriz(),
  'bio=1 biblioteca=0 jogo=0 sessoes=0 conclusoes=0 hall=0 momentos=0 capturas=0 listas=1 lista_jogos=0 wishlist=1 estatisticas=1 medalhas=1 vitrine=1 compras=0 observacoes=0',
  'jogo "Só eu": some com sua jornada, inclusive dentro da lista'
);

reset role;
select public._matriz_nivel('FRIENDS');
update public.game_completions set visibility = 'PRIVATE' where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
set local role authenticated;
set local request.jwt.claims to '{"sub": "f0f0f0f0-f0f0-4f0f-8f0f-f0f0f0f0f0f0", "role": "authenticated"}';
select is(
  public._matriz(),
  'bio=1 biblioteca=1 jogo=1 sessoes=1 conclusoes=0 hall=0 momentos=1 capturas=1 listas=1 lista_jogos=1 wishlist=1 estatisticas=1 medalhas=1 vitrine=1 compras=0 observacoes=0',
  'conclusão "Só eu": some da lista de conclusões e do Hall'
);

reset role;
select public._matriz_nivel('FRIENDS');
update public.user_settings set achievements_visibility = 'PRIVATE', wishlist_visibility = 'PRIVATE',
  stats_visibility = 'PRIVATE', profile_visibility = 'PRIVATE'
where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
set local role authenticated;
set local request.jwt.claims to '{"sub": "f0f0f0f0-f0f0-4f0f-8f0f-f0f0f0f0f0f0", "role": "authenticated"}';
select is(
  public._matriz(),
  'bio=0 biblioteca=1 jogo=1 sessoes=1 conclusoes=1 hall=1 momentos=1 capturas=1 listas=1 lista_jogos=1 wishlist=0 estatisticas=0 medalhas=0 vitrine=0 compras=0 observacoes=0',
  'seções do perfil "Só eu": bio, wishlist, estatísticas, medalhas e vitrine somem'
);

-- Desfazer a amizade tira o acesso FRIENDS na hora.
select public.remove_friend('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
reset role;
select public._matriz_nivel('FRIENDS');
set local role authenticated;
set local request.jwt.claims to '{"sub": "f0f0f0f0-f0f0-4f0f-8f0f-f0f0f0f0f0f0", "role": "authenticated"}';
select is(public._matriz(), public._matriz_esperado('nada'), 'ex-amigo deixa de ver o conteúdo FRIENDS');

-- O bloqueio também vale do outro lado: o dono não vê o conteúdo FRIENDS de quem bloqueou.
reset role;
update public.user_settings set profile_visibility = 'FRIENDS' where user_id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
update public.profile_bios set bio = 'Oi' where user_id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select is(
  (select count(*)::integer from public.profile_bios where user_id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'),
  0, 'bloqueio nos dois sentidos: o bloqueado também não vê o FRIENDS de quem bloqueou'
);
select ok(
  not private.are_friends('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'),
  'bloqueio desfez a amizade'
);

select * from finish();

rollback;
