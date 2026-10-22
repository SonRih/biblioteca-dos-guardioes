-- Fase 8 / Etapa 8A — XP e níveis (doc 04 §10, doc 11, ADR-028, ADR-050).
--
-- - xp_rules e levels: tabelas globais, só leitura para autenticados.
-- - xp_events [E]: ledger. Crédito, compensação (lixeira) e restauração
--   (restore_trash); o líquido de uma fonte é sempre 0 ou o valor creditado.
-- - user_levels: cache reconstruível (total e nível); user_level_ups [E]: a
--   primeira vez em cada nível (fonte da atividade LEVEL_UP e das recompensas).
-- - private.grant_xp é a única porta de crédito, chamada por triggers AFTER
--   INSERT nas fontes (mesma transação, qualquer caminho). Nunca por UPDATE.
-- - private.rebuild_xp(user_id) reprocessa as fontes MANUAL pela ordem de
--   created_at, com os mesmos tetos; roda uma vez aqui, para todos.

-- ---------------------------------------------------------------------------
-- Tabelas globais
-- ---------------------------------------------------------------------------

create table public.xp_rules (
  rule_key text primary key,
  source_type text not null,
  amount integer not null,
  daily_cap integer,
  uniqueness text not null default 'PER_SOURCE',
  active boolean not null default true,
  version integer not null default 1,
  description text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint xp_rules_key check (rule_key ~ '^[A-Z][A-Z_]{1,40}$'),
  constraint xp_rules_amount check (amount > 0),
  constraint xp_rules_daily_cap check (daily_cap is null or daily_cap >= amount),
  constraint xp_rules_uniqueness check (uniqueness in ('PER_SOURCE', 'PER_USER', 'NONE')),
  constraint xp_rules_version check (version >= 1),
  constraint xp_rules_description check (char_length(description) between 1 and 120)
);

comment on table public.xp_rules is
  'Regras de XP (ADR-050). Nunca apagadas: desativadas. Valor e teto vêm sempre daqui.';

create trigger xp_rules_touch_timestamps before insert or update on public.xp_rules
  for each row execute function private.tg_touch_timestamps();

create table public.levels (
  level integer primary key,
  xp_required integer not null unique,
  constraint levels_level check (level >= 1),
  constraint levels_xp check (xp_required >= 0)
);

comment on table public.levels is 'Curva de níveis: xp_required(L) = 10 × (L² − 1) (ADR-050 §7).';

insert into public.xp_rules (rule_key, source_type, amount, daily_cap, description) values
  ('GAME_ADDED', 'user_game', 10, 200, 'Jogo adicionado à biblioteca'),
  ('GAME_STARTED', 'user_game', 20, 100, 'Começou a jogar'),
  ('SESSION_LOGGED', 'session', 15, 60, 'Sessão de jogo registrada'),
  ('COMPLETION', 'completion', 150, 450, 'Jogo zerado'),
  ('REPLAY_COMPLETED', 'completion', 100, 300, 'Replay concluído'),
  ('MOMENT', 'moment', 15, 75, 'Momento registrado'),
  ('CAPTURE', 'capture', 10, 50, 'Captura enviada'),
  ('COLLECTION_CREATED', 'collection', 20, 40, 'Lista criada');

insert into public.levels (level, xp_required)
select l, 10 * (l * l - 1) from generate_series(1, 100) as l;

-- ---------------------------------------------------------------------------
-- Ledger e cache
-- ---------------------------------------------------------------------------

