-- ADR-101: a festa é anunciada uma semana antes; Páscoa e Festa Junina ganham prêmios; e o ano da
-- Retrospectiva passa a contar o tempo até zerar, não só as sessões.

-- Quantos dias antes do começo uma festa de missões aparece.
create function private.event_notice()
returns integer
language sql
immutable
set search_path = ''
as $$ select 7 $$;

insert into public.rewards (key, type, name, asset_ref, event_series, sort_order) values
  ('SKIN_TOCA', 'CHARACTER_SKIN', 'Guardião da Toca', 'skin-toca', 'PASCOA', 560),
  ('BANNER_PASCOA', 'PROFILE_BANNER', 'Banner Jardim dos Ovos', 'banner-pascoa', 'PASCOA', 561),
  ('DECOR_PASCOA', 'ROOM_DECOR', 'Salão da Páscoa', 'sala-pascoa', 'PASCOA', 562),
  ('SKIN_ARRAIAL', 'CHARACTER_SKIN', 'Festeiro do Arraial', 'skin-arraial', 'FESTA_JUNINA', 570),
  ('BANNER_ARRAIAL', 'PROFILE_BANNER', 'Banner Noite de São João', 'banner-arraial', 'FESTA_JUNINA', 571),
  ('DECOR_ARRAIAL', 'ROOM_DECOR', 'Salão do Arraial', 'sala-arraial', 'FESTA_JUNINA', 572);
insert into public.quests (key, event_series, metric, target, sort_order) values
  ('PASCOA_CACA', 'PASCOA', 'SESSIONS', 3, 1),
  ('PASCOA_CESTA', 'PASCOA', 'MEMORIES', 1, 2),
  ('PASCOA_OVO', 'PASCOA', 'GAMES', 1, 3),
  ('ARRAIAL_QUADRILHA', 'FESTA_JUNINA', 'SESSIONS', 3, 1),
  ('ARRAIAL_RETRATO', 'FESTA_JUNINA', 'MEMORIES', 1, 2),
  ('ARRAIAL_FOGUEIRA', 'FESTA_JUNINA', 'GAMES', 1, 3);

-- A mesma função da ADR-100, com o anúncio de uma semana no lugar dos três meses.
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
        -- Presente fechado não conta o que tem dentro; evento só aparece quando é anunciado.
        and (r.event_series is null or ur.id is not null or exists (
          select 1 from public.events e
          where e.series = r.event_series and e.kind = 'QUESTS' and e.ends_on >= p_today
            and e.starts_on <= p_today + private.event_notice()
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
        and not r.by_quests
    ), '[]'::jsonb),
    -- Mascotes e efeitos de missão: os que a pessoa tem e os que faltam, com o caminho de cada um.
    'pieces', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'type', r.type, 'name', r.name, 'asset_ref', r.asset_ref, 'rarity', r.rarity,
        'unlocked_at', ur.unlocked_at,
        'quests', case when ur.id is null
          then private.reward_quests(p_user_id, r, p_today) else '[]'::jsonb end
      ) order by r.sort_order)
      from public.rewards r
      left join public.user_rewards ur on ur.reward_id = r.id and ur.user_id = p_user_id
      where r.type in ('CHARACTER_PET', 'CHARACTER_AURA') and r.by_quests
    ), '[]'::jsonb),
    'decor', (
      select r.asset_ref from public.user_settings s join public.rewards r on r.id = s.room_decor_reward_id
      where s.user_id = p_user_id
    ),
    -- Missões: o que está aberto e o que começa em até uma semana. Presente: só quando chega.
    'events', coalesce((
      select jsonb_agg(private.event_state(p_user_id, e, p_today) order by e.starts_on, e.key)
      from public.events e
      where e.ends_on >= p_today and e.starts_on <= p_today + case e.kind when 'GIFT' then 0 else private.event_notice() end
        and exists (select 1 from public.rewards r where r.event_series = e.series)
    ), '[]'::jsonb),
    -- Para quem ainda está com a versão anterior do app aberta, que mostra um evento só.
    'event', (
      select private.event_state(p_user_id, e, p_today)
      from public.events e
      where e.kind = 'QUESTS' and e.ends_on >= p_today and e.starts_on <= p_today + private.event_notice()
        and exists (select 1 from public.rewards r where r.event_series = e.series)
      order by e.starts_on limit 1
    )
  );
