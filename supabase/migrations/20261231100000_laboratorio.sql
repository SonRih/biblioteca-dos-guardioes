-- Fase 15.7 (ADR-098): laboratório da conta de testes.
--
-- - Só quem tem o papel TESTER usa, e cada função mexe só na própria conta: o papel não lê nem altera
--   dado de mais ninguém e não abre o catálogo.
-- - O papel é dado pelo dono no deploy (`private.set_tester`), nunca pelo app.
-- - Os dados de exemplo passam pelas mesmas RPCs de quem usa o app, com as mesmas regras.

create table public.lab_dates (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  today date not null,
  constraint lab_dates_range check (today between '2026-01-01' and '2040-12-31')
);
comment on table public.lab_dates is
  'Data simulada da conta de testes (ADR-098): vale só para missões, eventos e presentes. Escrita por lab_set_today.';
alter table public.lab_dates enable row level security;
revoke all on table public.lab_dates from anon, authenticated;
grant select on table public.lab_dates to authenticated;
grant select, insert, update, delete on table public.lab_dates to service_role;
create policy lab_dates_select on public.lab_dates for select to authenticated using (user_id = (select auth.uid()));
insert into private.personal_data_registry (table_name, owner_column, in_export, deletion) values
  ('lab_dates', 'user_id', true, 'CASCADE de profiles');

-- Liga ou desliga a conta de testes. Só o dono do banco chama (sem grant para ninguém).
create function private.set_tester(p_username text, p_on boolean default true)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := (select p.id from public.profiles p where p.username = lower(btrim(p_username)));
begin
  if v_id is null then
    raise exception 'não existe conta com esse nome de usuário' using errcode = 'P0002';
  end if;
  if p_on then
    insert into public.user_roles (user_id, role) values (v_id, 'TESTER') on conflict do nothing;
    return 'conta de testes ligada';
  end if;
  delete from public.user_roles r where r.user_id = v_id and r.role = 'TESTER';
  delete from public.lab_dates d where d.user_id = v_id;
  return 'conta de testes desligada';
end;
$$;
revoke all on function private.set_tester(text, boolean) from public;

create function private.require_tester()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.has_role('TESTER') then
    raise exception 'só a conta de testes usa o laboratório' using errcode = '42501';
  end if;
  return private.require_uid();
end;
$$;
revoke all on function private.require_tester() from public;

-- "Hoje" para missões, eventos e presentes: a data simulada da conta de testes ou a data da pessoa.
create function private.event_today(p_user_id uuid)
returns date
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select d.today from public.lab_dates d
      join public.user_roles r on r.user_id = d.user_id and r.role = 'TESTER'
      where d.user_id = p_user_id),
    private.user_local_date(p_user_id, now())
  );
$$;
revoke all on function private.event_today(uuid) from public;

create or replace function public.my_wardrobe()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
begin
  return private.wardrobe_at(v_uid, private.event_today(v_uid));
end;
$$;

