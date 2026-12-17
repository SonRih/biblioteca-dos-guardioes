# ADR-067 — Plataformas personalizadas do usuário e estatística por console

- **Status:** APROVADA
- **Data:** 2026-12-17
- **Decisão de origem:** Fase 13, Etapa 13B
- **Relacionadas:** ADR-011 (modelo dos jogos manuais), ADR-017, doc 04 (`platforms`), doc 18 (regra 8)

## Problema

A escolha de plataforma mostrava só as raízes (Steam, PlayStation, Xbox, Nintendo, Outra). Quem jogou no PS2 não podia dizer isso, a estatística agrupava tudo em "PlayStation", e "Outra" não guardava qual era. O dono precisa de "PS2", "Switch", "Mega Drive" e de ver o console exato nas estatísticas.

## Decisão

1. **O catálogo já tem os consoles** (filhos de PlayStation, Xbox, Nintendo e PC). A UI passa a listar todos, agrupados por família, e oferece "PlayStation (não sei qual)" para quem só sabe a família. Nada muda no modelo para isso.
2. **Plataformas do usuário** na mesma tabela `platforms`, como os jogos manuais da ADR-011: colunas `owner_user_id` (FK `profiles`, CASCADE) e `normalized_name`. Constraint `platforms_custom_shape`: plataforma personalizada não tem pai nem `igdb_id` e tem nome de 1 a 80 caracteres. `UNIQUE(owner_user_id, normalized_name)`; limite de 50 por usuário. Em RLS, o catálogo (`owner_user_id is null`) é legível por todos e as personalizadas só pelo dono. Escrita só por RPC.
3. **`create_custom_platform(p_id, p_name)`** é idempotente pelo id. Se o nome (normalizado, sem acento e sem caixa) já existe no catálogo ou entre as do próprio usuário, devolve a existente em vez de duplicar ("Playstation" não cria outra). `rename_custom_platform` renomeia. Criar é uma ação online (não entra na fila offline): o id da plataforma precisa existir no servidor antes de ser ligado a um jogo.
4. **Família.** Plataforma personalizada é raiz: ela é a própria família. Filtros por família ("PlayStation") continuam incluindo os consoles dela.
5. **Estatística.** `stats_distribution` passa a tratar `'platform'` como a plataforma **exata** do fato (sessão, conclusão ou plataforma principal), e `'platform_family'` mantém o agrupamento antigo. `stats_completions_platforms(p_detail)` entrega as conclusões por console ou por família. A tela mostra o console por padrão, com "Agrupar por família". Mesma assinatura e mesmos grants de antes.
6. **Limitação conhecida:** `stats_completions.by_platform` (a série da aba) e os marcos "primeiro jogo de cada plataforma" seguem por família. A aba Conclusões usa a nova RPC para a distribuição por plataforma.
7. **LGPD.** `platforms` entra no registro de dados pessoais: as plataformas do usuário saem na exportação e somem com a conta.

## Consequências

- Migrations `20261111090000_plataformas_personalizadas.sql` e `20261111100000_stats_plataforma_detalhe.sql`; pgTAP `314_plataformas_personalizadas`.
- Nos `<select>` de plataforma única (conclusão, sessão, compra, desejo) as plataformas do usuário aparecem em "Minhas plataformas"; criar uma nova é feito no seletor de plataformas do jogo.
