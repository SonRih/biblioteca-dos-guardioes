-- Fase 2 / Etapa 2C — dados e LGPD (doc 04 §7, ADR-019).
--
-- - data_requests: prova de atendimento de exportação e exclusão (sem FK).
-- - private.personal_data_registry: fonte única das tabelas com dado pessoal,
--   usada pela exportação; um teste pgTAP falha se uma tabela pessoal ficar de fora.
-- - RPCs só para service role (Edge Functions): export_user_data,
--   prepare_account_deletion, expurgo da lixeira e de exportações vencidas.
-- - list_trash (SECURITY INVOKER): itens na lixeira, por lote, para a UI.
-- - Bucket privado `exports` (só service role; o usuário baixa por link assinado).
-- - Agendamento diário do expurgo (pg_cron + pg_net), lendo URL e segredo do Vault.

create type public.data_request_type as enum ('EXPORT', 'DELETE_ACCOUNT');
create type public.data_request_status as enum ('PENDING', 'PROCESSING', 'DONE', 'FAILED');

-- ---------------------------------------------------------------------------
-- data_requests (doc 04 §7)
-- ---------------------------------------------------------------------------

create table public.data_requests (
  id uuid primary key default private.uuid_generate_v7(),
  -- Sem FK: o registro sobrevive à exclusão da conta como prova de atendimento.
  user_id uuid not null,
  type public.data_request_type not null,
  status public.data_request_status not null default 'PENDING',
  requested_at timestamptz not null default now(),
  completed_at timestamptz,
  -- Caminho no bucket `exports`; apagado (e anulado) quando a exportação vence.
  export_path text,
  constraint data_requests_id_v7 check (private.uuid_is_v7(id)),
  constraint data_requests_export_path_only_export check (export_path is null or type = 'EXPORT'),
  constraint data_requests_completed_when_final check ((completed_at is not null) = (status in ('DONE', 'FAILED')))
);

comment on table public.data_requests is
  'Pedidos de exportação e exclusão de conta (ADR-019). Sem conteúdo pessoal; escrita só pelo servidor.';

create index data_requests_user_requested_idx on public.data_requests (user_id, requested_at desc);

alter table public.data_requests enable row level security;
revoke all on table public.data_requests from anon, authenticated;
grant select on table public.data_requests to authenticated;

