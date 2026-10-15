-- Fase 4.5C: o matching do servidor (normalizeTitle, em
-- supabase/functions/_shared/catalog/matching.ts) e o banco
-- (private.normalize_title) normalizam títulos do mesmo jeito. Mesmos casos
-- de matching.test.ts: se um mudar, os dois testes precisam mudar juntos.

begin;

select plan(1);

select results_eq(
  $$ select private.normalize_title(t) from (values
       ('Pokémon Stadium 2'),
       ('Batman: Arkham Origins'),
       ('Marvel’s Spider-Man'),
       ('Assassin''s Creed® II'),
       ('skate.'),
       ('SOS OPS!'),
       ('  The   Crew:  Motorfest '),
       ('Ōkami HD'),
       ('Warhammer: Vermintide 2'),
       ('Tom Clancy’s The Division 2')
     ) as v (t) $$,
  $$ values
       ('pokemon stadium 2'),
       ('batman arkham origins'),
       ('marvels spider man'),
       ('assassins creed ii'),
       ('skate'),
       ('sos ops'),
       ('the crew motorfest'),
       ('okami hd'),
       ('warhammer vermintide 2'),
       ('tom clancys the division 2') $$,
  'normalize_title do banco igual à normalizeTitle do servidor'
);

select * from finish();

rollback;