$$;

-- Tempo de cada jogo no ano: as sessões e integrações datadas, ou o tempo anotado nas conclusões do
-- ano, o maior dos dois. Somar contaria as mesmas horas duas vezes (mesma regra das metas do ano).
create function private.year_played(p_owner uuid, p_from date, p_to date)
returns table (user_game_id uuid, game_id uuid, seconds bigint)
language sql
stable
set search_path = ''
as $$
  with g as (
    select x.id, x.game_id from private.stats_scope(p_owner, null, null, null) x
  ),
  t as (
    select s.user_game_id, s.duration_seconds::bigint as measured, 0::bigint as finished
    from private.stats_sessions(p_owner, null, null, null, null, true) s
    where private.fits_period(s.local_date, 'DAY', p_from, p_to)
    union all
    select d.user_game_id, d.delta_seconds, 0
    from private.stats_snapshot_deltas(array(select g.id from g), true) d
    where private.fits_period(d.as_of_date, 'DAY', p_from, p_to)
    union all
    select c.user_game_id, 0, coalesce(c.duration_seconds, 0)
    from private.stats_completions_base(p_owner, null, null, null, null, true) c
    where private.fits_period(c.completed_on, c.date_precision, p_from, p_to)
  )
  select g.id, g.game_id, greatest(sum(t.measured), sum(t.finished))::bigint
  from t join g on g.id = t.user_game_id
  group by g.id, g.game_id
  having greatest(sum(t.measured), sum(t.finished)) > 0;
$$;

-- `top_games` e `top_genres` continuam só com tempo medido: o estilo do ano é calculado com eles.
create or replace function public.year_recap(p_year integer, p_user_id uuid default null)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_owner uuid := private.stats_owner(p_user_id);
  v_from date;
  v_to date;
begin
  if p_year is null or p_year < 1970 or p_year > extract(year from current_date)::int then
    raise exception 'ano inválido' using errcode = '22023';
  end if;
  v_from := make_date(p_year, 1, 1);
  v_to := make_date(p_year, 12, 31);

  return jsonb_build_object(
    'year', p_year,
    'overview', public.stats_overview(v_owner, v_from, v_to),
    'previous', public.stats_overview(v_owner, make_date(p_year - 1, 1, 1), make_date(p_year - 1, 12, 31)),
    'completions', public.stats_completions('month', v_owner, v_from, v_to),
    'playtime', public.stats_playtime('month', v_owner, v_from, v_to),
    'top_games', public.stats_rankings('top_games_by_time', v_owner, v_from, v_to, p_limit => 5) -> 'items',
    'top_genres', public.stats_rankings('top_genres_by_time', v_owner, v_from, v_to, p_limit => 5) -> 'items',
    'activity', public.activity_heatmap(p_year, v_owner) - 'days'
  ) || (
    with y as (select * from private.year_played(v_owner, v_from, v_to))
    select jsonb_build_object(
      'year_seconds', (select coalesce(sum(y.seconds), 0) from y),
      'year_games', (
        select coalesce(jsonb_agg(jsonb_build_object('user_game_id', x.user_game_id, 'title', x.title,
          'cover_url', x.cover_url, 'value', x.seconds) order by x.seconds desc, x.title), '[]'::jsonb)
        from (select y.user_game_id, gm.title, gm.cover_url, y.seconds
              from y join public.games gm on gm.id = y.game_id
              order by y.seconds desc, gm.title limit 5) x
      ),
      -- Jogo com mais de um gênero conta em cada um, como em Estatísticas.
      'year_genres', (
        select coalesce(jsonb_agg(jsonb_build_object('key', x.key, 'label', x.label, 'value', x.seconds)
          order by x.seconds desc, x.label), '[]'::jsonb)
        from (select ge.id::text as key, ge.name as label, sum(y.seconds)::bigint as seconds
              from y join public.game_genres gg on gg.game_id = y.game_id
              join public.genres ge on ge.id = gg.genre_id
              group by ge.id, ge.name order by 3 desc, 2 limit 5) x
      )
    )
  );
end;
$$;

revoke all on function private.event_notice() from public, anon, authenticated;
revoke all on function private.year_played(uuid, date, date) from public, anon;
grant execute on function private.event_notice() to service_role;
grant execute on function private.year_played(uuid, date, date) to authenticated, service_role;
