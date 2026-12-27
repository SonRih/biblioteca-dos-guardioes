# ADR-109 — A franquia certa de cada jogo

- **Status:** APROVADA (dono, 26/12/2026: "quero que tente corrigir as franquias")
- **Alterada por:** ADR-110 (item 1)
- **Relacionadas:** ADR-088 (franquias do IGDB, itens 1, 3 e 4 mudam aqui), ADR-069 (fila de preços), ADR-017

## Contexto

Os jogos "Batman: Arkham" do dono caíam em "Batman", com 74 jogos, enquanto a franquia "Batman: Arkham" ficava
com um só. Três causas: o app preferia sempre a franquia mais ampla; edições (GOTY, Deluxe) não eram ligadas ao
jogo original, que aparecia como "Não tenho"; e a busca seguia a fila de preços, no ritmo da Steam, e quase não
saía das primeiras letras.

## Decisão

1. **Vale a franquia ou série mais específica cujo nome aparece no título.** Sem nenhuma no título, a principal
   do IGDB. No empate de nome, a franquia. Série com menos de três jogos lançados não se separa da ampla.
2. **Edição representa o jogo original** (`game_franchises.base_igdb_id`): pelo vínculo do IGDB ou, sem ele, pelo
   título sem o nome da edição. O original também diz a série quando a edição só tem a franquia ampla. Ter o
   jogo e a edição conta uma vez, e zerar qualquer um dos dois conta como zerado.
3. **A lista só tem o que já saiu:** sem data, cancelado ou por lançar ficam de fora.
4. **Fila própria:** `franchise_refresh_targets` e o escopo `franchises` de `prices-refresh`, em lotes de 60 jogos
   e até 16 consultas ao IGDB, com cota de 30 lotes por hora. Roda ao abrir Franquias e uma vez por dia na
   Biblioteca. Sem nada na fila, não consulta nem gasta cota.
5. **Todos os jogos são consultados de novo** com a regra nova.

## Consequências

- Subséries que estão no título se separam da franquia mãe (por exemplo, "Mega Man X" de "Mega Man"). É o efeito
  pedido; franquia com nome fora do título continua na principal.
- Jogo sem vínculo com o IGDB continua sem franquia.
- Migration `20270108090000_franquias_certas.sql`; pgTAP 355.
- Correção no mesmo dia: a cota `franchises` faltava na lista de ações do banco e a busca falhava calada. Migration
  `20270109090000_cota_de_franquias.sql`; a tela passou a avisar, e a integração cobre a busca de ponta a ponta.
