# ADR-090 — Perfil como identidade e Retrospectiva em capítulos

- **Status:** APROVADA (dono, 25/12/2026: pediu a melhoria das duas telas e deixou a triagem comigo)
- **Relacionadas:** ADR-018 (visibilidade), ADR-028 (gamificação), ADR-054 (recompensas), ADR-086, ADR-087, ADR-089

## Contexto

O dono achou o Perfil "muito ruim" e a Retrospectiva "ainda não está boa", e trouxe uma análise
externa. Boa parte das sugestões cabia nos dados que já existem.

## Decisão

1. **Perfil = quem o jogador é.** Ordem: cabeçalho com paisagem, os jogos que o representam, ficha
   e medalhas, companheiros e marcos, zerados, números do ano. "Ver como" fica junto da privacidade.
2. **Vitrine de jogos derivada:** Favorito (favorito com maior nota), Inesquecível (10+ ou nota 9
   para cima) e Jogando agora (missão atual). Um jogo ocupa um lugar só.
3. **Estilo de jogador e ficha** (doc 18, regra 36): critério declarado e motivo à vista.
4. **Retrospectiva = o que o jogador viveu.** Capítulos com índice, abertura e despedida com
   paisagem própria e cenas novas: zerados do ano, companheiros, medalhas do ano e estilo. Sem
   registro no ano anterior, não há comparação.
5. **Cartões em imagem:** desenhados em canvas no aparelho (1080 × 1350). Nada vai ao servidor. Capa
   sem CORS vira capa desenhada, porque um canvas "sujo" não pode ser salvo.
6. **Arte própria:** `scripts/arte/horizonte.py`. Os banners Brasa, Constelação, Ouro Antigo e Aurora
   passam a ser paisagens; nome e desbloqueio não mudam.

## O que ficou de fora

- **Indicador online/ativo:** não há dado confiável e exporia rotina.
- **Atributos de 0 a 100 e medalhas de "habilidade":** seriam notas inventadas.
- **Nível no começo do ano e novas amizades do ano:** o app não guarda esse retrato hoje.
- **Primeiro e último zerado do ano:** a lista não traz a precisão da data; afirmar a ordem seria chute.
- **Fundo escolhido pelo jogo e vitrine visível a visitantes:** exigem banco (coluna pública própria,
  por causa da ADR-089). Ficam para aprovação do dono.

## Consequências

Sem migration, variável de ambiente ou mudança de permissão. A vitrine de jogos, a ficha, os
companheiros e os marcos aparecem só para o dono.

## Emenda — cabeçalho e números (25/12/2026)

- O cabeçalho do perfil ficou mais baixo: identidade e nível à esquerda, arte do banner livre à direita.
- Os números do ano e o mapa de Atividade saíram do perfil do dono, por repetirem o Início e as Estatísticas. No perfil público continuam, porque o visitante não tem essas telas.
