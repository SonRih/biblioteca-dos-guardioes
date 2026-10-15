-- Fase 5 / Etapa 5A — conclusões completas e participantes por nome (ADR-013, ADR-014, doc 06 §2–3).
--
-- save_completion: cria ou edita uma conclusão e sincroniza os participantes
-- por nome (GUEST) numa transação só. Ao criar, pode marcar o jogo como
-- COMPLETED (evento datado pela conclusão), como complete_game; com
-- p_mark_completed = false, registra uma conclusão antiga sem mudar o status.
--
-- Sessões, edição de sessões e lixeira continuam pelos grants e RPCs da Fase 1
-- (INSERT/UPDATE por coluna em game_sessions, trash_item). O ordinal da
-- conclusão e o "rejogando" seguem derivados (ADR-013): nada novo é armazenado.

create function public.save_completion(
  p_completion_id uuid,
  p_user_game_id uuid,
  p_date_precision public.date_precision,
  p_completed_on date default null,
  p_kind public.completion_kind default 'MAIN',
  p_mode public.play_mode default 'SOLO',
  p_platform_id uuid default null,
  p_duration_seconds integer default null,
  p_rating smallint default null,
  p_notes text default null,
  p_visibility public.visibility default null,
  p_participants text[] default null,
  p_mark_completed boolean default true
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
  v_names text[];
  v_batch uuid := private.uuid_generate_v7();
begin
  if p_completion_id is null or not private.uuid_is_v7(p_completion_id) then
    raise exception 'p_completion_id deve ser UUID v7' using errcode = '22023';
  end if;

  -- Participantes: nomes sem espaços nas pontas, sem vazios e sem repetir
  -- (ignorando maiúsculas), na ordem enviada. Nulo = não mexer; vazio = nenhum.
  if p_participants is not null then
    select coalesce(pg_catalog.array_agg(d.name order by d.ord), '{}')
    into v_names
    from (
      select distinct on (pg_catalog.lower(pg_catalog.btrim(t.name)))
        pg_catalog.btrim(t.name) as name, t.ord
      from pg_catalog.unnest(p_participants) with ordinality as t(name, ord)
      where pg_catalog.btrim(coalesce(t.name, '')) <> ''
      order by pg_catalog.lower(pg_catalog.btrim(t.name)), t.ord
    ) d;
    if pg_catalog.cardinality(v_names) > 20 then
      raise exception 'no máximo 20 participantes por conclusão' using errcode = '22023';
    end if;
  end if;

  select * into v_completion from public.game_completions c where c.id = p_completion_id for update;

  if found then
    -- Edição: mesma conclusão, do mesmo dono e do mesmo jogo, fora da lixeira.
    if v_completion.user_id <> v_uid or v_completion.user_game_id <> p_user_game_id then
      raise exception 'p_completion_id já usado em outra mutação' using errcode = '23505';
    end if;
    if v_completion.deleted_at is not null then
      raise exception 'conclusão não encontrada' using errcode = 'P0002';
    end if;
    v_ug := private.lock_user_game(p_user_game_id, v_uid);

    update public.game_completions
    set completed_on = p_completed_on,
        date_precision = p_date_precision,
        kind = p_kind,
        mode = p_mode,
        platform_id = p_platform_id,
        duration_seconds = p_duration_seconds,
        rating = p_rating,
        notes = p_notes,
        visibility = coalesce(p_visibility, visibility)
    where id = p_completion_id
    returning * into v_completion;
  else
    v_ug := private.lock_user_game(p_user_game_id, v_uid);

    insert into public.game_completions (
      id, user_id, user_game_id, completed_on, date_precision, kind, mode, platform_id,
      duration_seconds, rating, notes, visibility
    ) values (
      p_completion_id, v_uid, v_ug.id, p_completed_on, p_date_precision, p_kind, p_mode, p_platform_id,
      p_duration_seconds, p_rating, p_notes, p_visibility
    )
    returning * into v_completion;

    if p_mark_completed and v_ug.status <> 'COMPLETED' then
      perform private.apply_status(
        v_ug, 'COMPLETED', null, v_ug.status_note, null, p_completed_on, p_date_precision
      );
    end if;
  end if;

  if v_names is not null then
    -- Quem saiu da lista vai para a lixeira (num lote próprio, desfazível).
    update public.completion_participants p
    set deleted_at = pg_catalog.now(), deleted_batch_id = v_batch
    where p.completion_id = p_completion_id
      and p.deleted_at is null
      and p.kind = 'GUEST'
      and not exists (
        select 1 from pg_catalog.unnest(v_names) as n(name)
        where pg_catalog.lower(n.name) = pg_catalog.lower(p.display_name)
      );

    -- Quem continua só tem a grafia atualizada.
    update public.completion_participants p
    set display_name = n.name
    from pg_catalog.unnest(v_names) as n(name)
    where p.completion_id = p_completion_id
      and p.deleted_at is null
      and p.kind = 'GUEST'
      and pg_catalog.lower(p.display_name) = pg_catalog.lower(n.name)
      and p.display_name <> n.name;

    insert into public.completion_participants (id, user_id, completion_id, kind, display_name)
    select private.uuid_generate_v7(), v_uid, p_completion_id, 'GUEST', n.name
    from pg_catalog.unnest(v_names) with ordinality as n(name, ord)
    where not exists (
      select 1 from public.completion_participants p
      where p.completion_id = p_completion_id
        and p.deleted_at is null
        and pg_catalog.lower(p.display_name) = pg_catalog.lower(n.name)
    )
    order by n.ord;
  end if;

  return v_completion;
end;
$$;

revoke all on function public.save_completion(
  uuid, uuid, public.date_precision, date, public.completion_kind, public.play_mode, uuid, integer,
  smallint, text, public.visibility, text[], boolean
) from public, anon, authenticated;

grant execute on function public.save_completion(
  uuid, uuid, public.date_precision, date, public.completion_kind, public.play_mode, uuid, integer,
  smallint, text, public.visibility, text[], boolean
) to authenticated;
