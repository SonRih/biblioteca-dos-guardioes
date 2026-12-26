-- Fase 15.5 (ADR-096): Criador de Guardiões.
--
-- - A aparência passa a ter olhos, sobrancelhas, boca, marcas, acessórios, costas e mãos. O formato
--   antigo (`face`, `cape`) continua aceito: o app converte na leitura.
-- - `character_versions`: até oito visuais salvos do próprio personagem. Só o dono lê e só as RPCs escrevem.
-- - `rewards.rarity`: selo das skins conquistadas. Peça livre não tem recompensa nem selo.

create or replace function private.character_look_ok(p_look jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_look is null or (
    jsonb_typeof(p_look) = 'object'
    and octet_length(p_look::text) <= 1500
    and not exists (
      select 1 from jsonb_each(p_look) as e(key, value)
      where not case
        when e.key in (
          'skin', 'eyeColor', 'markColor', 'hairColor', 'outfitColor', 'hatColor', 'glassesColor',
          'maskColor', 'earColor', 'neckColor', 'wristColor', 'backColor', 'leftColor', 'rightColor', 'cape'
        )
          then e.value = 'null'::jsonb or (jsonb_typeof(e.value) = 'string' and e.value #>> '{}' ~ '^#[0-9a-f]{6}$')
        when e.key in (
          'eyes', 'brows', 'mouth', 'mark', 'hair', 'beard', 'outfit', 'hat', 'glasses', 'mask', 'ear',
          'neck', 'wrist', 'back', 'left', 'right', 'aura', 'face'
        )
          then e.value = 'null'::jsonb or (jsonb_typeof(e.value) = 'string' and e.value #>> '{}' ~ '^[a-z]{2,20}$')
        else false
      end
    )
  );
$$;

-- ---------------------------------------------------------------------------
-- Meus visuais
-- ---------------------------------------------------------------------------

create table public.character_versions (
  id uuid primary key default private.uuid_generate_v7(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  look jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint character_versions_name check (name = btrim(name) and char_length(name) between 1 and 24),
  constraint character_versions_look check (private.character_look_ok(look))
);
comment on table public.character_versions is
  'Visuais salvos do próprio personagem (ADR-096), até oito. Só o dono lê; escrita só pelas RPCs.';
create index character_versions_user_id_idx on public.character_versions (user_id, created_at);

alter table public.character_versions enable row level security;
revoke all on table public.character_versions from anon, authenticated;
grant select on table public.character_versions to authenticated;
grant select, insert, update, delete on table public.character_versions to service_role;
create policy character_versions_select on public.character_versions
  for select to authenticated using (user_id = (select auth.uid()));

insert into private.personal_data_registry (table_name, owner_column, in_export, deletion) values
  ('character_versions', 'user_id', true, 'CASCADE de profiles');

create function public.save_character_version(p_name text, p_look jsonb, p_id uuid default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_name text := btrim(coalesce(p_name, ''));
  v_id uuid;
begin
  if char_length(v_name) not between 1 and 24 then
    raise exception 'nome inválido' using errcode = '22023';
  end if;
  if p_look is null or not private.character_look_ok(p_look) then
    raise exception 'personagem inválido' using errcode = '22023';
  end if;
  if not private.look_allowed(v_uid, p_look) then
    raise exception 'esta skin ainda não foi conquistada' using errcode = '42501';
  end if;
  if p_id is not null then
    update public.character_versions set name = v_name, look = p_look, updated_at = now()
    where id = p_id and user_id = v_uid returning id into v_id;
    if v_id is null then
      raise exception 'visual não encontrado' using errcode = 'P0002';
    end if;
    return v_id;
  end if;
  -- Um pedido por vez de cada pessoa: dois ao mesmo tempo não passam do limite.
  perform 1 from public.user_settings s where s.user_id = v_uid for update;
  if (select count(*) from public.character_versions c where c.user_id = v_uid) >= 8 then
    raise exception 'limite de oito visuais' using errcode = '23514';
  end if;
  insert into public.character_versions (user_id, name, look) values (v_uid, v_name, p_look)
  returning id into v_id;
  return v_id;
end;
$$;

create function public.delete_character_version(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
begin
  delete from public.character_versions where id = p_id and user_id = v_uid;
  if not found then
    raise exception 'visual não encontrado' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.save_character_version(text, jsonb, uuid), public.delete_character_version(uuid)
  from public, anon;
grant execute on function public.save_character_version(text, jsonb, uuid), public.delete_character_version(uuid)
  to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Raridade das skins
-- ---------------------------------------------------------------------------

alter table public.rewards add column rarity text;
alter table public.rewards add constraint rewards_rarity check (
  rarity in ('UNCOMMON', 'RARE', 'EPIC', 'LEGENDARY', 'UNIQUE')
);
comment on column public.rewards.rarity is
  'Selo da recompensa (ADR-096); nulo = sem selo. UNIQUE: edição única, a festa não se repete.';
update public.rewards set rarity = case
  when event_series is not null then 'UNIQUE'
  when quest_from is not null or unlock_level >= 50 then 'LEGENDARY'
  when unlock_level >= 30 then 'EPIC'
  when unlock_level >= 20 or by_quests then 'RARE'
  else 'UNCOMMON'
end where type = 'CHARACTER_SKIN';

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
        'event_series', r.event_series, 'unique', private.unique_edition(r.event_series),
        'unlocked_at', ur.unlocked_at,
        'quests', case when r.by_quests and ur.id is null
          then private.reward_quests(p_user_id, r, p_today) else '[]'::jsonb end
      ) order by r.sort_order)
      from public.rewards r
      left join public.user_rewards ur on ur.reward_id = r.id and ur.user_id = p_user_id
      where r.type = 'CHARACTER_SKIN'
        -- Presente fechado não conta o que tem dentro; evento que não volta não fica à vista.
        and (r.event_series is null or ur.id is not null or exists (
          select 1 from public.events e
          where e.series = r.event_series and e.kind = 'QUESTS' and e.ends_on >= p_today
        ))
    ), '[]'::jsonb),
    -- Efeitos, decorações e lembranças que a pessoa já tem.
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'type', r.type, 'name', r.name, 'asset_ref', r.asset_ref,
        'unique', private.unique_edition(r.event_series), 'unlocked_at', ur.unlocked_at,
        'evidence', ur.evidence
      ) order by ur.unlocked_at desc, r.sort_order)
      from public.user_rewards ur join public.rewards r on r.id = ur.reward_id
      where ur.user_id = p_user_id and r.type in ('CHARACTER_AURA', 'ROOM_DECOR', 'KEEPSAKE')
    ), '[]'::jsonb),
    'decor', (
      select r.asset_ref from public.user_settings s join public.rewards r on r.id = s.room_decor_reward_id
      where s.user_id = p_user_id
    ),
    -- Missões: o que está aberto e o que começa nos próximos três meses. Presente: só quando chega.
    'events', coalesce((
      select jsonb_agg(private.event_state(p_user_id, e, p_today) order by e.starts_on, e.key)
      from public.events e
      where e.ends_on >= p_today and e.starts_on <= p_today + case e.kind when 'GIFT' then 0 else 90 end
    ), '[]'::jsonb),
    -- Para quem ainda está com a versão anterior do app aberta, que mostra um evento só.
    'event', (
      select private.event_state(p_user_id, e, p_today)
      from public.events e
      where e.kind = 'QUESTS' and e.ends_on >= p_today and e.starts_on <= p_today + 90
      order by e.starts_on limit 1
    )
  );
$$;
