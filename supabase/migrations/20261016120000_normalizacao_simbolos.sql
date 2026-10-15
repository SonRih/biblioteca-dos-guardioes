-- Fase 4.5 / Etapa 4.5C — normalização de títulos igual no banco e no servidor.
--
-- O unaccent transforma ® em "(R)" e © em "(C)" antes de a pontuação ser
-- removida: "Assassin's Creed® II" virava "assassins creed r ii", enquanto o
-- matching do servidor (normalizeTitle, ADR-041) descarta o símbolo. Agora os
-- símbolos de marca saem antes do unaccent. Mesma assinatura; a coluna gerada
-- games.normalized_title é recalculada só nas linhas afetadas.

create or replace function private.normalize_title(p_title text)
returns text
language sql
immutable
strict
parallel safe
set search_path = ''
as $$
  select pg_catalog.btrim(
    pg_catalog.regexp_replace(
      pg_catalog.regexp_replace(
        pg_catalog.regexp_replace(
          pg_catalog.lower(extensions.unaccent(
            'extensions.unaccent'::regdictionary,
            pg_catalog.regexp_replace(p_title, '[™®©℗℠]', ' ', 'g')
          )),
          '[''’‘`´]', '', 'g'
        ),
        '[[:punct:]™®©“”–—…·¡¿]', ' ', 'g'
      ),
      '\s+', ' ', 'g'
    )
  );
$$;

-- Recalcula a coluna gerada onde o resultado muda (atualizar a linha a refaz).
update public.games set title = title where title ~ '[™®©℗℠]';
