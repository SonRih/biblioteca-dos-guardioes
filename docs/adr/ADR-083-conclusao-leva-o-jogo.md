# ADR-083 — A conclusão declarada leva o jogo junto (status e nota)

- **Status:** APROVADA
- **Data:** 2026-12-22
- **Decisão de origem:** retorno do dono (22/12): Alan Wake e Green Hell tinham conclusão mas seguiam "Na fila" na Biblioteca; com uma conclusão de nota 10, o jogo pedia "Usar 10 como minha nota". O dono escolheu "mudar automaticamente" e "aplicar também nos jogos atuais".
- **Relacionadas:** ADR-005 (status declarado), ADR-070 (planilha completa), ADR-072 (nota consolidada), ADR-074 (revisar o que entrou). Doc 17 prevalece: a decisão é do dono do produto.

## Contexto

- Registrar uma conclusão já marcava Concluído por padrão, mas dava para desmarcar; a planilha também tinha a opção. E a junção de jogos (`merge_game`) podia manter o registro "Na fila" recebendo as conclusões do outro.
- A nota do jogo nunca era gravada sozinha (ADR-072): com uma conclusão só, o dono precisava clicar em "Usar como minha nota".

## Decisão

1. **Conclusão que chega ao jogo** (nova, movida por junção ou restaurada da lixeira) leva o jogo a **Concluído**, sem opção de desmarcar. É o próprio dono declarando que zerou (manual ou planilha confirmada); integração continua sem criar conclusão, então nunca muda status. A mudança vira evento de status com a data do zeramento e **não gera XP nem atividade** (só "começou a jogar" gera).
2. **Nota:** com **uma** conclusão com nota e o jogo sem nota, a nota dela vira a nota do jogo; editar essa nota acompanha enquanto a do jogo for a mesma. Nota dada pelo dono nunca é trocada. Com **duas ou mais**, a nota do jogo fica e a página mostra "Usar a média (x) como minha nota".
3. **Jogos atuais:** a migration corrige só "Na fila" com conclusão (Jogando, Pausado e Abandonado com zeramento são declarações válidas, como "Just Cause 3 — Dropado, Zerado" do doc 17) e dá a nota da conclusão única aos jogos sem nota. Depois da mudança automática, o dono pode declarar outro status normalmente.
4. Implementado no banco, num gatilho em `game_completions` (`private.tg_completion_settles_game`), para valer em todos os caminhos (tela, offline/sincronização, planilha, junção). `private.apply_status` passa a comparar com o status atual da linha, o que evita evento duplicado quando a função que inseriu a conclusão também muda o status.

## Consequências

- Migration `20261202090000_conclusao_status_nota.sql`; `my_library` ganha `last_completed_on` (Biblioteca: "Concluídos recentemente"; a ordem padrão passa a ser Título A–Z).
- Muda a regra 8 do doc 06 (nota) e a regra 6 (status sugerido na revisão deixa de ser necessário para conclusões novas).
- O parâmetro `p_mark_completed` / `mark_completed` continua aceito por compatibilidade, mas não impede mais a mudança.
- Testes: pgTAP `334_conclusao_status_nota` e ajustes em 160, 311, 322 e 325; Vitest e E2E da nota e da planilha.
