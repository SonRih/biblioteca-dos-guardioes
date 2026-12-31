-- ADR-123 — Mascotes que crescem. Cada mascote tem o próprio nível, de 1 a 30, feito do XP que a pessoa ganhou enquanto ele estava
-- com ela. O nível abre a coleira, a sela (com a montaria) e a armadura.
--
-- - pet_periods [E]: de quando a quando cada mascote esteve com a pessoa. Escrito pelo servidor quando ela troca o personagem.
-- - user_pets [D]: XP e nível de cada um, refeitos do ledger de XP e dos períodos.

alter table public.rewards drop constraint rewards_rarity;
alter table public.rewards add constraint rewards_rarity check (
  rarity in ('UNCOMMON', 'RARE', 'EPIC', 'LEGENDARY', 'UNIQUE', 'SPECIAL')
);

create table public.pet_periods (
  id uuid primary key default private.uuid_generate_v7(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  reward_id uuid not null references public.rewards (id) on delete restrict,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  constraint pet_periods_id_v7 check (private.uuid_is_v7(id)),
  constraint pet_periods_order check (ended_at is null or ended_at >= started_at)
);
comment on table public.pet_periods is
  '[E] De quando a quando cada mascote esteve com a pessoa (ADR-123). Um aberto por vez; quem escreve é set_character.';
create unique index pet_periods_open_unique on public.pet_periods (user_id) where ended_at is null;
create index pet_periods_user_started_idx on public.pet_periods (user_id, started_at);
create index pet_periods_reward_id_idx on public.pet_periods (reward_id);

create table public.user_pets (
  user_id uuid not null references public.profiles (id) on delete cascade,
  reward_id uuid not null references public.rewards (id) on delete restrict,
  xp integer not null default 0,
  level smallint not null default 1,
  updated_at timestamptz not null default now(),
  primary key (user_id, reward_id),
  constraint user_pets_xp check (xp >= 0),
  constraint user_pets_level check (level between 1 and 30)
);
comment on table public.user_pets is
  '[D] XP e nível de cada mascote (ADR-123): soma dos eventos de XP dos períodos em que ele esteve com a pessoa.';
create index user_pets_reward_id_idx on public.user_pets (reward_id);

alter table public.pet_periods enable row level security;
alter table public.user_pets enable row level security;
revoke all on table public.pet_periods, public.user_pets from anon, authenticated;
grant select on table public.pet_periods, public.user_pets to authenticated;
grant select, insert, update, delete on table public.pet_periods, public.user_pets to service_role;
create policy pet_periods_select_own on public.pet_periods
  for select to authenticated using (user_id = (select auth.uid()));
create policy user_pets_select_own on public.user_pets
  for select to authenticated using (user_id = (select auth.uid()));

insert into private.personal_data_registry (table_name, owner_column, in_export, deletion) values
  ('pet_periods', 'user_id', true, 'CASCADE de profiles (eventos [E])'),
  ('user_pets', 'user_id', true, 'CASCADE de profiles (cache reconstruível)');

-- ---------------------------------------------------------------------------
-- Nível
-- ---------------------------------------------------------------------------

-- Quanto mais raro, mais demora: o nível 30 pede de 1.798 (incomum) a 4.495 de XP (lendário).
create function private.pet_pace(p_rarity text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case p_rarity when 'UNCOMMON' then 2 when 'EPIC' then 4 when 'LEGENDARY' then 5 when 'UNIQUE' then 4 else 3 end;
$$;

-- A mesma curva do nível da pessoa, noutra medida: chegar ao nível N pede ritmo × (N² − 1).
create function private.pet_level(p_xp integer, p_pace integer)
returns integer
language sql
immutable
set search_path = ''
as $$
  select least(greatest(floor(sqrt(p_xp::numeric / p_pace + 1))::integer, 1), 30);
$$;

create function private.pet_level_of(p_user_id uuid, p_pet text)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select u.level from public.user_pets u join public.rewards r on r.id = u.reward_id
    where u.user_id = p_user_id and r.type = 'CHARACTER_PET' and r.asset_ref = 'mascote-' || p_pet
  ), 1);
$$;

