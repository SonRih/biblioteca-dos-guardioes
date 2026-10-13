-- Fase 4 / Etapa 4C — página do jogo e reversão de fusão (ADR-011 item 5, doc 06 §3).
--
-- - game_merges ganha o que a reversão precisa: o game_id anterior do user_game
--   mantido e o lote da lixeira do descartado.
-- - private.game_merge_moves: quais linhas a fusão moveu do user_game descartado
--   para o mantido (só ids; nada de conteúdo). Interno, sem acesso de clientes.
-- - merge_game passa a registrar esses movimentos (mesma assinatura e regras).
-- - revert_merge desfaz a fusão: o jogo manual volta a existir, o user_game
--   mantido volta ao jogo anterior e, se houve descartado, ele sai da lixeira e
--   recebe de volta o que era dele.

alter table public.game_merges
  add column kept_previous_game_id uuid references public.games (id) on delete set null,
  add column discard_batch_id uuid;

comment on column public.game_merges.kept_previous_game_id is
  'game_id do user_game mantido antes da fusão (a reversão o restaura).';
comment on column public.game_merges.discard_batch_id is
  'Lote da lixeira em que o user_game descartado entrou (a reversão o restaura).';

create table private.game_merge_moves (
  merge_id uuid not null references public.game_merges (id) on delete cascade,
  table_name text not null,
  row_id uuid not null,
  primary key (merge_id, table_name, row_id),
  constraint game_merge_moves_table check (table_name in (
    'user_game_platforms', 'user_game_private_notes', 'game_sessions', 'game_completions',
    'game_moments', 'captures', 'user_game_achievements', 'user_game_status_events',
    'playtime_snapshots'
  ))
);

comment on table private.game_merge_moves is
  'Linhas reatribuídas por merge_game do user_game descartado ao mantido (para revert_merge).';

revoke all on table private.game_merge_moves from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- merge_game — mesma regra da Etapa 1C, agora registrando o que move.
-- ---------------------------------------------------------------------------

create or replace function public.merge_game(
  p_merge_id uuid,
  p_from_game_id uuid,
  p_to_game_id uuid,
  p_keep_user_game_id uuid default null
)
returns public.game_merges
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_merge public.game_merges;
  v_from public.games;
  v_to public.games;
  v_ug_from public.user_games;
  v_ug_to public.user_games;
  v_keep public.user_games;
  v_discard public.user_games;
  v_batch uuid;
  v_now timestamptz := pg_catalog.now();