create or replace function public.claim_skin(p_reward_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
begin
  perform private.claim_skin_at(v_uid, p_reward_id, private.event_today(v_uid));
end;
$$;

create or replace function public.claim_event_prize(p_event_key text, p_reward_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
begin
  perform private.claim_event_prize_at(v_uid, p_event_key, p_reward_id, private.event_today(v_uid));
end;
$$;

create or replace function public.claim_gift(p_event_key text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
begin
  perform private.claim_gift_at(v_uid, p_event_key, private.event_today(v_uid));
end;
$$;

-- ---------------------------------------------------------------------------
-- O laboratório
-- ---------------------------------------------------------------------------

-- Nulo para quem não é conta de testes: é assim que o app sabe se mostra a área.
create function public.my_lab()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'today', (select d.today from public.lab_dates d where d.user_id = (select auth.uid())),
    'games', (select count(*) from public.user_games g where g.user_id = (select auth.uid()) and g.deleted_at is null),
    'level', coalesce((select l.level from public.user_levels l where l.user_id = (select auth.uid())), 1),
    'rewards', (select count(*) from public.user_rewards r where r.user_id = (select auth.uid()))
  )
  where (select auth.uid()) is not null and private.has_role('TESTER');
$$;

create function public.lab_set_today(p_today date default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_tester();
begin
  if p_today is null then
    delete from public.lab_dates where user_id = v_uid;
  else
    insert into public.lab_dates (user_id, today) values (v_uid, p_today)
    on conflict (user_id) do update set today = excluded.today;
  end if;
end;
$$;

-- Coloca a conta num nível, com os prêmios de nível dele. O próximo XP soma a partir daí.
create function public.lab_set_level(p_level integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_tester();
  v_xp integer := (select l.xp_required from public.levels l where l.level = p_level);
begin
  if v_xp is null then
    raise exception 'nível inválido' using errcode = '22023';
  end if;
  insert into public.user_levels (user_id, total_xp, level) values (v_uid, v_xp, p_level)
  on conflict (user_id) do update set total_xp = excluded.total_xp, level = excluded.level, updated_at = now();
  insert into public.user_rewards (user_id, reward_id)
  select v_uid, r.id from public.rewards r where r.unlock_level <= p_level
  on conflict (user_id, reward_id) do nothing;
end;
$$;

-- Libera tudo o que se veste, equipa ou põe na sala. Lembranças ficam de fora: guardam um retrato do dia.
create function public.lab_unlock_all()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_tester();
  v_count integer;
begin
  insert into public.user_rewards (user_id, reward_id)
  select v_uid, r.id from public.rewards r where r.type <> 'KEEPSAKE'
  on conflict (user_id, reward_id) do nothing;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- Acrescenta jogos de exemplo, até 50 por chamada (o app repete para bibliotecas grandes).
create function public.lab_seed(p_count integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_tester();
  v_today date := private.user_local_date(v_uid, now());
  v_game record;
  v_ug uuid;
  v_dice double precision;
  v_day date;
  v_done integer := 0;
  v_have integer := (select count(*) from public.user_games g where g.user_id = v_uid);
  v_friends text[] := array['Amiga de teste', 'Primo de teste', 'Dupla de teste', 'Vizinho de teste'];
begin
  if p_count is null or p_count not between 1 and 50 then
    raise exception 'de 1 a 50 jogos por vez' using errcode = '22023';
  end if;
  if v_have + p_count > 2000 then
    raise exception 'a conta de testes vai até 2.000 jogos' using errcode = '22023';
  end if;
  -- Primeiro o que já está no catálogo; quando acabar, jogos manuais, que só a conta de testes vê.
  for v_game in
    select coalesce(c.id, private.uuid_generate_v7()) as id, c.id is null as manual, n.i
    from generate_series(1, p_count) as n(i)
    left join (
      select g.id, row_number() over (order by random()) as i
      from public.games g
      where g.owner_user_id is null and g.merged_into_game_id is null
        and not exists (select 1 from public.user_games u where u.user_id = v_uid and u.game_id = g.id)
      limit p_count
    ) c on c.i = n.i
  loop
    if v_game.manual then
      insert into public.games (id, owner_user_id, created_by, title, first_release_on, first_release_precision)
      values (v_game.id, v_uid, v_uid, 'Jogo de teste ' || (v_have + v_game.i),
        make_date(1985 + floor(random() * 41)::integer, 1, 1), 'YEAR');
      insert into public.game_genres (game_id, genre_id)
      select v_game.id, x.id from public.genres x order by random() limit 1;
    end if;
    v_ug := private.uuid_generate_v7();
    v_dice := random();
    perform public.add_to_library(v_ug, v_game.id,
      case
        when v_dice < 0.12 then 'PLAYING'
        when v_dice < 0.2 then 'ON_HOLD'
        when v_dice < 0.25 then 'DROPPED'
        else 'BACKLOG'
      end::public.user_game_status,
      case when v_dice between 0.12 and 0.2 then 'TAKING_BREAK' end::public.hold_reason);
    if v_dice >= 0.5 then
      v_day := v_today - floor(random() * 2200)::integer;
      perform public.save_completion(
        p_completion_id => private.uuid_generate_v7(), p_user_game_id => v_ug, p_date_precision => 'DAY',
        p_completed_on => v_day,
        p_mode => case when v_dice > 0.82 then 'COOP_ONLINE' else 'SOLO' end::public.play_mode,
        p_duration_seconds => 3600 * (4 + floor(random() * 60)::integer),
        p_rating => (4 + floor(random() * 13)::integer) / 2.0 + 2,
        p_participants => case when v_dice > 0.82 then array[v_friends[1 + floor(random() * 4)::integer]] end);
    end if;
    if v_dice < 0.12 or random() < 0.25 then
      insert into public.game_sessions (id, user_id, user_game_id, local_date, tz, duration_seconds)
      select private.uuid_generate_v7(), v_uid, v_ug, v_today - floor(random() * 60)::integer, s.timezone,
        1800 + floor(random() * 9000)::integer
      from public.user_settings s, generate_series(1, 1 + floor(random() * 3)::integer)
      where s.user_id = v_uid;
    end if;
    if random() < 0.15 then
      insert into public.game_moments (id, user_id, user_game_id, title, body, occurred_on, date_precision, visibility)
      values (private.uuid_generate_v7(), v_uid, v_ug, 'Momento de teste', 'Texto de exemplo da conta de testes.',
        v_today - floor(random() * 400)::integer, 'DAY', 'PRIVATE');
    end if;
    v_done := v_done + 1;
  end loop;
  return v_done;
end;
$$;

-- Apaga tudo da conta de testes e deixa como recém-criada, com o mesmo nome de usuário e papel.
create function public.lab_reset(p_username text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_tester();
  v_profile public.profiles;
  v_settings public.user_settings;
begin
  select * into v_profile from public.profiles p where p.id = v_uid;
  if v_profile.username is distinct from lower(btrim(p_username)) then
    raise exception 'o nome de usuário não confere' using errcode = '22023';
  end if;
  select * into v_settings from public.user_settings s where s.user_id = v_uid;
  delete from public.profiles where id = v_uid;
  insert into public.profiles (id, username, display_name)
  values (v_uid, v_profile.username, v_profile.display_name);
  insert into public.profile_bios (user_id) values (v_uid);
  insert into public.user_settings (user_id, timezone, onboarding_completed_at)
  values (v_uid, v_settings.timezone, v_settings.onboarding_completed_at);
  insert into public.user_roles (user_id, role) values (v_uid, 'TESTER');
end;
$$;

revoke all on function public.my_lab(), public.lab_set_today(date), public.lab_set_level(integer),
  public.lab_unlock_all(), public.lab_seed(integer), public.lab_reset(text) from public, anon;
grant execute on function public.my_lab(), public.lab_set_today(date), public.lab_set_level(integer),
  public.lab_unlock_all(), public.lab_seed(integer), public.lab_reset(text) to authenticated, service_role;
