# Fase 5 — Jornada

A Fase 4.5 foi revisada e **aprovada** (relatório `docs/relatorios/FASE-4.5.md`; busca no IGDB, vínculo sugerido e saúde das conexões aprovados; nenhuma credencial no repositório). Você está autorizado a executar a **Fase 5** do `docs/13-ROADMAP.md`, e somente ela. É a fase que transforma a biblioteca em **jornada**: o que aconteceu, quando e com quem.

## Autorização

Mesmas regras das fases anteriores: dúvida técnica → opção mais segura e alinhada às ADRs, registre e siga, **sem** o diálogo de perguntas. Pare só por decisão de produto real, CI vermelho que você não consiga corrigir ou ação manual do dono. Siga de uma etapa para a outra sem esperar.

## Contexto do dono que deve guiar a UX (docs 15/17)

- **Capturas são só as que o usuário envia**, nos jogos dele; nunca importadas de terceiros. São "o registro em gameplay" do dono.
- Na v1, o dono pediu que a área de **últimos zerados** aproveitasse o espaço com **informações úteis** sobre cada conclusão e cards maiores. Leve isso ao Hall da Fama.
- Registrar a jornada não pode exigir controle perfeito de horas: datas parciais ("zerei em 2015") e "não lembro" são cidadãos de primeira classe.
- Replays preservam histórico: "Concluído 3 vezes" com cada conclusão visível.

## Pendências herdadas (resolver nesta fase)

1. Ações rápidas de status registram a data de hoje: permitir escolher a **data do fato** (com precisão) ao mudar status e ao concluir.
2. `progress_percent` existe no banco sem UI: expor de forma discreta (opcional por jogo; nunca usado para inferir status).

## Etapas (uma branch e um PR por etapa; merge squash só com CI verde)

### 5A — Sessões e conclusões (`feat/jornada-sessoes-conclusoes`)
- **Registrar sessão** rápido: data (padrão hoje no fuso do usuário), duração, plataforma opcional, nota curta. Atalho no card da **Missão atual** do Início e na página do jogo. Limites do banco respeitados (1 s a 24 h), mensagens claras.
- Aba **Jornada** da página do jogo: linha do tempo unificada de sessões, mudanças de status, conclusões e momentos, em ordem da data do fato, com indicação de datas parciais.
- Aba **Conclusões**: lista com ordinal derivado ("1ª conclusão", "2ª — replay"), tipo, modo (solo/co-op local/online), plataforma, duração, nota, observações, data parcial. Criar, editar e apagar (lixeira). Apagar a última conclusão de um jogo COMPLETED exige escolher o novo status (já suportado pelo banco).
- **Replay**: a partir de um jogo COMPLETED, ação "Rejogar" (vai para PLAYING, badge "Rejogando" derivado) e, ao concluir de novo, nova conclusão sem tocar nas anteriores.
- **Participantes por nome** na conclusão ("com quem?"), só nome livre nesta fase (amigos cadastrados chegam na Fase Social). Privados ao dono.
- Pendência 1 (data do fato nas ações de status) e pendência 2 (`progress_percent`).

### 5B — Momentos, capturas e conquistas do jogo (`feat/jornada-momentos-capturas`)
- **Momentos**: tipo (momento, marco, engraçado, outro), texto, data do fato com precisão, vínculo opcional a uma conclusão; marcos (MILESTONE) destacados para jogos contínuos ("cheguei ao Diamante").
- **Capturas**: upload pelo bucket existente (até 10 MB, JPEG/PNG/WebP), compressão/redimensionamento no cliente quando ajudar, legenda, data do fato, vínculo opcional a momento ou conclusão, visibilidade (padrão do usuário). Galeria na aba **Capturas** com visualização ampliada acessível (teclado, foco, Esc). Miniaturas eficientes (transformação do Storage se disponível no local; senão, gerar miniatura no cliente e documentar).
- **Conquistas do jogo (manuais)**: registrar conquista com nome, descrição opcional, data e ícone opcional por URL https; aba **Conquistas** com contagem. Integrações de conquistas ficam para a Fase 11.
- Tudo com idempotência (UUID v7 do cliente) e atualização otimista com rollback.

### 5C — Hall da Fama básico (`feat/hall-da-fama`)
- Tela **Hall da Fama**: estante dos jogos concluídos com capas grandes, ordenada pela data da conclusão mais recente; cada card mostra informações úteis: nº de conclusões ("Zerado 2×"), primeira e última data (respeitando precisão), tempo da última conclusão quando houver, modo (solo/co-op), nota e uma captura de destaque se existir.
- Filtros simples (ano, plataforma, modo) e agrupamento por ano. Seção "Sem data" para conclusões UNKNOWN, sem esconder nada.
- No **Início**, substitua o espaço "Sua crônica" por uma prévia leve: "Últimos zerados" (3–4 cards) com link para o Hall da Fama. A crônica completa e as estatísticas continuam na Fase 6.

## Dados de demonstração

Estenda o seed só local com uma jornada crível para os prints: sessões recentes em The Division 2 e SOS OPS!; conclusões de Green Hell, Just Cause 3, Alan Wake e Batman: Arkham Origins com datas de precisões diferentes (dia, mês, ano, "não lembro"); um replay (por exemplo, Alan Wake concluído 2×, um deles co-op com um participante por nome); momentos e marcos (inclusive em Counter-Strike 2, jogo contínuo); algumas capturas de exemplo **geradas localmente** (imagens próprias, sem material de terceiros) e algumas conquistas manuais.

## Testes

- pgTAP para tudo que mudar no banco (A×B, anônimo, grants, invariantes de conclusão/replay, datas parciais, Storage de capturas).
- Vitest: registrar sessão (limites e erros), conclusões (ordinal derivado, última conclusão exige novo status), replay, participantes, momentos, upload de captura (tipo, tamanho, compressão), conquistas, Hall da Fama (agrupamento por ano e "Sem data").
- Playwright: registrar sessão pela Missão atual → aparece na Jornada; concluir com data parcial → aparece no Hall da Fama; rejogar → concluir de novo → "Zerado 2×"; enviar captura → aparece na galeria.
- **Prints** novos (desktop e mobile): Jornada, Conclusões, Capturas (galeria e ampliada), Conquistas, Hall da Fama, Início com "Últimos zerados", modal de registrar sessão.

## Ao terminar cada etapa

Resumo curto: link do PR, o que entrou e status do CI.

## Ao terminar a fase

Escreva `docs/relatorios/FASE-5.md` (com prints), marque a Fase 5 no roadmap, PR e merge. Depois **pare**.
