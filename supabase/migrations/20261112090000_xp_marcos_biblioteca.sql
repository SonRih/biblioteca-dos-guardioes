-- Fase 13C: XP por marcos de tamanho da biblioteca (ADR-066, emenda das ADR-028 e ADR-050).
--
-- - library_milestones: tabela global (leitura para autenticados) com o limiar e o XP de cada marco.
-- - Regra LIBRARY_MILESTONE em xp_rules (fonte 'library'); o valor do marco vem da tabela, nunca do
--   cliente: grant_xp ganha p_amount, aceito só para essa regra.
-- - Um crédito por marco por usuário (fonte = uuid fixo do limiar). Não é compensado se a biblioteca
--   encolher. Conta jogos de qualquer origem (importação inclusa), mas nenhum XP por item importado.
-- - Retroativo: roda para todos no fim desta migration; rebuild_xp também refaz os marcos.

create table public.library_milestones (
  threshold integer primary key,
  amount integer not null,
  constraint library_milestones_threshold check (threshold >= 1),
  constraint library_milestones_amount check (amount > 0)
);

comment on table public.library_milestones is
  'Marcos de tamanho da biblioteca e o XP de cada um (ADR-066). Global, só leitura para o cliente.';

insert into public.library_milestones (threshold, amount) values
  (10, 10), (25, 20), (50, 30), (100, 50), (200, 75), (350, 100), (500, 125), (750, 150), (1000, 200);

alter table public.library_milestones enable row level security;
revoke all on table public.library_milestones from public, anon, authenticated;
grant select on table public.library_milestones to authenticated;
grant select, insert, update, delete on table public.library_milestones to service_role;
create policy library_milestones_select on public.library_milestones for select to authenticated using (true);

insert into public.xp_rules (rule_key, source_type, amount, daily_cap, uniqueness, description) values
  ('LIBRARY_MILESTONE', 'library', 10, null, 'PER_SOURCE', 'Marco de tamanho da biblioteca');

alter table public.xp_events drop constraint xp_events_source_type;
alter table public.xp_events add constraint xp_events_source_type check (
  source_type in ('user_game', 'session', 'completion', 'moment', 'capture', 'collection', 'library')
);

-- grant_xp: mesma porta única; p_amount só para o marco da biblioteca (o valor sai de library_milestones).
drop function private.grant_xp(uuid, text, text, uuid, timestamptz);

create function private.grant_xp(
  p_user_id uuid,
  p_rule_key text,
  p_source_type text,
  p_source_id uuid,
  p_at timestamptz default pg_catalog.now(),
  p_amount integer default null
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
  v_amount integer;
  v_id uuid;
begin
  select * into v_rule from public.xp_rules r where r.rule_key = p_rule_key;
  if not found or not v_rule.active then
    return null;
  end if;
  if v_rule.source_type <> p_source_type then
    raise exception 'fonte % não vale para a regra %', p_source_type, p_rule_key using errcode = '22023';
  end if;
  if p_amount is not null and p_rule_key <> 'LIBRARY_MILESTONE' then
    raise exception 'valor próprio só vale para a regra LIBRARY_MILESTONE' using errcode = '22023';
  end if;
  v_amount := coalesce(p_amount, v_rule.amount);
  if v_amount <= 0 then
    raise exception 'valor de XP inválido' using errcode = '22023';
  end if;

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
    if v_used + v_amount > v_rule.daily_cap then
      return null;
    end if;
  end if;

  insert into public.xp_events (user_id, rule_key, source_type, source_id, amount, local_date, created_at)
  values (p_user_id, p_rule_key, p_source_type, p_source_id, v_amount, v_local, p_at)
  returning id into v_id;

  perform private.xp_apply(p_user_id, v_amount, v_id, p_at);
  return v_id;
end;
$$;

revoke execute on function private.grant_xp(uuid, text, text, uuid, timestamptz, integer) from public;

-- Credita os marcos já alcançados e ainda sem crédito (uma consulta barata quando não há nada novo).
create function private.xp_library_milestones(p_user_id uuid, p_at timestamptz default pg_catalog.now())
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
  v_milestone record;
  v_granted integer := 0;
begin
  select count(*)::integer into v_count
  from public.user_games ug
  where ug.user_id = p_user_id and ug.deleted_at is null;

  for v_milestone in
    select m.threshold, m.amount
    from public.library_milestones m
    where m.threshold <= v_count
      and not exists (
        select 1 from public.xp_events e
        where e.user_id = p_user_id and e.rule_key = 'LIBRARY_MILESTONE'
          and e.source_id = pg_catalog.md5('library-milestone:' || m.threshold::text)::uuid
          and e.amount > 0 and e.voids_event_id is null
      )
    order by m.threshold
  loop
    if private.grant_xp(
      p_user_id, 'LIBRARY_MILESTONE', 'library',
      pg_catalog.md5('library-milestone:' || v_milestone.threshold::text)::uuid, p_at, v_milestone.amount
    ) is not null then
      v_granted := v_granted + 1;
    end if;
  end loop;
  return v_granted;
end;
$$;

create function private.tg_xp_library_milestones()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or (old.deleted_at is not null and new.deleted_at is null) then
    perform private.xp_library_milestones(new.user_id, pg_catalog.now());
  end if;
  return null;
end;
$$;

create trigger user_games_xp_library after insert on public.user_games
  for each row execute function private.tg_xp_library_milestones();
create trigger user_games_xp_library_restore after update of deleted_at on public.user_games
  for each row execute function private.tg_xp_library_milestones();

-- Reconstrução: refaz também os marcos.
create or replace function private.rebuild_xp(p_user_id uuid)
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

  -- Marcos de tamanho da biblioteca (ADR-066): não dependem de um jogo só, entram depois.
  perform private.xp_library_milestones(p_user_id, pg_catalog.now());

  perform pg_catalog.set_config('app.xp_rebuild', 'off', true);
  select ul.total_xp into v_total from public.user_levels ul where ul.user_id = p_user_id;
  return coalesce(v_total, 0);
end;
$$;

-- Histórico: o marco ganha o texto "Sua biblioteca chegou a N jogos".
create or replace function public.xp_history(p_limit integer default 50, p_before timestamptz default null)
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
    case e.source_type
      when 'collection' then (select l.name from public.collections l where l.id = e.source_id)
      when 'library' then (
        select 'Sua biblioteca chegou a ' || m.threshold::text || ' jogos'
        from public.library_milestones m
        where pg_catalog.md5('library-milestone:' || m.threshold::text)::uuid = e.source_id
      )
    end as label
  ) src on true
  left join public.user_games ug on ug.id = src.user_game_id
  left join public.games g on g.id = ug.game_id
  where e.user_id = (select auth.uid())
    and (p_before is null or e.created_at < p_before)
  order by e.created_at desc, e.server_seq desc
  limit least(greatest(coalesce(p_limit, 50), 1), 200);
$$;

revoke execute on all functions in schema private from public;
grant execute on function private.rebuild_xp(uuid) to service_role;

-- Retroativo: quem já passou de um marco recebe o crédito agora (uma vez por marco).
select private.xp_library_milestones(p.id, pg_catalog.now()) from public.profiles p;
