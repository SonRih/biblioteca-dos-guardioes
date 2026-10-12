-- Fase 1 / Etapa 1C — regras de negócio por RPC (doc 06, ADR-011/012/013/019/021).
--
-- RPCs (public, SECURITY DEFINER, só authenticated):
--   set_status      — muda o status declarado e grava o evento;
--   complete_game   — registra uma conclusão e marca COMPLETED;
--   trash_item      — exclusão lógica (lixeira de 30 dias) com propagação aos filhos;
--   restore_trash   — desfaz uma exclusão pelo lote;
--   merge_game      — funde um jogo manual num jogo do catálogo, auditado.
--
-- Todas checam auth.uid(), só tocam dados do próprio usuário e são idempotentes
-- pela chave enviada pelo cliente (UUID v7, ADR-020) ou pelo estado.

-- ---------------------------------------------------------------------------
-- Exceção auditada à imutabilidade dos eventos [E] (ADR-011 item 5): dentro de
-- merge_game, eventos do user_game descartado são reatribuídos ao mantido. Só
-- user_game_id pode mudar, e só com a flag local da transação ligada pela RPC.
-- ---------------------------------------------------------------------------

create or replace function private.tg_event_immutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' and pg_catalog.pg_trigger_depth() > 1 then
    return old;
  end if;
  if tg_op = 'UPDATE'
     and pg_catalog.current_setting('app.merge_reassign', true) = 'on'
     and (pg_catalog.to_jsonb(new) - 'user_game_id') = (pg_catalog.to_jsonb(old) - 'user_game_id') then
    return new;
  end if;
  raise exception 'evento imutável: % não é permitido em %.%', tg_op, tg_table_schema, tg_table_name
    using errcode = 'P0001';
end;
$$;

-- ---------------------------------------------------------------------------
-- Helpers internos
-- ---------------------------------------------------------------------------

-- Usuário da sessão; RPCs nunca rodam sem autenticação.
create function private.require_uid()
returns uuid
language plpgsql
stable
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'autenticação necessária' using errcode = '42501';
  end if;
  return v_uid;
end;
$$;

-- user_game ativo do usuário, travado para a transação. Inexistente, de outro
-- usuário ou na lixeira: mesma resposta (sem revelar existência).
create function private.lock_user_game(p_user_game_id uuid, p_uid uuid)
returns public.user_games
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ug public.user_games;
begin
  select * into v_ug
  from public.user_games ug
  where ug.id = p_user_game_id and ug.user_id = p_uid and ug.deleted_at is null
  for update;

  if not found then
    raise exception 'jogo não encontrado na biblioteca' using errcode = 'P0002';
  end if;
  return v_ug;
end;
$$;

-- Aplica uma mudança de status declarada: atualiza o agregado e grava o evento.
-- Sem mudança de status nem de motivo, só atualiza a nota e não gera evento.
create function private.apply_status(
  p_ug public.user_games,
  p_status public.user_game_status,
  p_hold_reason public.hold_reason,
  p_note text,
  p_event_id uuid,
  p_local_date date,
  p_date_precision public.date_precision
)
returns public.user_games
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ug public.user_games;
begin
  if p_status = 'COMPLETED' and p_ug.status <> 'COMPLETED' and not exists (
    select 1 from public.game_completions c where c.user_game_id = p_ug.id and c.deleted_at is null
  ) then
    raise exception 'COMPLETED exige ao menos uma conclusão ativa; use complete_game'
      using errcode = 'check_violation';
  end if;

  if p_status is not distinct from p_ug.status and p_hold_reason is not distinct from p_ug.hold_reason then
    update public.user_games set status_note = p_note where id = p_ug.id returning * into v_ug;
    return v_ug;
  end if;

  update public.user_games
  set status = p_status,
      hold_reason = p_hold_reason,
      status_note = p_note,
      status_changed_at = pg_catalog.now()
  where id = p_ug.id
  returning * into v_ug;

  insert into public.user_game_status_events (
    id, user_id, user_game_id, from_status, to_status, hold_reason, note,
    occurred_at, local_date, date_precision
  ) values (
    coalesce(p_event_id, private.uuid_generate_v7()), p_ug.user_id, p_ug.id, p_ug.status, p_status,
    p_hold_reason, p_note, pg_catalog.now(),
    case
      when p_date_precision = 'UNKNOWN' then null
      else coalesce(p_local_date, private.user_local_date(p_ug.user_id, pg_catalog.now()))
    end,
    coalesce(p_date_precision, 'DAY')
  );

  return v_ug;
