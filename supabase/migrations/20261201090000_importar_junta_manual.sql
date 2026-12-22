-- Fase 14.5 — importar a biblioteca junta com o que já existe (ADR-082).
--
-- O dono importa os zerados pela planilha quase todo dia; jogos que o IGDB não reconheceu na hora
-- ficam como cadastro manual. Quando a biblioteca da loja (Steam, Playnite/Epic, GOG) chega depois
-- com o mesmo jogo já casado no catálogo, import_accept juntava só pelo jogo do catálogo e criava
-- uma segunda cópia. Agora, se existe exatamente um jogo manual do dono com o mesmo título
-- normalizado, ele é fundido ao jogo do catálogo (merge_game, o mesmo do "Vincular", reversível) e
-- recebe a loja/plataforma da importação. Zerados, sessões e notas ficam onde estavam.

create or replace function public.import_accept(
  p_account_id uuid,
  p_entry_ids uuid[] default null,
  p_status public.user_game_status default 'BACKLOG'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_account public.integration_accounts;
  v_entry public.external_library_entries;
  v_ug_id uuid;
  v_platform uuid;
  v_created uuid[] := '{}';
  v_created_n integer := 0;
  v_linked_n integer := 0;
  v_run uuid := private.uuid_generate_v7();
  v_hold public.hold_reason;
  v_manual_ug uuid;
  v_manual_game uuid;
  v_merged_n integer := 0;
begin
  if p_status = 'COMPLETED' then
    raise exception 'a importação não marca jogos como concluídos; use as sugestões' using errcode = '22023';
  end if;
  v_hold := case when p_status = 'ON_HOLD' then 'OTHER'::public.hold_reason end;
  select * into v_account from public.integration_accounts a
  where a.id = p_account_id and a.user_id = v_uid for update;
  if not found then
    raise exception 'conta não encontrada' using errcode = 'P0002';
  end if;
  if p_entry_ids is not null and pg_catalog.cardinality(p_entry_ids) > 1000 then
    raise exception 'no máximo 1000 jogos por vez' using errcode = '22023';
  end if;

  for v_entry in
    select e.* from public.external_library_entries e
    where e.integration_account_id = p_account_id and e.user_id = v_uid
      and e.state = 'PENDING' and e.match_status in ('EXACT', 'CONFIRMED') and e.matched_game_id is not null
      and (p_entry_ids is null or e.id = any (p_entry_ids))
    order by e.title, e.id
  loop
    select ug.id into v_ug_id from public.user_games ug
    where ug.user_id = v_uid and ug.game_id = v_entry.matched_game_id and ug.deleted_at is null;

    -- O mesmo jogo já está na biblioteca como cadastro manual (veio da planilha de zerados ou foi
    -- digitado): junta ao jogo do catálogo em vez de duplicar (Fase 14.5, ADR-082). Só com um
    -- único manual de mesmo título normalizado; a junção é a mesma do "Vincular" (reversível).
    if v_ug_id is null then
      select min(ug.id::text)::uuid, min(g.id::text)::uuid into v_manual_ug, v_manual_game
      from public.user_games ug
      join public.games g on g.id = ug.game_id
      where ug.user_id = v_uid and ug.deleted_at is null
        and g.owner_user_id = v_uid and g.merged_into_game_id is null
        and g.normalized_title = (select t.normalized_title from public.games t where t.id = v_entry.matched_game_id)
      having count(*) = 1;
      if v_manual_ug is not null then
        perform public.merge_game(private.uuid_generate_v7(), v_manual_game, v_entry.matched_game_id);
        v_ug_id := v_manual_ug;
        v_merged_n := v_merged_n + 1;
        v_linked_n := v_linked_n + 1;
      end if;
    end if;

    if v_ug_id is null then
      v_ug_id := private.uuid_generate_v7();
      insert into public.user_games (id, user_id, game_id, status, hold_reason, visibility, origin)
      values (
        v_ug_id, v_uid, v_entry.matched_game_id, p_status, v_hold,
        private.default_visibility(v_uid, 'game'), 'IMPORT'
      );
      v_created := v_created || v_ug_id;
      v_created_n := v_created_n + 1;
    else
      v_linked_n := v_linked_n + 1;
    end if;

    v_platform := private.store_platform_id(v_entry.store);
    if v_platform is not null and not exists (
      select 1 from public.user_game_platforms p
      where p.user_game_id = v_ug_id and p.platform_id = v_platform and p.deleted_at is null
    ) then
      insert into public.user_game_platforms (id, user_id, user_game_id, platform_id, origin)
      values (private.uuid_generate_v7(), v_uid, v_ug_id, v_platform, 'IMPORT');
    end if;

    update public.external_library_entries
    set state = 'IMPORTED', imported_user_game_id = v_ug_id
    where id = v_entry.id;

    perform private.refresh_source_snapshot(v_ug_id, p_account_id);

    -- "Concluído"/favorito na fonte viram sugestões para o dono; nada é aplicado.
    if v_entry.completed_hint then
      insert into public.import_suggestions (
        user_id, integration_account_id, entry_id, kind, target_user_game_id, payload
      ) values (
        v_uid, p_account_id, v_entry.id, 'MARK_COMPLETED', v_ug_id,
        pg_catalog.jsonb_build_object('title', v_entry.title, 'source', v_account.source)
      ) on conflict (entry_id, kind) do update set target_user_game_id = excluded.target_user_game_id
        where public.import_suggestions.status = 'PENDING';
    end if;
    if v_entry.favorite_hint then
      insert into public.import_suggestions (
        user_id, integration_account_id, entry_id, kind, target_user_game_id, payload
      ) values (
        v_uid, p_account_id, v_entry.id, 'OTHER', v_ug_id,
        pg_catalog.jsonb_build_object('title', v_entry.title, 'hint', 'favorite', 'source', v_account.source)
      ) on conflict (entry_id, kind) do update set target_user_game_id = excluded.target_user_game_id
        where public.import_suggestions.status = 'PENDING';
    end if;
  end loop;

  if v_created_n + v_linked_n > 0 then
    insert into public.import_runs (id, user_id, integration_account_id, kind, created_user_game_ids, counts)
    values (
      v_run, v_uid, p_account_id, 'LIBRARY', v_created,
      pg_catalog.jsonb_build_object('created', v_created_n, 'linked_existing', v_linked_n,
        'merged_manual', v_merged_n, 'status', p_status)
    );
  end if;
  return pg_catalog.jsonb_build_object(
    'run_id', case when v_created_n + v_linked_n > 0 then v_run end,
    'created', v_created_n, 'linked_existing', v_linked_n, 'merged_manual', v_merged_n
  );
end;
$$;

