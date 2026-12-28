-- ADR-114 — A página de Amigos mostra o jogo de agora e a última atividade de cada um.
-- Lido sob a RLS de quem pede (como `friends_playing`, ADR-111): só o que o amigo já deixa ver. Não diz
-- quem está conectado, porque o app não sabe.
create function public.friends_overview()
returns table (
  user_id uuid, game_title text, cover_url text, banner_url text, playing_since timestamptz, last_activity_at timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $$
  select f.user_id, x.title, x.cover_url, x.banner_url, x.status_changed_at,
         (select max(a.occurred_at) from public.activities a where a.user_id = f.user_id)
  from public.my_friends() f
  left join lateral (
    select g.title, g.cover_url, g.banner_url, ug.status_changed_at
    from public.user_games ug
    join public.games g on g.id = ug.game_id
    where ug.user_id = f.user_id and ug.status = 'PLAYING' and ug.deleted_at is null
    order by (ug.featured_slot = 1) desc nulls last, ug.status_changed_at desc
    limit 1
  ) x on true;
$$;
comment on function public.friends_overview() is
  'Por amigo: o jogo de agora e a última atividade, dentro do que ele deixa ver (ADR-114).';
revoke all on function public.friends_overview() from public, anon;
grant execute on function public.friends_overview() to authenticated;