end;
$$;

-- ---------------------------------------------------------------------------
-- set_status (ADR-012): qualquer transição declarada, respeitando as invariantes.
-- p_event_id é a chave de idempotência. p_local_date/p_date_precision registram
-- a data do fato ("comecei em 2024"); omitidos, valem hoje (data local) e DAY.
-- ---------------------------------------------------------------------------

create function public.set_status(
  p_user_game_id uuid,
  p_status public.user_game_status,
  p_event_id uuid,
  p_hold_reason public.hold_reason default null,
  p_note text default null,
  p_local_date date default null,
  p_date_precision public.date_precision default 'DAY'
)
returns public.user_games
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_ug public.user_games;
begin
  if p_event_id is null or not private.uuid_is_v7(p_event_id) then
    raise exception 'p_event_id deve ser UUID v7' using errcode = '22023';
  end if;

  -- Reenvio da mesma mutação: devolve o estado atual sem repetir nada.
  if exists (select 1 from public.user_game_status_events e where e.id = p_event_id) then
    if not exists (
      select 1 from public.user_game_status_events e
      where e.id = p_event_id and e.user_id = v_uid and e.user_game_id = p_user_game_id
    ) then
      raise exception 'p_event_id já usado em outra mutação' using errcode = '23505';
    end if;
    select * into v_ug from public.user_games where id = p_user_game_id;
    return v_ug;
  end if;

  v_ug := private.lock_user_game(p_user_game_id, v_uid);
  return private.apply_status(v_ug, p_status, p_hold_reason, p_note, p_event_id, p_local_date, p_date_precision);
end;
$$;

-- ---------------------------------------------------------------------------
-- complete_game (ADR-013): registra a conclusão (id do cliente = chave de
-- idempotência) e marca COMPLETED, com evento datado pela data da conclusão.
-- Conclusões antigas sem mudar o status entram por INSERT direto.
-- ---------------------------------------------------------------------------

create function public.complete_game(
  p_user_game_id uuid,
  p_completion_id uuid,
  p_date_precision public.date_precision,
  p_completed_on date default null,
  p_started_on date default null,
  p_started_precision public.date_precision default 'UNKNOWN',
  p_kind public.completion_kind default 'MAIN',
  p_mode public.play_mode default 'SOLO',
  p_platform_id uuid default null,
  p_duration_seconds integer default null,
  p_rating smallint default null,
  p_notes text default null,
  p_visibility public.visibility default null
)
returns public.game_completions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_ug public.user_games;
  v_completion public.game_completions;
begin
  select * into v_completion from public.game_completions c where c.id = p_completion_id;
  if found then
    if v_completion.user_id <> v_uid or v_completion.user_game_id <> p_user_game_id then
      raise exception 'p_completion_id já usado em outra mutação' using errcode = '23505';
    end if;
    return v_completion;
  end if;

  v_ug := private.lock_user_game(p_user_game_id, v_uid);

  insert into public.game_completions (
    id, user_id, user_game_id, completed_on, date_precision, started_on, started_precision,
    kind, mode, platform_id, duration_seconds, rating, notes, visibility
  ) values (
    p_completion_id, v_uid, v_ug.id, p_completed_on, p_date_precision, p_started_on, p_started_precision,
    p_kind, p_mode, p_platform_id, p_duration_seconds, p_rating, p_notes, p_visibility
  )
  returning * into v_completion;

  if v_ug.status <> 'COMPLETED' then
    perform private.apply_status(v_ug, 'COMPLETED', null, v_ug.status_note, null, p_completed_on, p_date_precision);
  end if;

  return v_completion;
end;
$$;

-- ---------------------------------------------------------------------------
-- Lixeira (ADR-019, doc 06 §12).
-- ---------------------------------------------------------------------------

