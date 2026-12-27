# ADR-088 — Franquias vindas do IGDB

- **Status:** APROVADA (dono, 23/12/2026: "aprovo as franquias")
- **Alterada por:** ADR-109 (escolha da franquia, edições e fila)
- **Fase:** 15.2
- **Relacionadas:** ADR-017 (integrações opcionais), ADR-041 (IGDB), ADR-069 (preços e dados de loja)

## Contexto

O dono quer ver as franquias dos jogos em ordem alfabética, com todos os jogos lançados, quais ele
tem, quais zerou e o progresso, como a aba "Franquias" da planilha de um amigo. As Coleções do app
são listas manuais e continuam separadas.

## Decisão

1. **Fonte:** o IGDB. Para cada jogo do catálogo com id do IGDB: a `franchise` principal, senão a
   primeira de `franchises`, senão a série em `collections`. Os jogos da franquia vêm do IGDB
   (jogo principal, remake e remaster; sem edições e DLCs), até 150.
2. **Tabelas globais, sem dado pessoal:** `franchises`, `franchise_members` e `game_franchises`
   (franquia principal de cada jogo; nulo = consultado sem franquia, nova consulta só após 30 dias).
   Escrita só pelo servidor (`franchises_apply`, service role); leitura por qualquer usuário logado.
3. **Quando:** na mesma busca diária de dados de loja (`prices-refresh`), sem chamada nova do
   cliente: `prices_refresh_targets` inclui os jogos com franquia ainda não consultada. No máximo 8
   franquias por chamada (uma consulta ao IGDB cada). Sem IGDB, nada quebra (ADR-017).
4. **Leitura:** `my_franchises()` devolve só as franquias de que o usuário tem algum jogo, com os
   jogos da franquia, o que ele tem (ligado à biblioteca) e o que zerou — derivado, nunca gravado.
   Publisher: as mais comuns entre os jogos dele (dados de loja).
5. **Tela:** `/franquias` (menu "Mais"), ordem alfabética, progresso = zerados ÷ jogos da franquia.

## Consequências

- Migration `20261206090000_franquias.sql`; pgTAP 338; inventário de grants atualizado.
- "Sobre a franquia" (texto) fica de fora: o IGDB não tem descrição de franquia.
- A lista enche aos poucos (uma vez por dia por aparelho, ou pelo botão "Buscar franquias agora").