-- Refaz o XP de cada mascote a partir dos fatos. Crédito, compensação e volta de um mesmo fato se somam: vale o que sobrou, no
-- momento em que ele aconteceu.
create function private.refresh_pets(p_user_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  with facts as (
    select sum(e.amount)::integer as amount, min(e.created_at) as at
    from public.xp_events e
    where e.user_id = p_user_id
    group by e.rule_key, e.source_id
  ),
  gained as (
    select p.reward_id, coalesce(sum(f.amount), 0)::integer as xp
    from public.pet_periods p
    left join facts f on f.at >= p.started_at and (p.ended_at is null or f.at < p.ended_at)
    where p.user_id = p_user_id
    group by p.reward_id
  )
  insert into public.user_pets as u (user_id, reward_id, xp, level)
  select p_user_id, g.reward_id, g.xp, private.pet_level(g.xp, private.pet_pace(r.rarity))
  from gained g join public.rewards r on r.id = g.reward_id
  on conflict (user_id, reward_id) do update
    set xp = excluded.xp, level = excluded.level, updated_at = now()
    where u.xp <> excluded.xp
      -- O laboratório escolhe o nível na mão: a conta de testes não volta atrás.
      and (excluded.xp > u.xp or not exists (
        select 1 from public.user_roles l where l.user_id = p_user_id and l.role = 'TESTER'
      ));
$$;

create function private.tg_xp_feeds_pets()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
begin
  -- Refazendo o ledger inteiro, a conta é feita uma vez só, no fim.
  if coalesce(pg_catalog.current_setting('app.xp_rebuild', true), 'off') = 'on' then
    return null;
  end if;
  for v_user_id in
    select distinct n.user_id from new_rows n
    where exists (select 1 from public.pet_periods p where p.user_id = n.user_id)
  loop
    perform private.refresh_pets(v_user_id);
  end loop;
  return null;
end;
$$;
create trigger xp_events_feed_pets after insert on public.xp_events
  referencing new table as new_rows for each statement execute function private.tg_xp_feeds_pets();

-- A aparência guardada leva o nível do mascote: é ele que diz o tamanho do bicho em todas as telas.
create function private.tg_pet_level_on_looks()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pet text := (select substr(r.asset_ref, 9) from public.rewards r where r.id = new.reward_id);
  v_level jsonb := jsonb_build_object('petLevel', new.level);
begin
  update public.user_settings s set character_look = s.character_look || v_level
  where s.user_id = new.user_id and s.character_look ->> 'pet' = v_pet and not s.character_look @> v_level;
  update public.companions c set character_look = c.character_look || v_level
  where c.user_id = new.user_id and c.character_look ->> 'pet' = v_pet and not c.character_look @> v_level;
  return null;
end;
$$;
create trigger user_pets_level_on_looks after insert or update of level on public.user_pets
  for each row execute function private.tg_pet_level_on_looks();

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
  -- Os mascotes crescem com o mesmo ledger (ADR-123).
  perform private.refresh_pets(p_user_id);
  select ul.total_xp into v_total from public.user_levels ul where ul.user_id = p_user_id;
  return coalesce(v_total, 0);
end;
$$;

-- ---------------------------------------------------------------------------
-- Aparência: traje, montaria e o nível que o servidor escreve
-- ---------------------------------------------------------------------------

create or replace function private.character_look_ok(p_look jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_look is null or (
    jsonb_typeof(p_look) = 'object'
    and octet_length(p_look::text) <= 4000
    and not exists (
      select 1 from jsonb_each(p_look) as e(key, value)
      where not case
        when e.key in (
          'skin', 'eyeColor', 'markColor', 'hairColor', 'beardColor',
          -- Uma cor por parte e a cor única do mascote: visuais guardados antes.
          'petColor', 'outfitColor', 'hatColor', 'glassesColor', 'maskColor', 'earColor', 'neckColor', 'wristColor',
          'backColor', 'leftColor', 'rightColor', 'cape'
        )
          then e.value = 'null'::jsonb or (jsonb_typeof(e.value) = 'string' and e.value #>> '{}' ~ '^#[0-9a-f]{6}$')
        when e.key in (
          'eyes', 'brows', 'mouth', 'mark', 'hair', 'beard', 'outfit', 'legs', 'feet', 'gloves', 'hat', 'glasses',
          'mask', 'ear', 'neck', 'wrist', 'back', 'left', 'right', 'pet', 'aura', 'face', 'stage', 'stand'
        )
          then e.value = 'null'::jsonb or (jsonb_typeof(e.value) = 'string' and e.value #>> '{}' ~ '^[a-z]{2,20}$')
        when e.key = 'body' then e.value in ('"m"'::jsonb, '"f"'::jsonb)
        -- O que o mascote veste, se a pessoa vai montada nele e o nível dele, que o servidor escreve por cima.
        when e.key = 'gear' then e.value in ('null'::jsonb, '"coleira"'::jsonb, '"sela"'::jsonb, '"armadura"'::jsonb)
        when e.key = 'ride' then jsonb_typeof(e.value) = 'boolean'
        when e.key = 'petLevel' then jsonb_typeof(e.value) = 'number' and e.value #>> '{}' ~ '^([1-9]|[12][0-9]|30)$'
        -- A parte vestida e a zona dela: {"roupa.a": "#1f3b5c"}.
        when e.key = 'paints' then
          jsonb_typeof(e.value) = 'object'
          and (select count(*) from jsonb_object_keys(e.value)) <= 80
          and not exists (
            select 1 from jsonb_each(case when jsonb_typeof(e.value) = 'object' then e.value else '{}'::jsonb end) as c(key, value)
            where c.key !~ '^[a-z]{2,10}[.][a-z]$'
              or jsonb_typeof(c.value) <> 'string'
              or c.value #>> '{}' !~ '^#[0-9a-f]{6}$'
          )
        else false
      end
    )
  );
$$;

create or replace function private.look_allowed(p_user_id uuid, p_look jsonb)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not exists (
    select 1 from public.rewards r
    where r.type in ('CHARACTER_SKIN', 'CHARACTER_AURA', 'CHARACTER_PET')
      and (
        r.asset_ref in (
          'skin-' || (p_look ->> 'outfit'), 'skin-' || (p_look ->> 'legs'), 'skin-' || (p_look ->> 'feet'),
          'skin-' || (p_look ->> 'gloves'), 'skin-' || (p_look ->> 'hat'), 'aura-' || (p_look ->> 'aura'),
          'mascote-' || (p_look ->> 'pet')
        )
        -- Nas mãos, "cristal" e "lanterna" são itens livres com nome de skin, e a abóbora é da skin da lanterna.
        or r.asset_ref in (
          select 'skin-' || case h.item when 'abobora' then 'lanterna' else h.item end
          from (values (p_look ->> 'left'), (p_look ->> 'right')) as h(item)
          where h.item not in ('cristal', 'lanterna')
        )
        -- O pedestal pede a coleção inteira.
        or r.collection = (
          select s.collection from public.rewards s
          where s.type = 'CHARACTER_SKIN' and s.asset_ref = 'skin-' || (p_look ->> 'stand')
        )
      )
      and not exists (
        select 1 from public.user_rewards ur where ur.user_id = p_user_id and ur.reward_id = r.id
      )
  )
  -- O estágio só importa com a lendária vestida.
  and not exists (
    select 1 from public.rewards r
    join public.user_rewards ur on ur.reward_id = r.id and ur.user_id = p_user_id
    where r.collection is not null and r.quest_from is not null
      and p_look ->> 'stage' is not null
      and r.asset_ref = 'skin-' || (p_look ->> 'outfit')
      and private.finished_since(p_user_id, ur.unlocked_at) < case p_look ->> 'stage' when 'dois' then 3 else 8 end
  )
  -- Cada traje do mascote e a montaria pedem um nível dele.
  and greatest(
    case p_look ->> 'gear' when 'coleira' then 10 when 'sela' then 20 when 'armadura' then 30 else 1 end,
    case when p_look ->> 'ride' = 'true' then 20 else 1 end
  ) <= private.pet_level_of(p_user_id, p_look ->> 'pet');
$$;

-- O nível que vale é o do servidor; sem mascote, não há traje nem montaria.
create function private.stamp_pet(p_user_id uuid, p_look jsonb)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p_look ->> 'pet' is null then p_look - 'petLevel' - 'gear' - 'ride'
    else p_look || jsonb_build_object('petLevel', private.pet_level_of(p_user_id, p_look ->> 'pet'))
  end;
$$;

-- Fecha o período do mascote que saiu e abre o do que chegou.
create function private.walk_pet(p_user_id uuid, p_pet text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reward uuid := (
    select r.id from public.rewards r where r.type = 'CHARACTER_PET' and r.asset_ref = 'mascote-' || p_pet
  );
begin
  update public.pet_periods set ended_at = now()
  where user_id = p_user_id and ended_at is null and reward_id is distinct from v_reward;
  if v_reward is not null then
    insert into public.pet_periods (user_id, reward_id) values (p_user_id, v_reward)
    on conflict (user_id) where ended_at is null do nothing;
  end if;
end;
$$;

create or replace function public.set_character(p_companion_id uuid default null, p_look jsonb default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
begin
  if not private.character_look_ok(p_look) then
    raise exception 'personagem inválido' using errcode = '22023';
  end if;
  if not private.look_allowed(v_uid, p_look) then
    raise exception 'esta skin ainda não foi conquistada' using errcode = '42501';
  end if;
  if p_companion_id is null then
    update public.user_settings set character_look = private.stamp_pet(v_uid, p_look) where user_id = v_uid;
  else
    update public.companions set character_look = private.stamp_pet(v_uid, p_look)
    where id = p_companion_id and user_id = v_uid and deleted_at is null;
  end if;
  if not found then
    raise exception 'personagem não encontrado' using errcode = 'P0002';
  end if;
  -- Só o mascote da própria pessoa ganha experiência.
  if p_companion_id is null then
    perform private.walk_pet(v_uid, p_look ->> 'pet');
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Guarda-roupa: o nível de cada mascote, e quanto falta
-- ---------------------------------------------------------------------------

create or replace function private.wardrobe_at(p_user_id uuid, p_today date)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'level', coalesce((select l.level from public.user_levels l where l.user_id = p_user_id), 1),
    'skins', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'key', r.key, 'name', r.name, 'asset_ref', r.asset_ref,
        'unlock_level', r.unlock_level, 'rarity', r.rarity, 'legendary', r.quest_from is not null,
        'event_series', r.event_series, 'unique', r.event_edition is not null,
        'unlocked_at', ur.unlocked_at, 'collection', r.collection,
        -- Jogos zerados depois de ganhar a lendária: abrem os estágios dela.
        'finished', case when r.collection is not null and r.quest_from is not null and ur.id is not null
          then private.finished_since(p_user_id, ur.unlocked_at) end,
        -- Ganha: as missões que a deram, como ficaram no resgate. Por ganhar: o progresso de agora.
        'quests', case when ur.id is not null then coalesce(ur.evidence -> 'quests', '[]'::jsonb)
          when r.by_quests then private.reward_quests(p_user_id, r, p_today) else '[]'::jsonb end,
        'requires', r.requires_reward_id
      ) order by r.sort_order)
      from public.rewards r
      left join public.user_rewards ur on ur.reward_id = r.id and ur.user_id = p_user_id
      where r.type = 'CHARACTER_SKIN'
        -- Presente fechado não conta o que tem dentro; evento só aparece quando é anunciado.
        and (r.event_series is null or ur.id is not null or exists (
          select 1 from public.events e
          where e.key = r.event_edition and e.kind = 'QUESTS' and e.ends_on >= p_today
            and e.starts_on <= p_today + private.event_notice()
        ))
    ), '[]'::jsonb),
    -- Efeitos, decorações e lembranças que a pessoa já tem.
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'type', r.type, 'name', r.name, 'asset_ref', r.asset_ref,
        'unique', r.event_edition is not null, 'unlocked_at', ur.unlocked_at,
        'evidence', ur.evidence
      ) order by ur.unlocked_at desc, r.sort_order)
      from public.user_rewards ur join public.rewards r on r.id = ur.reward_id
      where ur.user_id = p_user_id and r.type in ('CHARACTER_AURA', 'ROOM_DECOR', 'KEEPSAKE')
        and not r.by_quests
    ), '[]'::jsonb),
    -- Mascotes e efeitos de missão: os que a pessoa tem e os que faltam, com o caminho de cada um.
    'pieces', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'type', r.type, 'name', r.name, 'asset_ref', r.asset_ref, 'rarity', r.rarity,
        'unlocked_at', ur.unlocked_at,
        'quests', case when ur.id is null
          then private.reward_quests(p_user_id, r, p_today) else coalesce(ur.evidence -> 'quests', '[]'::jsonb) end,
        -- O nível do mascote e o XP que o abriu e que abre o próximo.
        'growth', case when r.type = 'CHARACTER_PET' then jsonb_build_object(
          'level', coalesce(up.level, 1), 'xp', coalesce(up.xp, 0),
          'from', private.pet_pace(r.rarity) * (coalesce(up.level, 1) ^ 2 - 1)::integer,
          'to', case when coalesce(up.level, 1) < 30
            then private.pet_pace(r.rarity) * ((coalesce(up.level, 1) + 1) ^ 2 - 1)::integer end
        ) end
      ) order by r.sort_order)
      from public.rewards r
      left join public.user_rewards ur on ur.reward_id = r.id and ur.user_id = p_user_id
      left join public.user_pets up on up.reward_id = r.id and up.user_id = p_user_id
      where r.type in ('CHARACTER_PET', 'CHARACTER_AURA') and r.by_quests
    ), '[]'::jsonb),
    -- O gênero do último jogo zerado dá a cor da nuvem do Feiticeiro das Tempestades.
    'last_genre', private.last_genre(p_user_id),
    'decor', (
      select r.asset_ref from public.user_settings s join public.rewards r on r.id = s.room_decor_reward_id
      where s.user_id = p_user_id
    ),
    -- Missões: o que está aberto e o que começa em até uma semana. Presente: só quando chega.
    'events', coalesce((
      select jsonb_agg(private.event_state(p_user_id, e, p_today) order by e.starts_on, e.key)
      from public.events e
      where e.ends_on >= p_today and e.starts_on <= p_today + case e.kind when 'GIFT' then 0 else private.event_notice() end
        and exists (select 1 from private.event_prizes(e))
    ), '[]'::jsonb),
    -- Para quem ainda está com a versão anterior do app aberta, que mostra um evento só.
    'event', (
      select private.event_state(p_user_id, e, p_today)
      from public.events e
      where e.kind = 'QUESTS' and e.ends_on >= p_today and e.starts_on <= p_today + private.event_notice()
        and exists (select 1 from private.event_prizes(e))
      order by e.starts_on limit 1
    )
  );
