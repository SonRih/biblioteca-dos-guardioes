# Fase 7 — Coleção

A Fase 6 foi revisada e **aprovada** (relatório `docs/relatorios/FASE-6.md`; Estatísticas, crônica, mapa de atividade, Resumo do ano, ADR-043/044/046 e leitura anônima só com PUBLIC aprovados). Você está autorizado a executar a **Fase 7** do `docs/13-ROADMAP.md`, e somente ela.

## Autorização e economia de uso

Mesmas regras das fases anteriores: dúvida técnica → opção mais segura e alinhada às ADRs, registre e siga, **sem** o diálogo de perguntas. Pare só por decisão de produto real, CI vermelho que você não consiga corrigir ou ação manual do dono. Siga de uma etapa para a outra sem esperar.
Edições pontuais, commit e push a cada parte estável, sem scripts grandes de edição.

## Ajustes vindos da revisão da Fase 6 (fazer na 7A)

1. **Demo fiel ao dono:** o seed ampliado marcou como concluídos jogos que o dono declarou como **não zerados** (Sniper Elite 5, Left 4 Dead 2, Warhammer: Vermintide 2). O usuário demo deve manter a verdade do doc 15/17 e da Fase 4: Green Hell, Just Cause 3, Alan Wake e Batman: Arkham Origins **concluídos**; The Crew Motorfest **não** zerado; Borderlands 2 **ON_HOLD / WAITING_GROUP**; Dying Light, Injustice, Left 4 Dead 2, Vermintide 2, skate. e Sniper Elite 5 **sem conclusão**. Para volume de estatística, use o usuário de carga separado (`pnpm stats:load`), não o demo dos prints.
2. **Eixo de contagens:** gráficos de contagem (ex.: "Conclusões por mês") mostram ticks fracionários (0,25; 0,5). Contagens usam só inteiros.
3. **Pacote inicial:** ~623 kB (178 kB gz). Separe o vendor (supabase-js, react-router, tanstack-query) em chunk próprio e confirme que o aviso de 500 kB some.

## Etapas (uma branch e um PR por etapa; merge squash só com CI verde)

### 7A — Listas pessoais (`feat/colecoes`)
- `collections` e `collection_games` (doc 04 §9) com RLS, visibilidade (padrão do usuário), ordem manual (`position`) e lixeira.
- Tela **Coleções**: criar, renomear, descrever, escolher capa (colagem automática das 4 primeiras capas ou uma capa escolhida), reordenar jogos (arrastar e também por teclado), remover.
- Adicionar a uma lista a partir da biblioteca (ação rápida no card) e da página do jogo ("Nas suas listas").
- Estado vazio com **sugestões** de listas de nomes humanos, inspiradas na referência (doc 16), criadas só se o usuário escolher: "No radar", "Dando uma pausa", "Me salve", "Jogos para jogar com a squad", "Meu 2026". Listas **não** mudam status (ADR-012): são só organização.
- Filtro "Lista" na Biblioteca.
- Ajustes 1, 2 e 3 acima.

### 7B — Wishlist com preços (`feat/wishlist`)
- `wishlist_items` conforme **ADR-034**: menor preço histórico (valor, data, loja), **faixa que aceito pagar** (mínimo e máximo), preço atual opcional com data de verificação, moeda BRL padrão, prioridade, plataforma desejada, nota.
- Adicionar pela busca (catálogo e IGDB, reaproveitando a 4.5) e pela página do jogo.
- Tela **Wishlist**: cards com capa, faixa aceita, menor histórico, preço atual e um selo claro **"Na sua faixa!"** quando preço atual ≤ máximo aceito. Ordenar por prioridade, por "mais perto da faixa" e por lançamento.
- **Lançamentos:** para jogos ainda não lançados (data do IGDB no futuro), mostrar "lança em …" e uma seção "Próximos lançamentos".
- **"Comprei":** converte em `user_game` (status inicial à escolha, plataforma) e mantém o item com `converted_at` (histórico de quanto pagou, se informado).
- Visibilidade `wishlist_visibility` (padrão PRIVATE) e seção no perfil público respeitando-a.
- Integração de preços continua para a Fase 11 (ADR-034). Nada de raspagem.

### 7C — Hall da Fama completo (`feat/hall-completo`)
- Página de **detalhe da conquista de um jogo no Hall**: linha do tempo das conclusões (1ª, replays), com quem, duração, nota, tipo, capturas e momentos ligados a cada conclusão.
- Ordenações e agrupamentos adicionais: por nota, por tempo, por número de replays; filtro por tipo de conclusão (história, extras, 100%, desafio).
- "Estante" visual por ano com contadores (zerados no ano, replays, co-op) usando as RPCs da Fase 6 (sem buscar milhares de linhas no cliente — pendência da Fase 5).
- Hall da Fama no perfil público respeitando a visibilidade das conclusões.

## Testes

- pgTAP: `collections`/`collection_games`/`wishlist_items` (A×B, anônimo, grants, visibilidade, lixeira, conversão "Comprei" idempotente).
- Vitest: listas (criar, reordenar por teclado, sugestões), wishlist (faixa, selo "Na sua faixa!", conversão), Hall (detalhe e ordenações), eixos inteiros.
- Playwright: criar lista "No radar" → adicionar jogo → aparece filtrado na Biblioteca; adicionar à wishlist pelo IGDB → informar faixa e preço atual dentro da faixa → selo aparece → "Comprei" → jogo vai para a biblioteca.
- **Prints** (desktop e mobile): Coleções (lista e detalhe), Wishlist (com selo e próximos lançamentos), Hall da Fama (detalhe de um jogo com replay), Estatísticas com eixo inteiro corrigido.

## Ao terminar cada etapa

Resumo curto: link do PR, o que entrou e status do CI.

## Ao terminar a fase

Escreva `docs/relatorios/FASE-7.md` (com prints), marque a Fase 7 no roadmap, PR e merge. Depois **pare**.