-- Tabelas com lixeira, pelo nome da entidade aceito pela RPC.
create function private.trash_table(p_entity text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p_entity
    when 'user_game' then 'user_games'
    when 'private_note' then 'user_game_private_notes'
    when 'user_game_platform' then 'user_game_platforms'
    when 'session' then 'game_sessions'
    when 'completion' then 'game_completions'
    when 'participant' then 'completion_participants'
    when 'moment' then 'game_moments'
    when 'capture' then 'captures'
    when 'achievement' then 'user_game_achievements'
  end;
$$;

-- Exclusão lógica. Devolve o lote (deleted_batch_id) para desfazer em conjunto.
--   - user_game leva junto todos os filhos ativos (o que já estava na lixeira
--     mantém o próprio lote);
--   - conclusão leva junto os participantes; capturas vinculadas continuam;
--   - apagar a última conclusão de um jogo COMPLETED exige p_new_status.
-- Item já na lixeira: devolve o lote existente (idempotente).
create function public.trash_item(
  p_entity text,
  p_id uuid,
  p_new_status public.user_game_status default null,
  p_hold_reason public.hold_reason default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_table text := private.trash_table(p_entity);
  v_batch uuid := private.uuid_generate_v7();
  v_now timestamptz := pg_catalog.now();
  v_deleted_at timestamptz;
  v_existing_batch uuid;
  v_rows integer;
  v_user_game_id uuid;
  v_ug public.user_games;
begin
  if v_table is null then
    raise exception 'entidade inválida: %', p_entity using errcode = '22023';
  end if;
  if p_new_status is not null and p_entity <> 'completion' then
    raise exception 'p_new_status só se aplica ao apagar conclusão' using errcode = '22023';
  end if;

  execute pg_catalog.format(
    'select deleted_at, deleted_batch_id from public.%I where id = $1 and user_id = $2 for update', v_table
  ) into v_deleted_at, v_existing_batch using p_id, v_uid;
  -- EXECUTE não atualiza FOUND; a contagem vem de GET DIAGNOSTICS.
  get diagnostics v_rows = row_count;

  if v_rows = 0 then
    raise exception 'item não encontrado' using errcode = 'P0002';
  end if;
  if v_deleted_at is not null then
    return v_existing_batch;
  end if;

  execute pg_catalog.format(
    'update public.%I set deleted_at = $1, deleted_batch_id = $2 where id = $3', v_table
  ) using v_now, v_batch, p_id;

  if p_entity = 'user_game' then
    update public.user_game_private_notes set deleted_at = v_now, deleted_batch_id = v_batch
      where user_game_id = p_id and deleted_at is null;
    update public.user_game_platforms set deleted_at = v_now, deleted_batch_id = v_batch
      where user_game_id = p_id and deleted_at is null;
    update public.game_sessions set deleted_at = v_now, deleted_batch_id = v_batch
      where user_game_id = p_id and deleted_at is null;
    update public.completion_participants set deleted_at = v_now, deleted_batch_id = v_batch
      where deleted_at is null
        and completion_id in (select c.id from public.game_completions c where c.user_game_id = p_id);
    update public.game_completions set deleted_at = v_now, deleted_batch_id = v_batch
      where user_game_id = p_id and deleted_at is null;
    update public.game_moments set deleted_at = v_now, deleted_batch_id = v_batch
      where user_game_id = p_id and deleted_at is null;
    update public.captures set deleted_at = v_now, deleted_batch_id = v_batch
      where user_game_id = p_id and deleted_at is null;
    update public.user_game_achievements set deleted_at = v_now, deleted_batch_id = v_batch
      where user_game_id = p_id and deleted_at is null;
  elsif p_entity = 'completion' then
    update public.completion_participants set deleted_at = v_now, deleted_batch_id = v_batch
      where completion_id = p_id and deleted_at is null;

    select c.user_game_id into v_user_game_id from public.game_completions c where c.id = p_id;
    select * into v_ug from public.user_games ug where ug.id = v_user_game_id for update;

    if v_ug.deleted_at is null and v_ug.status = 'COMPLETED' and not exists (
      select 1 from public.game_completions c where c.user_game_id = v_ug.id and c.deleted_at is null
    ) then
      if p_new_status is null or p_new_status = 'COMPLETED' then
        raise exception 'apagar a última conclusão de um jogo COMPLETED exige escolher um novo status'
          using errcode = 'check_violation';
      end if;
      perform private.apply_status(v_ug, p_new_status, p_hold_reason, v_ug.status_note, null, null, 'DAY');
    elsif p_new_status is not null then
      raise exception 'p_new_status só é aceito ao apagar a última conclusão de um jogo COMPLETED'
        using errcode = '22023';
    end if;
  end if;

  return v_batch;
end;
$$;

-- Desfaz um lote da lixeira dentro de 30 dias. Devolve quantas linhas voltaram
-- (0 se o lote já foi restaurado: idempotente). Filho só volta com o pai ativo.
create function public.restore_trash(p_batch_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_limit timestamptz := pg_catalog.now() - interval '30 days';
  v_table text;
  v_count integer;
  v_total integer := 0;
begin
  if p_batch_id is null then
    raise exception 'lote obrigatório' using errcode = '22023';
  end if;

  foreach v_table in array array[
    'user_games', 'user_game_private_notes', 'user_game_platforms', 'game_sessions', 'game_completions',
    'completion_participants', 'game_moments', 'captures', 'user_game_achievements'
  ] loop
    execute pg_catalog.format(
      'select count(*) from public.%I where user_id = $1 and deleted_batch_id = $2 and deleted_at <= $3', v_table
    ) into v_count using v_uid, p_batch_id, v_limit;
    if v_count > 0 then
      raise exception 'prazo de 30 dias da lixeira expirou' using errcode = 'P0001';
    end if;

    execute pg_catalog.format(
      'update public.%I set deleted_at = null, deleted_batch_id = null where user_id = $1 and deleted_batch_id = $2',
      v_table
    ) using v_uid, p_batch_id;
    get diagnostics v_count = row_count;
    v_total := v_total + v_count;
  end loop;

  -- Pai ainda na lixeira: restaure o pai primeiro (o lote do pai traz os filhos dele).
  if exists (
    select 1 from public.user_games ug
    where ug.user_id = v_uid and ug.deleted_at is not null and (
      exists (select 1 from public.user_game_private_notes x where x.user_game_id = ug.id and x.deleted_at is null)
      or exists (select 1 from public.user_game_platforms x where x.user_game_id = ug.id and x.deleted_at is null)
      or exists (select 1 from public.game_sessions x where x.user_game_id = ug.id and x.deleted_at is null)
      or exists (select 1 from public.game_completions x where x.user_game_id = ug.id and x.deleted_at is null)
      or exists (select 1 from public.game_moments x where x.user_game_id = ug.id and x.deleted_at is null)
      or exists (select 1 from public.captures x where x.user_game_id = ug.id and x.deleted_at is null)
      or exists (select 1 from public.user_game_achievements x where x.user_game_id = ug.id and x.deleted_at is null)
    )
  ) or exists (
    select 1 from public.completion_participants p
    join public.game_completions c on c.id = p.completion_id
    where p.user_id = v_uid and p.deleted_at is null and c.deleted_at is not null
  ) then
    raise exception 'o item pertence a um jogo ou conclusão na lixeira; restaure-o primeiro'
      using errcode = 'P0001';
  end if;

  return v_total;
end;
$$;

-- ---------------------------------------------------------------------------
-- merge_game (ADR-011 item 5): funde o jogo manual p_from_game_id no jogo de
-- catálogo p_to_game_id. A jornada aponta para user_game_id e não se move; o
-- user_game é reapontado. Se o usuário já tiver os dois jogos na biblioteca,
-- p_keep_user_game_id escolhe o mantido, e os registros do descartado são
-- reatribuídos a ele (exceção auditada). O descartado vai para a lixeira.
-- p_merge_id é a chave de idempotência.
-- ---------------------------------------------------------------------------

create function public.merge_game(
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

    -- Conflitos de unicidade no mantido: o registro do descartado fica com ele (lixeira).
    update public.user_game_platforms d set user_game_id = v_keep.id
    where d.user_game_id = v_discard.id
      and not exists (
        select 1 from public.user_game_platforms k
        where k.user_game_id = v_keep.id and k.platform_id = d.platform_id and k.deleted_at is null
      );
    -- Notas privadas: uma por user_game; o texto do descartado é anexado ao do mantido.
    if exists (select 1 from public.user_game_private_notes n where n.user_game_id = v_keep.id) then
      update public.user_game_private_notes k
      set body = pg_catalog.left(k.body || pg_catalog.chr(10) || pg_catalog.chr(10) || d.body, 10000)
      from public.user_game_private_notes d
      where k.user_game_id = v_keep.id and d.user_game_id = v_discard.id
        and d.deleted_at is null and d.body <> '';
    else
      update public.user_game_private_notes set user_game_id = v_keep.id where user_game_id = v_discard.id;
    end if;
    update public.game_sessions set user_game_id = v_keep.id where user_game_id = v_discard.id;
    update public.game_completions set user_game_id = v_keep.id where user_game_id = v_discard.id;
    update public.game_moments set user_game_id = v_keep.id where user_game_id = v_discard.id;
    update public.captures set user_game_id = v_keep.id where user_game_id = v_discard.id;
    update public.user_game_achievements set user_game_id = v_keep.id where user_game_id = v_discard.id;

    perform pg_catalog.set_config('app.merge_reassign', 'on', true);
    update public.user_game_status_events set user_game_id = v_keep.id where user_game_id = v_discard.id;
    update public.playtime_snapshots d set user_game_id = v_keep.id
    where d.user_game_id = v_discard.id
      and not exists (
        select 1 from public.playtime_snapshots k
        where k.user_game_id = v_keep.id and k.source = d.source and k.as_of_date = d.as_of_date
      );
    perform pg_catalog.set_config('app.merge_reassign', 'off', true);

    -- O descartado (e o que restou nele) vai para a lixeira, num lote próprio.
    v_batch := private.uuid_generate_v7();
    update public.user_games set deleted_at = v_now, deleted_batch_id = v_batch where id = v_discard.id;
    update public.user_game_private_notes set deleted_at = v_now, deleted_batch_id = v_batch
      where user_game_id = v_discard.id and deleted_at is null;
    update public.user_game_platforms set deleted_at = v_now, deleted_batch_id = v_batch
      where user_game_id = v_discard.id and deleted_at is null;
  elsif v_ug_from.id is not null then
    v_keep := v_ug_from;
  elsif v_ug_to.id is not null then
    v_keep := v_ug_to;
  end if;

  -- O mantido passa a apontar para o catálogo.
  if v_keep.id is not null and v_keep.game_id <> p_to_game_id then
    update public.user_games set game_id = p_to_game_id where id = v_keep.id;
  end if;

  update public.games set merged_into_game_id = p_to_game_id where id = p_from_game_id;

  insert into public.game_merges (
    id, user_id, from_game_id, to_game_id, kept_user_game_id, discarded_user_game_id, merged_at
  ) values (
    p_merge_id, v_uid, p_from_game_id, p_to_game_id, v_keep.id, v_discard.id, v_now
  )
  returning * into v_merge;

  return v_merge;
end;
$$;

-- ---------------------------------------------------------------------------
-- Grants: RPCs só para authenticated (o Supabase concede EXECUTE a anon por padrão).
-- ---------------------------------------------------------------------------

revoke execute on all functions in schema private from public;

revoke all on function
  public.set_status(uuid, public.user_game_status, uuid, public.hold_reason, text, date, public.date_precision),
  public.complete_game(
    uuid, uuid, public.date_precision, date, date, public.date_precision, public.completion_kind,
    public.play_mode, uuid, integer, smallint, text, public.visibility
  ),
  public.trash_item(text, uuid, public.user_game_status, public.hold_reason),
  public.restore_trash(uuid),
  public.merge_game(uuid, uuid, uuid, uuid)
from public, anon, authenticated;

grant execute on function
  public.set_status(uuid, public.user_game_status, uuid, public.hold_reason, text, date, public.date_precision),
  public.complete_game(
    uuid, uuid, public.date_precision, date, date, public.date_precision, public.completion_kind,
    public.play_mode, uuid, integer, smallint, text, public.visibility
  ),
  public.trash_item(text, uuid, public.user_game_status, public.hold_reason),
  public.restore_trash(uuid),
  public.merge_game(uuid, uuid, uuid, uuid)
to authenticated;

-- require_uid é chamada pelas RPCs (definer, como dono); não precisa de grant a clientes.
