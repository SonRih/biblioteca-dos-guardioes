-- Fase 14.3B — busca precisa (ADR-076).
--
-- "hollow knight" trazia "Batman: Arkham Knight" (em "Na sua biblioteca"): `word_similarity > 0.45`
-- deixava uma palavra só ("knight") bastar. Regra nova:
-- - com 2 ou mais palavras de 3+ letras (fora "the", "and"…), TODAS aparecem no título normalizado,
--   como palavra ou começo de palavra; no máximo uma pode ser um erro de digitação (parecida com uma
--   palavra do título: `word_similarity` da palavra ≥ 0,5);
-- - com menos que isso ("zelda", "gta v", "re 4"), vale o título que contém o termo, a semelhança
--   (> 0,45) ou todas as palavras como começo de palavra;
-- - ordem: título exato → começa com o termo → todas as palavras → semelhança.
-- Mesma assinatura e retorno; SECURITY INVOKER sob a RLS de `games` e `user_games`.

create or replace function public.search_games(p_query text, p_limit integer default 20)
returns table (
  id uuid,
  title text,
  first_release_on date,
  first_release_precision public.date_precision,
  cover_url text,
  tracking_hint public.tracking_mode,
  is_manual boolean,
  user_game_id uuid,
  related jsonb,
  score real
)
language sql
stable
security invoker
set search_path = ''
as $$
  with q as (
    select
      t.term,
      array(
        select w from pg_catalog.regexp_split_to_table(t.term, ' ') as w where w <> ''
      ) as words,
      array(
        select w from pg_catalog.regexp_split_to_table(t.term, ' ') as w
        where char_length(w) >= 3
          and w <> all (array['the', 'and', 'for', 'of', 'das', 'dos', 'com', 'los', 'las', 'les', 'der', 'die'])
      ) as long_words
    from (select private.normalize_title(p_query) as term) t
  ),
  candidates as (
    select
      g.*,
      extensions.word_similarity(q.term, g.normalized_title) as sim,
      g.normalized_title = q.term as exact,
      g.normalized_title like q.term || '%' as prefix,
      g.normalized_title like '%' || q.term || '%' as contains,
      -- Toda palavra do termo como palavra ou começo de palavra do título.
      (select pg_catalog.bool_and((' ' || g.normalized_title) like '% ' || w || '%')
       from pg_catalog.unnest(q.words) as w) as all_words,
      -- Palavras longas que não aparecem; e, delas, as que nem parecem um erro de digitação.
      (select count(*) from pg_catalog.unnest(q.long_words) as w
       where (' ' || g.normalized_title) not like '% ' || w || '%') as missing,
      (select count(*) from pg_catalog.unnest(q.long_words) as w
       where (' ' || g.normalized_title) not like '% ' || w || '%'
         and extensions.word_similarity(w, g.normalized_title) < 0.5) as missing_far,
      pg_catalog.cardinality(q.long_words) as long_count
    from public.games g, q
    where q.term <> ''
      and g.merged_into_game_id is null
      and (
        g.normalized_title like '%' || q.term || '%'
        or extensions.word_similarity(q.term, g.normalized_title) > 0.3
        or (pg_catalog.cardinality(q.words) > 0 and g.normalized_title like '%' || q.words[1] || '%')
      )
  ),
  matches as (
    select c.*
    from candidates c
    where c.contains
       or (c.long_count >= 2 and c.missing = 0)
       or (c.long_count >= 2 and c.missing = 1 and c.missing_far = 0)
       or (c.long_count < 2 and (c.sim > 0.45 or c.all_words))
  ),
  scored as (
    select
      m.*,
      (case when m.exact then 3
            when m.prefix then 2
            when m.all_words then 1
            else 0 end
        + m.sim)::real as relevance
    from matches m
  )
  select
    s.id,
    s.title,
    s.first_release_on,
    s.first_release_precision,
    s.cover_url,
    s.tracking_hint,
    s.owner_user_id is not null,
    (select ug.id from public.user_games ug
      where ug.game_id = s.id and ug.user_id = (select auth.uid()) and ug.deleted_at is null),
    coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'id', o.id, 'title', o.title, 'relation', r.relation_type,
        'direction', case when r.from_game_id = s.id then 'to' else 'from' end
      ) order by o.title)
      from public.game_relations r
      join public.games o on o.id = case when r.from_game_id = s.id then r.to_game_id else r.from_game_id end
      where r.from_game_id = s.id or r.to_game_id = s.id
    ), '[]'::jsonb),
    s.relevance
  from scored s
  order by s.relevance desc, s.title
  limit least(greatest(coalesce(p_limit, 20), 1), 50);
$$;

revoke all on function public.search_games(text, integer) from public, anon;
grant execute on function public.search_games(text, integer) to authenticated, service_role;