begin
  if p_merge_id is null or not private.uuid_is_v7(p_merge_id) then
    raise exception 'p_merge_id deve ser UUID v7' using errcode = '22023';
  end if;

  select * into v_merge from public.game_merges m where m.id = p_merge_id;
  if found then
    if v_merge.user_id <> v_uid or v_merge.from_game_id <> p_from_game_id or v_merge.to_game_id <> p_to_game_id then
      raise exception 'p_merge_id já usado em outra mutação' using errcode = '23505';
    end if;
    return v_merge;
  end if;

  select * into v_from from public.games g where g.id = p_from_game_id for update;
  if not found or v_from.owner_user_id is distinct from v_uid then
    raise exception 'jogo manual não encontrado' using errcode = 'P0002';
  end if;
  if v_from.merged_into_game_id is not null then
    raise exception 'jogo já foi fundido' using errcode = 'P0001';
  end if;

  select * into v_to from public.games g where g.id = p_to_game_id;
  if not found or v_to.owner_user_id is not null then
    raise exception 'destino precisa ser um jogo do catálogo' using errcode = 'P0002';
  end if;
  if v_to.merged_into_game_id is not null then
    raise exception 'destino foi fundido em outro jogo; use o jogo final' using errcode = 'P0001';
  end if;

  select * into v_ug_from from public.user_games ug
  where ug.user_id = v_uid and ug.game_id = p_from_game_id and ug.deleted_at is null for update;
  select * into v_ug_to from public.user_games ug
  where ug.user_id = v_uid and ug.game_id = p_to_game_id and ug.deleted_at is null for update;

  if v_ug_from.id is not null and v_ug_to.id is not null then
    if p_keep_user_game_id is null or p_keep_user_game_id not in (v_ug_from.id, v_ug_to.id) then
      raise exception 'os dois jogos estão na biblioteca: escolha qual registro manter (p_keep_user_game_id)'
        using errcode = '22023';
    end if;
    if p_keep_user_game_id = v_ug_from.id then
      v_keep := v_ug_from; v_discard := v_ug_to;
    else
      v_keep := v_ug_to; v_discard := v_ug_from;
    end if;
    v_batch := private.uuid_generate_v7();
  elsif v_ug_from.id is not null then
    v_keep := v_ug_from;
  elsif v_ug_to.id is not null then
    v_keep := v_ug_to;
  end if;

  -- A auditoria nasce antes dos movimentos (que a referenciam).
  insert into public.game_merges (
    id, user_id, from_game_id, to_game_id, kept_user_game_id, discarded_user_game_id, merged_at,
    kept_previous_game_id, discard_batch_id
  ) values (
    p_merge_id, v_uid, p_from_game_id, p_to_game_id, v_keep.id, v_discard.id, v_now,
    v_keep.game_id, v_batch
  )
  returning * into v_merge;

  if v_discard.id is not null then
    -- Conflitos de unicidade no mantido: o registro do descartado fica com ele (lixeira).
    with moved as (
      update public.user_game_platforms d set user_game_id = v_keep.id
      where d.user_game_id = v_discard.id
        and not exists (
          select 1 from public.user_game_platforms k
          where k.user_game_id = v_keep.id and k.platform_id = d.platform_id and k.deleted_at is null
        )
      returning d.id
    )
    insert into private.game_merge_moves select p_merge_id, 'user_game_platforms', id from moved;

    -- Notas privadas: uma por user_game. Se o mantido já tem nota, o texto do
    -- descartado é anexado (cópia) e a nota do descartado vai para a lixeira com ele.
    if exists (select 1 from public.user_game_private_notes n where n.user_game_id = v_keep.id) then
      update public.user_game_private_notes k
      set body = pg_catalog.left(k.body || pg_catalog.chr(10) || pg_catalog.chr(10) || d.body, 10000)
      from public.user_game_private_notes d
      where k.user_game_id = v_keep.id and d.user_game_id = v_discard.id
        and d.deleted_at is null and d.body <> '';
    else
      with moved as (
        update public.user_game_private_notes set user_game_id = v_keep.id
        where user_game_id = v_discard.id
        returning id
      )
      insert into private.game_merge_moves select p_merge_id, 'user_game_private_notes', id from moved;
    end if;

    with moved as (
      update public.game_sessions set user_game_id = v_keep.id where user_game_id = v_discard.id returning id
    )
    insert into private.game_merge_moves select p_merge_id, 'game_sessions', id from moved;
    with moved as (
      update public.game_completions set user_game_id = v_keep.id where user_game_id = v_discard.id returning id
    )
    insert into private.game_merge_moves select p_merge_id, 'game_completions', id from moved;
    with moved as (
      update public.game_moments set user_game_id = v_keep.id where user_game_id = v_discard.id returning id
    )
    insert into private.game_merge_moves select p_merge_id, 'game_moments', id from moved;
    with moved as (
      update public.captures set user_game_id = v_keep.id where user_game_id = v_discard.id returning id
    )
    insert into private.game_merge_moves select p_merge_id, 'captures', id from moved;
    with moved as (
      update public.user_game_achievements set user_game_id = v_keep.id
      where user_game_id = v_discard.id
      returning id
    )
    insert into private.game_merge_moves select p_merge_id, 'user_game_achievements', id from moved;

    perform pg_catalog.set_config('app.merge_reassign', 'on', true);
    with moved as (
      update public.user_game_status_events set user_game_id = v_keep.id
      where user_game_id = v_discard.id
      returning id
    )
    insert into private.game_merge_moves select p_merge_id, 'user_game_status_events', id from moved;
    with moved as (
      update public.playtime_snapshots d set user_game_id = v_keep.id
      where d.user_game_id = v_discard.id
        and not exists (
          select 1 from public.playtime_snapshots k
          where k.user_game_id = v_keep.id and k.source = d.source and k.as_of_date = d.as_of_date
        )
      returning d.id
    )
    insert into private.game_merge_moves select p_merge_id, 'playtime_snapshots', id from moved;
    perform pg_catalog.set_config('app.merge_reassign', 'off', true);

    -- O descartado (e o que restou nele) vai para a lixeira, num lote próprio.
    update public.user_games set deleted_at = v_now, deleted_batch_id = v_batch where id = v_discard.id;
    update public.user_game_private_notes set deleted_at = v_now, deleted_batch_id = v_batch
      where user_game_id = v_discard.id and deleted_at is null;
    update public.user_game_platforms set deleted_at = v_now, deleted_batch_id = v_batch
      where user_game_id = v_discard.id and deleted_at is null;
  end if;

  -- O mantido passa a apontar para o catálogo.
  if v_keep.id is not null and v_keep.game_id <> p_to_game_id then
    update public.user_games set game_id = p_to_game_id where id = v_keep.id;
  end if;

  update public.games set merged_into_game_id = p_to_game_id where id = p_from_game_id;

  return v_merge;