$$;

-- Laboratório: todos os mascotes da conta de testes no nível pedido.
create function public.lab_set_pet_level(p_level integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_tester();
begin
  if p_level is null or p_level not between 1 and 30 then
    raise exception 'nível inválido' using errcode = '22023';
  end if;
  insert into public.user_pets (user_id, reward_id, xp, level)
  select v_uid, r.id, private.pet_pace(r.rarity) * (p_level * p_level - 1), p_level
  from public.rewards r where r.type = 'CHARACTER_PET'
  on conflict (user_id, reward_id) do update set xp = excluded.xp, level = excluded.level, updated_at = now();
end;
$$;

-- As funções internas só rodam dentro das outras.
revoke all on function
  private.pet_pace(text), private.pet_level(integer, integer), private.pet_level_of(uuid, text), private.refresh_pets(uuid),
  private.stamp_pet(uuid, jsonb), private.walk_pet(uuid, text), private.tg_xp_feeds_pets(), private.tg_pet_level_on_looks()
from public;
grant execute on function private.refresh_pets(uuid) to service_role;
revoke all on function public.lab_set_pet_level(integer) from public, anon;
grant execute on function public.lab_set_pet_level(integer) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Os mascotes
-- ---------------------------------------------------------------------------

update public.rewards r set name = p.name, rarity = p.rarity, sort_order = p.ord
from (values
  ('PET_GATO', 'Gato Pirata', 'UNCOMMON', 550),
  ('PET_LOBO', 'Lobo das Nuvens', 'UNCOMMON', 551),
  ('PET_CORUJA', 'Coruja Mecânica', 'RARE', 553),
  ('PET_ROBO', 'Robô Flutuante', 'RARE', 554),
  ('PET_MORCEGO', 'Morcego do Crepúsculo', 'RARE', 555),
  ('PET_CARANGUEJO', 'Caranguejo-lanterna', 'RARE', 556),
  ('PET_RAPOSA', 'Raposa de Brasa', 'RARE', 557),
  ('PET_FENIX', 'Fênix', 'EPIC', 560),
  ('PET_CORVO', 'Corvo do Eclipse', 'EPIC', 561),
  ('PET_DRAGAO', 'Dragão Esmeralda', 'LEGENDARY', 569)
) as p (key, name, rarity, ord)
where r.key = p.key;

insert into public.rewards (key, type, name, asset_ref, by_quests, rarity, sort_order) values
  ('PET_COELHO', 'CHARACTER_PET', 'Coelho da Neve', 'mascote-coelho', true, 'UNCOMMON', 552),
  ('PET_CAPIVARA', 'CHARACTER_PET', 'Capivara da Tangerina', 'mascote-capivara', true, 'RARE', 558),
  ('PET_JABUTI', 'CHARACTER_PET', 'Jabuti do Jardim', 'mascote-jabuti', true, 'RARE', 559),
  ('PET_RAPTOR', 'CHARACTER_PET', 'Raptor Emplumado', 'mascote-raptor', true, 'EPIC', 562),
  ('PET_SABRE', 'CHARACTER_PET', 'Dente-de-sabre', 'mascote-sabre', true, 'EPIC', 563),
  ('PET_PANTERA', 'CHARACTER_PET', 'Pantera das Runas', 'mascote-pantera', true, 'EPIC', 564),
  ('PET_URSO', 'CHARACTER_PET', 'Urso do Gelo', 'mascote-urso', true, 'EPIC', 565),
  ('PET_ONCA', 'CHARACTER_PET', 'Onça-pintada', 'mascote-onca', true, 'LEGENDARY', 566),
  ('PET_CERVO', 'CHARACTER_PET', 'Cervo da Aurora', 'mascote-cervo', true, 'LEGENDARY', 567),
  ('PET_MAMUTE', 'CHARACTER_PET', 'Mamute Ancião', 'mascote-mamute', true, 'LEGENDARY', 568),
  ('PET_PEGASO', 'CHARACTER_PET', 'Cavalo Alado', 'mascote-pegaso', true, 'LEGENDARY', 570),
  ('PET_CARAMELO', 'CHARACTER_PET', 'Vira-lata Caramelo', 'mascote-caramelo', true, 'SPECIAL', 549);

insert into public.quests (key, reward_id, metric, genres, target, sort_order)
select q.key, r.id, q.metric, q.genres, q.target, q.ord
from (values
  ('CARAMELO_1', 'PET_CARAMELO', 'GAMES', null::text[], 1, 1),
  ('COELHO_1', 'PET_COELHO', 'MEMORIES', null, 15, 1),
  ('CAPIVARA_1', 'PET_CAPIVARA', 'GAMES', array['indie'], 8, 1),
  ('JABUTI_1', 'PET_JABUTI', 'HOURS', null, 50, 1),
  ('RAPTOR_1', 'PET_RAPTOR', 'GAMES', array['shooter'], 10, 1),
  ('SABRE_1', 'PET_SABRE', 'DECADES', null, 4, 1),
  ('PANTERA_1', 'PET_PANTERA', 'HIGH_RATED', null, 8, 1),
  ('URSO_1', 'PET_URSO', 'SESSIONS', null, 60, 1),
  ('ONCA_1', 'PET_ONCA', 'GAMES', array['adventure'], 25, 1),
  ('ONCA_2', 'PET_ONCA', 'COOP_GAMES', null, 5, 2),
  ('CERVO_1', 'PET_CERVO', 'GENRES', null, 10, 1),
  ('CERVO_2', 'PET_CERVO', 'HIGH_RATED', null, 10, 2),
  ('MAMUTE_1', 'PET_MAMUTE', 'DECADES', null, 5, 1),
  ('MAMUTE_2', 'PET_MAMUTE', 'GAMES', null, 60, 2),
  ('PEGASO_1', 'PET_PEGASO', 'GAMES', null, 80, 1),
  ('PEGASO_2', 'PET_PEGASO', 'REPLAYS', null, 5, 2)
) as q (key, reward, metric, genres, target, ord)
join public.rewards r on r.key = q.reward;
update public.quests set target = 20 where key = 'DRAGAO_RPG';

-- Quem já tem um mascote ao lado começa a criá-lo agora, do nível 1.
insert into public.pet_periods (user_id, reward_id)
select s.user_id, r.id
from public.user_settings s
join public.rewards r on r.type = 'CHARACTER_PET' and r.asset_ref = 'mascote-' || (s.character_look ->> 'pet');
