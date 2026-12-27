-- ADR-109, correção: a cota da busca de franquias não estava na lista de ações aceitas, e o banco recusava
-- toda busca. A lista é a mesma da ADR-069, com `franchises`.
alter table private.catalog_rate_events drop constraint catalog_rate_events_action;
alter table private.catalog_rate_events
  add constraint catalog_rate_events_action
  check (action in ('search', 'import', 'steam', 'link', 'prices', 'franchises'));