create table public.xp_events (
  id uuid primary key default private.uuid_generate_v7(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  rule_key text not null references public.xp_rules (rule_key) on delete restrict,
  source_type text not null,
  source_id uuid not null,
  amount integer not null,
  -- NO ACTION (e não RESTRICT): a exclusão de conta apaga o ledger num só
  -- comando; um evento anulado nunca é apagado sozinho (ADR-050 §4).
  voids_event_id uuid references public.xp_events (id),
  -- Data local de REGISTRO (fuso do usuário): base do teto diário.
  local_date date not null,
  created_at timestamptz not null default now(),
  server_seq bigint not null default 0,
  origin public.data_origin not null default 'SYSTEM',
  constraint xp_events_id_v7 check (private.uuid_is_v7(id)),
  constraint xp_events_source_type check (
    source_type in ('user_game', 'session', 'completion', 'moment', 'capture', 'collection')
  ),
  constraint xp_events_amount check (amount <> 0),
  -- Compensação sempre anula um evento; crédito original não anula nada.
  constraint xp_events_voids check (amount > 0 or voids_event_id is not null)
);

comment on table public.xp_events is
  'Ledger de XP [E] (ADR-028, ADR-050): crédito, compensação e restauração. Só o servidor escreve.';

-- Um crédito original por fonte; restaurações (voids_event_id) ficam de fora.
create unique index xp_events_source_unique
  on public.xp_events (user_id, rule_key, source_id) where amount > 0 and voids_event_id is null;
-- Cada evento é anulado no máximo uma vez.
create unique index xp_events_voids_unique on public.xp_events (voids_event_id);
create index xp_events_user_cap_idx on public.xp_events (user_id, rule_key, local_date);
create index xp_events_user_source_idx on public.xp_events (user_id, source_id);
create index xp_events_user_created_idx on public.xp_events (user_id, created_at desc);
create index xp_events_user_server_seq_idx on public.xp_events (user_id, server_seq);

create table public.user_levels (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  total_xp integer not null default 0,
  level integer not null default 1 references public.levels (level),
  updated_at timestamptz not null default now(),
  constraint user_levels_total check (total_xp >= 0)
);

comment on table public.user_levels is 'Cache de XP e nível (ADR-050 §5); reconstruível por private.rebuild_xp.';

create table public.user_level_ups (
  id uuid primary key default private.uuid_generate_v7(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  level integer not null references public.levels (level),
  -- O evento que cruzou o limiar (fonte da atividade LEVEL_UP, Fase 9).
  xp_event_id uuid not null references public.xp_events (id) on delete cascade,
  created_at timestamptz not null default now(),
  server_seq bigint not null default 0,
  origin public.data_origin not null default 'SYSTEM',
  constraint user_level_ups_id_v7 check (private.uuid_is_v7(id)),
  constraint user_level_ups_level check (level >= 2),
  constraint user_level_ups_unique unique (user_id, level)
);

comment on table public.user_level_ups is
  'Primeira vez em cada nível [E] (ADR-050 §5). Cair e voltar não grava de novo.';

create index user_level_ups_xp_event_id_idx on public.user_level_ups (xp_event_id);
create index user_level_ups_user_server_seq_idx on public.user_level_ups (user_id, server_seq);

-- Inserção: created_at do servidor, salvo na reconstrução (data da fonte).
create function private.tg_xp_event_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.uuid_is_v7(new.id) then
    raise exception 'id deve ser UUID v7 (%.%)', tg_table_schema, tg_table_name
      using errcode = 'check_violation';
  end if;
  if pg_catalog.current_setting('app.xp_rebuild', true) is distinct from 'on' or new.created_at is null then
    new.created_at := pg_catalog.now();
  end if;
  new.server_seq := pg_catalog.nextval('private.sync_seq');
  return new;
end;
$$;

-- Imutáveis; DELETE só pela cascata do pai ou dentro de rebuild_xp.
create function private.tg_xp_event_immutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' and (
    pg_catalog.pg_trigger_depth() > 1
    or pg_catalog.current_setting('app.xp_rebuild', true) = 'on'
  ) then
    return old;
  end if;
  raise exception 'evento imutável: % não é permitido em %.%', tg_op, tg_table_schema, tg_table_name
    using errcode = 'P0001';
end;
$$;

create trigger xp_events_insert before insert on public.xp_events
  for each row execute function private.tg_xp_event_insert();
create trigger xp_events_immutable before update or delete on public.xp_events
  for each row execute function private.tg_xp_event_immutable();
create trigger user_level_ups_insert before insert on public.user_level_ups
  for each row execute function private.tg_xp_event_insert();
create trigger user_level_ups_immutable before update or delete on public.user_level_ups
  for each row execute function private.tg_xp_event_immutable();

-- ---------------------------------------------------------------------------
-- Núcleo: aplicar, creditar, compensar, restaurar
-- ---------------------------------------------------------------------------

-- Soma ao cache e registra a primeira vez em cada nível alcançado.
create function private.xp_apply(p_user_id uuid, p_delta integer, p_event_id uuid, p_at timestamptz)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_total integer;
  v_level integer;
begin
  -- UPDATE antes do INSERT: o CHECK vale para a linha proposta mesmo com ON
  -- CONFLICT, e uma compensação nunca é o primeiro evento do usuário.
  update public.user_levels
  set total_xp = total_xp + p_delta, updated_at = pg_catalog.now()
  where user_id = p_user_id
  returning total_xp into v_total;
  if not found then
    insert into public.user_levels (user_id, total_xp, level)
    values (p_user_id, p_delta, 1)
    returning total_xp into v_total;
  end if;

  select max(l.level) into v_level from public.levels l where l.xp_required <= v_total;
  update public.user_levels set level = v_level where user_id = p_user_id and level <> v_level;

  insert into public.user_level_ups (user_id, level, xp_event_id, created_at)
  select p_user_id, l.level, p_event_id, p_at
  from public.levels l
  where l.level between 2 and v_level
  on conflict (user_id, level) do nothing;
end;
$$;

-- Única porta de crédito (ADR-050 §2). Valor e teto de xp_rules; teto pela
-- data local de registro; idempotente por fonte. Devolve o evento ou NULL.
create function private.grant_xp(
  p_user_id uuid,
  p_rule_key text,
  p_source_type text,
  p_source_id uuid,
  p_at timestamptz default pg_catalog.now()
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rule public.xp_rules;
  v_local date := private.user_local_date(p_user_id, p_at);
  v_used integer;
  v_id uuid;
begin
  select * into v_rule from public.xp_rules r where r.rule_key = p_rule_key;
  if not found or not v_rule.active then
    return null;
  end if;
  if v_rule.source_type <> p_source_type then
    raise exception 'fonte % não vale para a regra %', p_source_type, p_rule_key using errcode = '22023';
  end if;

  -- Serializa por usuário: teto e cache sem corrida entre transações.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('xp:' || p_user_id::text, 0));

  if exists (
    select 1 from public.xp_events e
    where e.user_id = p_user_id and e.rule_key = p_rule_key and e.source_id = p_source_id
      and e.amount > 0 and e.voids_event_id is null
  ) then
    return null;
  end if;

  if v_rule.daily_cap is not null then
    select coalesce(sum(e.amount), 0) into v_used
    from public.xp_events e
    where e.user_id = p_user_id and e.rule_key = p_rule_key and e.local_date = v_local
      and e.amount > 0 and e.voids_event_id is null;
    if v_used + v_rule.amount > v_rule.daily_cap then
      return null;
    end if;
  end if;

  insert into public.xp_events (user_id, rule_key, source_type, source_id, amount, local_date, created_at)
  values (p_user_id, p_rule_key, p_source_type, p_source_id, v_rule.amount, v_local, p_at)
  returning id into v_id;

  perform private.xp_apply(p_user_id, v_rule.amount, v_id, p_at);
  return v_id;
end;
$$;

-- Fonte na lixeira: compensa cada evento positivo ainda não anulado.
create function private.void_xp(p_user_id uuid, p_source_id uuid, p_at timestamptz default pg_catalog.now())
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event public.xp_events;
  v_id uuid;
  v_count integer := 0;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('xp:' || p_user_id::text, 0));
  for v_event in
    select e.* from public.xp_events e
    where e.user_id = p_user_id and e.source_id = p_source_id and e.amount > 0
      and not exists (select 1 from public.xp_events v where v.voids_event_id = e.id)
    order by e.created_at, e.id
  loop
    insert into public.xp_events (
      user_id, rule_key, source_type, source_id, amount, voids_event_id, local_date, created_at
    ) values (
      p_user_id, v_event.rule_key, v_event.source_type, v_event.source_id, -v_event.amount, v_event.id,
      private.user_local_date(p_user_id, p_at), p_at
    )
    returning id into v_id;
    perform private.xp_apply(p_user_id, -v_event.amount, v_id, p_at);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