create policy data_requests_select_own on public.data_requests
  for select to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Registro de dados pessoais (ADR-019: "toda tabela nova com dado pessoal
-- declara dono, ON DELETE, inclusão no export e regra de expurgo").
-- ---------------------------------------------------------------------------

create table private.personal_data_registry (
  table_name text primary key,
  -- Coluna que identifica o dono (o usuário exportado/excluído).
  owner_column text not null,
  in_export boolean not null default true,
  -- Como a linha sai na exclusão de conta e no expurgo.
  deletion text not null,
  constraint personal_data_registry_deletion check (char_length(deletion) > 0)
);

revoke all on table private.personal_data_registry from public, anon, authenticated;

insert into private.personal_data_registry (table_name, owner_column, in_export, deletion) values
  ('profiles', 'id', true, 'CASCADE de auth.users'),
  ('profile_bios', 'user_id', true, 'CASCADE de profiles'),
  ('user_settings', 'user_id', true, 'CASCADE de profiles'),
  ('user_roles', 'user_id', true, 'CASCADE de profiles; granted_by vira NULL'),
  ('games', 'owner_user_id', true, 'jogos manuais: CASCADE de profiles; created_by vira NULL'),
  ('user_games', 'user_id', true, 'CASCADE de profiles; lixeira: expurgo após 30 dias'),
  ('user_game_private_notes', 'user_id', true, 'CASCADE; lixeira'),
  ('user_game_platforms', 'user_id', true, 'CASCADE; lixeira'),
  ('user_game_status_events', 'user_id', true, 'CASCADE (eventos [E])'),
  ('game_sessions', 'user_id', true, 'CASCADE; lixeira'),
  ('playtime_snapshots', 'user_id', true, 'CASCADE (eventos [E])'),
  ('game_completions', 'user_id', true, 'CASCADE; lixeira'),
  ('completion_participants', 'user_id', true,
    'CASCADE (dono da conclusão); participação em conclusão alheia vira REMOVED antes (prepare_account_deletion)'),
  ('game_moments', 'user_id', true, 'CASCADE; lixeira'),
  ('captures', 'user_id', true, 'CASCADE; objeto no Storage apagado pela Edge Function; lixeira'),
  ('user_game_achievements', 'user_id', true, 'CASCADE; lixeira'),
  ('game_merges', 'user_id', true, 'CASCADE de profiles'),
  ('data_requests', 'user_id', true, 'mantido sem FK (prova de atendimento, sem conteúdo pessoal)');

-- ---------------------------------------------------------------------------
-- Exportação: tudo do usuário, a partir do registro (service role).
-- ---------------------------------------------------------------------------

create function public.export_user_data(p_user_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_entry record;
  v_rows jsonb;
  v_tables jsonb := '{}'::jsonb;
  v_account jsonb;
  v_files jsonb;
begin
  if p_user_id is null then
    raise exception 'usuário obrigatório' using errcode = '22023';
  end if;

  select pg_catalog.jsonb_build_object(
    'email', u.email,
    'created_at', u.created_at,
    'last_sign_in_at', u.last_sign_in_at,
    'providers', u.raw_app_meta_data -> 'providers'
  ) into v_account
  from auth.users u
  where u.id = p_user_id;

  if v_account is null then
    raise exception 'usuário não encontrado' using errcode = 'P0002';
  end if;

  for v_entry in
    select r.table_name, r.owner_column from private.personal_data_registry r
    where r.in_export order by r.table_name
  loop
    execute pg_catalog.format(
      'select coalesce(pg_catalog.jsonb_agg(pg_catalog.to_jsonb(t)), ''[]''::jsonb) from public.%I t where t.%I = $1',
      v_entry.table_name, v_entry.owner_column
    ) into v_rows using p_user_id;
    v_tables := v_tables || pg_catalog.jsonb_build_object(v_entry.table_name, v_rows);
  end loop;

  select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
    'bucket', o.bucket_id,
    'path', o.name,
    'size_bytes', (o.metadata ->> 'size')::bigint,
    'mime_type', o.metadata ->> 'mimetype',
    'created_at', o.created_at
  ) order by o.bucket_id, o.name), '[]'::jsonb) into v_files
  from storage.objects o
  where o.bucket_id in ('captures', 'avatars')
    and (storage.foldername(o.name))[1] = p_user_id::text;

  return pg_catalog.jsonb_build_object(
    'format_version', 1,
    'generated_at', pg_catalog.now(),
    'user_id', p_user_id,
    'account', v_account,
    'tables', v_tables,
    'storage_files', v_files
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Exclusão de conta, passo 1 da ADR-019: participações em conclusões de
-- outras pessoas viram REMOVED (o CHECK impede o SET NULL com kind = USER).
-- ---------------------------------------------------------------------------

create function public.prepare_account_deletion(p_user_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  update public.completion_participants
  set kind = 'REMOVED', participant_user_id = null, display_name = null,
      invite_status = null, responded_at = null
  where participant_user_id = p_user_id and user_id <> p_user_id;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- ---------------------------------------------------------------------------
-- Expurgo da lixeira (ADR-019): o que passou de 30 dias sai de vez. Os objetos
-- do Storage são apagados antes, pela Storage API (Edge Function purge-trash).
-- ---------------------------------------------------------------------------

-- Arquivos de capturas vencidas na lixeira (a capturas e a user_games vencidos).
create function public.list_expired_trash_objects()
returns table (bucket text, path text)
language sql
stable
security definer
set search_path = ''
as $$
  select 'captures'::text, c.storage_path
  from public.captures c
  left join public.user_games ug on ug.id = c.user_game_id
  where c.deleted_at < pg_catalog.now() - interval '30 days'
     or ug.deleted_at < pg_catalog.now() - interval '30 days';
$$;

-- Apaga as linhas vencidas. Pais primeiro: a cascata leva os filhos do lote.
create function public.purge_expired_trash()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_limit timestamptz := pg_catalog.now() - interval '30 days';
  v_table text;
  v_count integer;
  v_total integer := 0;
begin
  foreach v_table in array array[
    'user_games', 'game_completions', 'completion_participants', 'user_game_private_notes',
    'user_game_platforms', 'game_sessions', 'game_moments', 'captures', 'user_game_achievements'
  ] loop
    execute pg_catalog.format('delete from public.%I where deleted_at < $1', v_table) using v_limit;
    get diagnostics v_count = row_count;
    v_total := v_total + v_count;
  end loop;
  return v_total;
end;
$$;

-- Exportações vencidas (24 h): o arquivo é apagado pela Edge Function e o caminho anulado aqui.
create function public.list_expired_exports()
returns table (request_id uuid, path text)
language sql
stable
security definer
set search_path = ''
as $$
  select d.id, d.export_path
  from public.data_requests d
  where d.export_path is not null and d.completed_at < pg_catalog.now() - interval '24 hours';
$$;

create function public.clear_export_paths(p_request_ids uuid[])
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  update public.data_requests set export_path = null where id = any (p_request_ids);
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- ---------------------------------------------------------------------------
-- list_trash (UI): itens na lixeira do próprio usuário, um por lote, com o
-- nome do jogo para contexto. SECURITY INVOKER: a RLS limita ao dono.
-- ---------------------------------------------------------------------------

create function public.list_trash()
returns table (
  batch_id uuid,
  deleted_at timestamptz,
  expires_at timestamptz,
  entity text,
  game_title text,
  item_count integer
)
language sql
stable
security invoker
set search_path = ''
as $$
  with items as (
    select 'user_game'::text as entity, x.deleted_batch_id, x.deleted_at, x.id as user_game_id, 1 as rank
      from public.user_games x where x.deleted_at is not null
    union all
    select 'completion', x.deleted_batch_id, x.deleted_at, x.user_game_id, 2 from public.game_completions x where x.deleted_at is not null
    union all
    select 'session', x.deleted_batch_id, x.deleted_at, x.user_game_id, 3 from public.game_sessions x where x.deleted_at is not null
    union all
    select 'moment', x.deleted_batch_id, x.deleted_at, x.user_game_id, 3 from public.game_moments x where x.deleted_at is not null
    union all
    select 'capture', x.deleted_batch_id, x.deleted_at, x.user_game_id, 3 from public.captures x where x.deleted_at is not null
    union all
    select 'achievement', x.deleted_batch_id, x.deleted_at, x.user_game_id, 3 from public.user_game_achievements x where x.deleted_at is not null
    union all
    select 'user_game_platform', x.deleted_batch_id, x.deleted_at, x.user_game_id, 3 from public.user_game_platforms x where x.deleted_at is not null
    union all
    select 'private_note', x.deleted_batch_id, x.deleted_at, x.user_game_id, 3 from public.user_game_private_notes x where x.deleted_at is not null
    union all
    select 'participant', p.deleted_batch_id, p.deleted_at, c.user_game_id, 4
      from public.completion_participants p join public.game_completions c on c.id = p.completion_id
      where p.deleted_at is not null
  ),
  ranked as (
    select i.*, pg_catalog.row_number() over (partition by i.deleted_batch_id order by i.rank) as pos,
           pg_catalog.count(*) over (partition by i.deleted_batch_id) as total
    from items i
    where i.deleted_at > pg_catalog.now() - interval '30 days'
  )
  select r.deleted_batch_id, r.deleted_at, r.deleted_at + interval '30 days', r.entity, g.title, r.total::integer
  from ranked r
  join public.user_games ug on ug.id = r.user_game_id
  join public.games g on g.id = ug.game_id
  where r.pos = 1
  order by r.deleted_at desc;
$$;

-- ---------------------------------------------------------------------------
-- Bucket de exportações: privado, sem políticas para clientes (só service role;
-- o usuário baixa pelo link assinado de curta duração).
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('exports', 'exports', false, 52428800, array['application/zip']);

-- ---------------------------------------------------------------------------
-- Agendamento do expurgo: todo dia às 03:15 UTC, pg_cron chama a Edge Function
-- purge-trash via pg_net. URL e segredo vêm do Vault (configurados por
-- ambiente; ver docs/05). Sem eles, o job não faz nada.
-- ---------------------------------------------------------------------------

create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron with schema pg_catalog;

create function private.invoke_purge_trash()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
begin
  select s.decrypted_secret into v_url from vault.decrypted_secrets s where s.name = 'purge_trash_url';
  select s.decrypted_secret into v_secret from vault.decrypted_secrets s where s.name = 'purge_trash_secret';
  if v_url is null or v_secret is null then
    raise notice 'purge_trash_url/purge_trash_secret ausentes no Vault: expurgo não agendado neste ambiente';
    return;
  end if;
  perform net.http_post(
    url := v_url,
    headers := pg_catalog.jsonb_build_object('content-type', 'application/json', 'x-purge-secret', v_secret),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
end;
$$;

select cron.schedule('purge-trash-daily', '15 3 * * *', 'select private.invoke_purge_trash()');

-- ---------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------

revoke execute on all functions in schema private from public;

revoke all on function
  public.export_user_data(uuid),
  public.prepare_account_deletion(uuid),
  public.list_expired_trash_objects(),
  public.purge_expired_trash(),
  public.list_expired_exports(),
  public.clear_export_paths(uuid[]),
  public.list_trash()
from public, anon, authenticated;

-- Só as Edge Functions (service role).
grant execute on function
  public.export_user_data(uuid),
  public.prepare_account_deletion(uuid),
  public.list_expired_trash_objects(),
  public.purge_expired_trash(),
  public.list_expired_exports(),
  public.clear_export_paths(uuid[])
to service_role;

grant execute on function public.list_trash() to authenticated;
