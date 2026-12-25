# ADR-087 — Retrospectiva do ano e presente da edição

- **Status:** APROVADA (pedido do dono, 23/12/2026)
- **Fase:** 15.1
- **Relacionadas:** ADR-028 (gamificação), ADR-054 (recompensas), ADR-043 (estatísticas), ADR-086

## Contexto

O dono quer uma retrospectiva lançada todo fim de ano: o marco do ano, os jogos, o gênero mais
jogado, o maior jogo com final, o maior jogo contínuo, a maior nota, capturas de tela e, no final,
um presente único e especial que não se repete no ano seguinte ("como uma skin rara").

Decisões do dono (23/12): o presente é um **kit** (título, moldura animada e banner); ganha **quem
zerou pelo menos 1 jogo no ano**; a janela é **de 15/12 a 31/01**; o formato é em **cartões, um
destaque por vez**.

## Decisão

1. **Dados:** `year_retrospective(p_year)` (só do dono, SECURITY DEFINER filtrando por
   `auth.uid()`) devolve o `year_recap` do ano e os destaques:
   - maior jogo com final = conclusão do ano com mais tempo para zerar;
   - maior jogo contínuo = jogo `OPEN_ENDED` com mais tempo jogado no ano;
   - maiores notas = jogos zerados no ano, 10+ primeiro (até 3);
   - capturas do ano (total e as 6 mais recentes; URLs assinadas de 1 h no adaptador).
   Tudo respeita data do fato e precisão (`fits_period`), como o resto das estatísticas.
2. **Presente:** `rewards.edition_year` é uma terceira regra de desbloqueio, exclusiva de nível e
   de medalha. `private.unlock_rewards` nunca libera presente de edição. `claim_year_gift(p_year)`
   decide no servidor a janela (no fuso da pessoa), a elegibilidade e os itens; é idempotente e
   não gera XP. Fora da janela, o kit daquele ano não pode mais ser ganho.
3. **Catálogo:** `my_rewards` só lista presentes de edição para quem os tem (não mostra o que não
   pode mais ser ganho). Equipar continua por `equip_reward`.
4. **Arte:** própria, em CSS/SVG na paleta do produto (Moldura Eclipse com brilho pulsante, parado
   com movimento reduzido; Banner Eclipse). Nada de terceiros.
5. **Tela:** `/retrospectiva/:ano?`, cartões com setas e teclado, nada passa sozinho; convite no
   Início durante a janela e atalho nas Estatísticas.

## Todo ano

Uma migration nova insere o kit do ano (`TITLE_RETRO_AAAA`, `BORDER_RETRO_AAAA`,
`BANNER_RETRO_AAAA`) com arte nova em `avatar-borders.ts` e `ProfileBanner.tsx`, antes de 15/12.

> **Emenda (25/12/2026):** o presente virou um baú com prêmios por estilo e por metas (ADR-091).

## Consequências

- Migration `20261205090000_retrospectiva.sql`; pgTAP 337.
- Sem moeda, loja ou troca (ADR-028 continua valendo): o presente é cosmético, pessoal e não
  transferível.

## Emenda (24/12/2026) — tela cheia e uma cena por destaque

O dono achou a primeira versão "muito morta". Dados, janela e presente não mudam; muda a tela:

- A rota sai do `AppLayout` (continua atrás de `RequireAuth` e `RequireOnboarding`) e ocupa a tela
  inteira.
- Cada destaque tem cor e desenho próprios (`features/retrospective/scenes.tsx`): capas na abertura,
  um bloco por conclusão em cada mês, gênero em letreiro, capa desfocada no fundo do mais jogado,
  créditos finais, símbolo de infinito, pódio, fotos, relógio de 24 h com dias da semana e um cartão
  com o resumo do ano. Usa só o que `year_retrospective` já devolvia.
- Conclusões sem mês exato ficam fora dos blocos, e a cena diz quantas são.
- Passa por toque, arraste, setas ou botões; nada passa sozinho. Com movimento reduzido, tudo
  aparece parado no estado final.
- O presente é uma caixa em SVG que abre só depois da resposta do servidor (`claim_year_gift`).
- `.retro-stage` ajusta a escala no notebook baixo e no ultrawide.