-- Fonte restaurada: anula cada compensação ainda não anulada (devolve o XP).
create function private.restore_xp(p_user_id uuid, p_source_id uuid, p_at timestamptz default pg_catalog.now())
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event public.xp_events;
  v_id uuid;
  v_count integer := 0;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('xp:' || p_user_id::text, 0));
  for v_event in
    select e.* from public.xp_events e
    where e.user_id = p_user_id and e.source_id = p_source_id and e.amount < 0
      and not exists (select 1 from public.xp_events v where v.voids_event_id = e.id)
    order by e.created_at, e.id
  loop
    insert into public.xp_events (
      user_id, rule_key, source_type, source_id, amount, voids_event_id, local_date, created_at
    ) values (
      p_user_id, v_event.rule_key, v_event.source_type, v_event.source_id, -v_event.amount, v_event.id,
      private.user_local_date(p_user_id, p_at), p_at
    )
    returning id into v_id;
    perform private.xp_apply(p_user_id, -v_event.amount, v_id, p_at);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

-- Conclusão é replay quando o jogo já tinha outra conclusão registrada antes
-- (na lixeira ou não): mesma decisão ao vivo e na reconstrução (ADR-050 §1).
create function private.xp_completion_rule(p_completion public.game_completions)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case when exists (
    select 1 from public.game_completions c
    where c.user_game_id = p_completion.user_game_id and c.id <> p_completion.id
      and (c.created_at, c.id) < (p_completion.created_at, p_completion.id)
  ) then 'REPLAY_COMPLETED' else 'COMPLETION' end;
