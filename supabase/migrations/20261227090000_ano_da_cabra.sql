-- Fase 15.3 (ADR-094, emenda de 25/12/2026): o evento do Ano Novo Chinês é do animal do ano.
--
-- - Abre 7 dias antes da virada (06/02/2027) e dura dois meses: de 30/01 a 30/03/2027.
-- - Tema e prêmios só da Cabra, o animal de 2027. Outro ano terá outra série, com o animal dele.
-- - Missões leves: 3 sessões, 1 momento ou captura, 1 jogo zerado; duas das três abrem o baú.
-- O evento ainda não começou, então ninguém tem estes prêmios: trocar nome e arte não tira nada de ninguém.

update public.events
set key = 'CABRA_2027', series = 'ANO_DA_CABRA', name = 'Ano Novo Chinês: Ano da Cabra',
    starts_on = '2027-01-30', ends_on = '2027-03-30', needs = 2
where series = 'ANO_NOVO_CHINES';

update public.rewards set key = 'SKIN_CABRA', name = 'Guardião da Cabra', asset_ref = 'skin-cabra',
  event_series = 'ANO_DA_CABRA' where key = 'SKIN_LANTERNAS';
update public.rewards set key = 'BANNER_CABRA', name = 'Banner Cabra Dourada', asset_ref = 'banner-cabra',
  event_series = 'ANO_DA_CABRA' where key = 'BANNER_LANTERNAS';
update public.rewards set key = 'BORDER_CABRA', name = 'Moldura da Cabra', asset_ref = 'border-cabra',
  event_series = 'ANO_DA_CABRA' where key = 'BORDER_LANTERNAS';

delete from public.quests where event_series = 'ANO_NOVO_CHINES';
insert into public.quests (key, event_series, metric, target, sort_order) values
  ('CABRA_PASSOS', 'ANO_DA_CABRA', 'SESSIONS', 3, 1),
  ('CABRA_VISTA', 'ANO_DA_CABRA', 'MEMORIES', 1, 2),
  ('CABRA_CUME', 'ANO_DA_CABRA', 'GAMES', 1, 3);
