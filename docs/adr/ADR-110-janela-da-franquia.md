# ADR-110 — Janela da franquia e série um nível abaixo

- **Status:** APROVADA (dono, 27/12/2026: "quero que abra uma janelinha pop up com os jogos mais detalhados, com a
  capa e informações como se fosse um jogo da biblioteca mesmo […] e coloca a informação de que não tenho o jogo")
- **Relacionadas:** ADR-088 e ADR-109 (franquias; o item 1 da 109 muda aqui), ADR-041 (importação do IGDB)

## Decisão

1. **A série é um nível abaixo da franquia.** Entre os nomes que aparecem no título, vale a série de nome mais
   curto que ainda é mais específica que a franquia: "Batman: Arkham Origins" fica em "Batman: Arkham", e a
   subsérie "Batman: Arkham Origins" do IGDB não vira franquia à parte.
2. **"Ver jogos" abre uma janela** com os jogos em cartões, como na Biblioteca, e filtros (todos, tenho, não tenho,
   zerados). O que a pessoa não tem fica apagado e diz "Não tenho".
3. **Cada jogo abre com detalhes,** tenha a pessoa o jogo ou não: capa, banner, lançamento, gêneros, plataformas,
   empresas e sinopse. Quem tem vê nota, tempo e conclusões e vai para a página do jogo; quem não tem vê "Você não
   tem este jogo" e pode adicionar à biblioteca ou à wishlist, pelo mesmo caminho de sempre (ADR-041).
4. **Os detalhes ficam em `franchise_members`,** lidos na mesma consulta que já trazia a lista. Continua catálogo
   global, escrito só pelo servidor. `franchise_games(id)` junta com o que é de quem pede.
5. **A sinopse é a do IGDB, em inglês,** e a tela diz isso.

## Consequências

- Jogo que não está na biblioteca não entra em `games`: só é importado quando a pessoa adiciona.
- Todos os jogos são consultados de novo. Migration `20270110090000_jogos_da_franquia.sql`; pgTAP 356.