$$;

-- ---------------------------------------------------------------------------
-- Triggers nas fontes: crédito no INSERT, compensação/restauração na lixeira.
-- Só origin MANUAL credita (importação nunca gera XP).
-- ---------------------------------------------------------------------------

create function private.tg_xp_on_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.origin <> 'MANUAL' then
    return null;
  end if;
  case tg_table_name
    when 'user_games' then
      perform private.grant_xp(new.user_id, 'GAME_ADDED', 'user_game', new.id, new.created_at);
    when 'user_game_status_events' then
      if new.to_status = 'PLAYING' then
        perform private.grant_xp(new.user_id, 'GAME_STARTED', 'user_game', new.user_game_id, new.created_at);
      end if;
    when 'game_sessions' then
      if new.source = 'MANUAL' and new.duration_seconds >= 900 then
        perform private.grant_xp(new.user_id, 'SESSION_LOGGED', 'session', new.id, new.created_at);
      end if;
    when 'game_completions' then
      perform private.grant_xp(new.user_id, private.xp_completion_rule(new), 'completion', new.id, new.created_at);
    when 'game_moments' then
      perform private.grant_xp(new.user_id, 'MOMENT', 'moment', new.id, new.created_at);
    when 'captures' then
      perform private.grant_xp(new.user_id, 'CAPTURE', 'capture', new.id, new.created_at);
    when 'collections' then
      perform private.grant_xp(new.user_id, 'COLLECTION_CREATED', 'collection', new.id, new.created_at);
  end case;
  return null;
end;
$$;

create function private.tg_xp_on_trash()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.deleted_at is null and new.deleted_at is not null then
    perform private.void_xp(new.user_id, new.id, new.deleted_at);
  elsif old.deleted_at is not null and new.deleted_at is null then
    perform private.restore_xp(new.user_id, new.id, pg_catalog.now());
  end if;
  return null;
end;
$$;

create trigger user_games_xp after insert on public.user_games
  for each row execute function private.tg_xp_on_insert();
create trigger user_game_status_events_xp after insert on public.user_game_status_events
  for each row execute function private.tg_xp_on_insert();
create trigger game_sessions_xp after insert on public.game_sessions
  for each row execute function private.tg_xp_on_insert();
create trigger game_completions_xp after insert on public.game_completions
  for each row execute function private.tg_xp_on_insert();
create trigger game_moments_xp after insert on public.game_moments
  for each row execute function private.tg_xp_on_insert();
create trigger captures_xp after insert on public.captures
  for each row execute function private.tg_xp_on_insert();
create trigger collections_xp after insert on public.collections
  for each row execute function private.tg_xp_on_insert();

create trigger user_games_xp_trash after update of deleted_at on public.user_games
  for each row execute function private.tg_xp_on_trash();
create trigger game_sessions_xp_trash after update of deleted_at on public.game_sessions
  for each row execute function private.tg_xp_on_trash();
create trigger game_completions_xp_trash after update of deleted_at on public.game_completions
  for each row execute function private.tg_xp_on_trash();
create trigger game_moments_xp_trash after update of deleted_at on public.game_moments
  for each row execute function private.tg_xp_on_trash();
