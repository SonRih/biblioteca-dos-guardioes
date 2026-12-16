-- Fase 12E: sincronização com a Steam (ADR-064).
-- Liga appids da Steam a jogos que já estão no catálogo (referência externa exata, ADR-011).
-- Só a service role (Edge Function steam-sync) executa; nunca cria jogos de catálogo.

create function public.catalog_link_external_refs(p_source public.external_source, p_pairs jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_el jsonb;
  v_game uuid;
  v_ext text;
  v_count integer := 0;
begin
  if p_source not in ('STEAM', 'GOG', 'EPIC') then
    raise exception 'fonte não permitida' using errcode = '22023';
  end if;
  if p_pairs is null or pg_catalog.jsonb_typeof(p_pairs) <> 'array' or pg_catalog.jsonb_array_length(p_pairs) > 200 then
    raise exception 'lote inválido' using errcode = '22023';
  end if;
  for v_el in select value from pg_catalog.jsonb_array_elements(p_pairs) loop
    v_ext := pg_catalog.btrim(coalesce(v_el ->> 'external_id', ''));
    if v_ext !~ '^[0-9]{1,15}$' then
      continue;
    end if;
    select g.id into v_game from public.games g
    where g.id = (v_el ->> 'game_id')::uuid and g.owner_user_id is null and g.merged_into_game_id is null;
    if v_game is null then
      continue;
    end if;
    -- Um appid pertence a um único jogo; se já existe a referência, ela vale.
    insert into public.game_external_refs (game_id, source, external_id)
    values (v_game, p_source, v_ext)
    on conflict (source, external_id) do nothing;
    if found then
      v_count := v_count + 1;
    end if;
  end loop;
  return v_count;
end;
$$;

revoke all on function public.catalog_link_external_refs(public.external_source, jsonb) from public, anon, authenticated;
grant execute on function public.catalog_link_external_refs(public.external_source, jsonb) to service_role;

-- A cota por usuário da Steam usa o mesmo registro operacional de abuso do catálogo.
alter table private.catalog_rate_events drop constraint catalog_rate_events_action;
alter table private.catalog_rate_events
  add constraint catalog_rate_events_action check (action in ('search', 'import', 'steam'));