end;
$$;

-- ---------------------------------------------------------------------------
-- revert_merge — desfaz uma fusão do próprio usuário (idempotente).
--   1. o jogo manual deixa de estar fundido;
--   2. o user_game mantido volta ao game_id anterior;
--   3. havendo descartado: as linhas movidas voltam para ele e o lote dele sai
--      da lixeira (dentro dos 30 dias; depois disso, recusa com P0001).
-- Texto de nota anexado ao mantido continua lá (era cópia; a nota original do
-- descartado volta com ele).
-- ---------------------------------------------------------------------------

create function public.revert_merge(p_merge_id uuid)
returns public.game_merges
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_merge public.game_merges;
  v_table text;
begin
  select * into v_merge from public.game_merges m
  where m.id = p_merge_id and m.user_id = v_uid
  for update;
  if not found then
    raise exception 'fusão não encontrada' using errcode = 'P0002';
  end if;
  if v_merge.reverted_at is not null then
    return v_merge;
  end if;

  update public.games set merged_into_game_id = null
  where id = v_merge.from_game_id and merged_into_game_id = v_merge.to_game_id;
  if not found then
    raise exception 'o jogo manual não está mais fundido neste destino' using errcode = 'P0001';
  end if;

  if v_merge.kept_user_game_id is not null
     and v_merge.kept_previous_game_id is not null
     and v_merge.kept_previous_game_id <> v_merge.to_game_id then
    update public.user_games set game_id = v_merge.kept_previous_game_id
    where id = v_merge.kept_user_game_id and user_id = v_uid and game_id = v_merge.to_game_id;
  end if;

  if v_merge.discarded_user_game_id is not null then
    foreach v_table in array array[
      'user_game_platforms', 'user_game_private_notes', 'game_sessions', 'game_completions',
      'game_moments', 'captures', 'user_game_achievements'
    ] loop
      execute pg_catalog.format(
        'update public.%I t set user_game_id = $1
         from private.game_merge_moves mv
         where mv.merge_id = $2 and mv.table_name = $3 and mv.row_id = t.id and t.user_id = $4',
        v_table
      ) using v_merge.discarded_user_game_id, v_merge.id, v_table, v_uid;
    end loop;

    perform pg_catalog.set_config('app.merge_reassign', 'on', true);
    update public.user_game_status_events t set user_game_id = v_merge.discarded_user_game_id
    from private.game_merge_moves mv
    where mv.merge_id = v_merge.id and mv.table_name = 'user_game_status_events'
      and mv.row_id = t.id and t.user_id = v_uid;
    update public.playtime_snapshots t set user_game_id = v_merge.discarded_user_game_id
    from private.game_merge_moves mv
    where mv.merge_id = v_merge.id and mv.table_name = 'playtime_snapshots'
      and mv.row_id = t.id and t.user_id = v_uid;
    perform pg_catalog.set_config('app.merge_reassign', 'off', true);

    -- Mesmas regras da lixeira (prazo de 30 dias, pai antes dos filhos).
    perform public.restore_trash(v_merge.discard_batch_id);
  end if;

  update public.game_merges set reverted_at = pg_catalog.now()
  where id = v_merge.id
  returning * into v_merge;

  return v_merge;
end;
$$;

-- ---------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------

revoke execute on all functions in schema private from public;

revoke all on function public.revert_merge(uuid) from public, anon, authenticated;
grant execute on function public.revert_merge(uuid) to authenticated;