create trigger captures_xp_trash after update of deleted_at on public.captures
  for each row execute function private.tg_xp_on_trash();
create trigger collections_xp_trash after update of deleted_at on public.collections
  for each row execute function private.tg_xp_on_trash();

-- ---------------------------------------------------------------------------
-- Reconstrução (ADR-050 §6): só service_role ou migration.
-- ---------------------------------------------------------------------------

create function private.rebuild_xp(p_user_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_action record;
  v_total integer;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('xp:' || p_user_id::text, 0));
  perform pg_catalog.set_config('app.xp_rebuild', 'on', true);

  delete from public.user_level_ups where user_id = p_user_id;
  delete from public.xp_events where user_id = p_user_id;
  delete from public.user_levels where user_id = p_user_id;

  for v_action in
    with grants as (
      select 'GAME_ADDED'::text as rule_key, 'user_game'::text as source_type, ug.id as source_id,
             ug.created_at as at, 1 as ord
      from public.user_games ug where ug.user_id = p_user_id and ug.origin = 'MANUAL'
      union all
      select * from (
        select distinct on (e.user_game_id) 'GAME_STARTED', 'user_game', e.user_game_id, e.created_at, 2
        from public.user_game_status_events e
        where e.user_id = p_user_id and e.origin = 'MANUAL' and e.to_status = 'PLAYING'
        order by e.user_game_id, e.created_at, e.id
      ) first_playing
    ),
    all_grants as (
      select * from grants
      union all
      select 'SESSION_LOGGED', 'session', s.id, s.created_at, 3
      from public.game_sessions s
      where s.user_id = p_user_id and s.origin = 'MANUAL' and s.source = 'MANUAL' and s.duration_seconds >= 900
      union all
      select private.xp_completion_rule(c), 'completion', c.id, c.created_at, 3
      from public.game_completions c where c.user_id = p_user_id and c.origin = 'MANUAL'
      union all
      select 'MOMENT', 'moment', m.id, m.created_at, 3
      from public.game_moments m where m.user_id = p_user_id and m.origin = 'MANUAL'
      union all
      select 'CAPTURE', 'capture', x.id, x.created_at, 3
      from public.captures x where x.user_id = p_user_id and x.origin = 'MANUAL'
      union all
      select 'COLLECTION_CREATED', 'collection', l.id, l.created_at, 3
      from public.collections l where l.user_id = p_user_id and l.origin = 'MANUAL'
    ),
    voids as (
      select id as source_id, deleted_at as at from public.user_games where user_id = p_user_id and deleted_at is not null
      union all
      select id, deleted_at from public.game_sessions where user_id = p_user_id and deleted_at is not null
      union all
      select id, deleted_at from public.game_completions where user_id = p_user_id and deleted_at is not null
      union all
      select id, deleted_at from public.game_moments where user_id = p_user_id and deleted_at is not null
      union all
      select id, deleted_at from public.captures where user_id = p_user_id and deleted_at is not null
      union all
      select id, deleted_at from public.collections where user_id = p_user_id and deleted_at is not null
    )
    select 'grant' as action, g.rule_key, g.source_type, g.source_id, g.at, 0 as phase, g.ord
    from all_grants g
    union all
    select 'void', null, null, v.source_id, v.at, 1, 0 from voids v
    order by at, phase, ord, source_id
  loop
    if v_action.action = 'grant' then
      perform private.grant_xp(p_user_id, v_action.rule_key, v_action.source_type, v_action.source_id, v_action.at);
    else
      perform private.void_xp(p_user_id, v_action.source_id, v_action.at);
    end if;
  end loop;

  perform pg_catalog.set_config('app.xp_rebuild', 'off', true);
  select ul.total_xp into v_total from public.user_levels ul where ul.user_id = p_user_id;
  return coalesce(v_total, 0);
end;
$$;

-- ---------------------------------------------------------------------------
-- RLS e grants: o cliente só lê; nenhuma escrita (ADR-028).
-- ---------------------------------------------------------------------------

alter table public.xp_rules enable row level security;
alter table public.levels enable row level security;
alter table public.xp_events enable row level security;
alter table public.user_levels enable row level security;
alter table public.user_level_ups enable row level security;

revoke all on table public.xp_rules, public.levels, public.xp_events, public.user_levels, public.user_level_ups
  from anon, authenticated;

grant select on table public.xp_rules, public.levels, public.xp_events, public.user_levels, public.user_level_ups
  to authenticated;

create policy xp_rules_select on public.xp_rules for select to authenticated using (true);
create policy levels_select on public.levels for select to authenticated using (true);
create policy xp_events_select_own on public.xp_events
  for select to authenticated using (user_id = (select auth.uid()));
create policy user_levels_select_own on public.user_levels
  for select to authenticated using (user_id = (select auth.uid()));
create policy user_level_ups_select_own on public.user_level_ups
  for select to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- RPCs de leitura (SECURITY INVOKER, sob a RLS do dono)
-- ---------------------------------------------------------------------------

-- Total, nível, limiar do nível atual e do próximo (NULL no último).
create function public.xp_progress()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with me as (
    select coalesce(
      (select ul.total_xp from public.user_levels ul where ul.user_id = (select auth.uid())), 0
    ) as total_xp,
    coalesce(
      (select ul.level from public.user_levels ul where ul.user_id = (select auth.uid())), 1
    ) as level
  )
  select pg_catalog.jsonb_build_object(
    'total_xp', me.total_xp,
    'level', me.level,
    'level_xp', (select l.xp_required from public.levels l where l.level = me.level),
    'next_level_xp', (select l.xp_required from public.levels l where l.level = me.level + 1)
  )
  from me;
$$;

-- Histórico com o motivo legível e o jogo (ou a lista) de cada evento.
create function public.xp_history(p_limit integer default 50, p_before timestamptz default null)
returns table (
  id uuid,
  rule_key text,
  description text,
  kind text,
  amount integer,
  source_type text,
  source_id uuid,
  user_game_id uuid,
  label text,
  created_at timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $$
  select e.id, e.rule_key, r.description,
         case when e.voids_event_id is null then 'GRANT' when e.amount < 0 then 'COMPENSATION' else 'RESTORATION' end,
         e.amount, e.source_type, e.source_id, src.user_game_id,
         coalesce(g.title, src.label), e.created_at
  from public.xp_events e
  join public.xp_rules r on r.rule_key = e.rule_key
  left join lateral (
    select case e.source_type
      when 'user_game' then e.source_id
      when 'session' then (select s.user_game_id from public.game_sessions s where s.id = e.source_id)
      when 'completion' then (select c.user_game_id from public.game_completions c where c.id = e.source_id)
      when 'moment' then (select m.user_game_id from public.game_moments m where m.id = e.source_id)
      when 'capture' then (select x.user_game_id from public.captures x where x.id = e.source_id)
    end as user_game_id,
    case when e.source_type = 'collection'
      then (select l.name from public.collections l where l.id = e.source_id)
    end as label
  ) src on true
  left join public.user_games ug on ug.id = src.user_game_id
  left join public.games g on g.id = ug.game_id
  where e.user_id = (select auth.uid())
    and (p_before is null or e.created_at < p_before)
  order by e.created_at desc, e.server_seq desc
  limit least(greatest(coalesce(p_limit, 50), 1), 200);
$$;

-- ---------------------------------------------------------------------------
-- LGPD
-- ---------------------------------------------------------------------------

insert into private.personal_data_registry (table_name, owner_column, in_export, deletion) values
  ('xp_events', 'user_id', true, 'CASCADE de profiles (eventos [E]); o expurgo da lixeira não mexe no ledger'),
  ('user_levels', 'user_id', true, 'CASCADE de profiles (cache reconstruível)'),
  ('user_level_ups', 'user_id', true, 'CASCADE de profiles e do evento (eventos [E])');

-- ---------------------------------------------------------------------------
-- Grants de funções
-- ---------------------------------------------------------------------------

revoke execute on all functions in schema private from public;

grant execute on function private.rebuild_xp(uuid) to service_role;

revoke all on function public.xp_progress(), public.xp_history(integer, timestamptz) from public, anon;
grant execute on function public.xp_progress(), public.xp_history(integer, timestamptz) to authenticated;

-- ---------------------------------------------------------------------------
-- Histórico existente: uma vez, para todos (ADR-050 §6).
-- ---------------------------------------------------------------------------

select private.rebuild_xp(p.id) from public.profiles p;
