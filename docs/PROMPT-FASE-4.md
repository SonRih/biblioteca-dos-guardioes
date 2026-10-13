# Fase 4 — Núcleo da biblioteca

A Fase 3 foi revisada e **aprovada** (relatório `docs/relatorios/FASE-3.md`, prints aprovados). Você está autorizado a executar a **Fase 4** do `docs/13-ROADMAP.md`, e somente ela. É a fase em que o produto ganha o seu coração: a biblioteca.

Primeiro passo: copie este arquivo para `docs/PROMPT-FASE-4.md` e inclua-o no primeiro PR.

## Autorização

Mesmas regras das fases anteriores: dúvida técnica → opção mais segura e alinhada às ADRs, registre e siga, **sem** o diálogo de perguntas. Pare só por decisão de produto real, CI vermelho que você não consiga corrigir ou ação manual do dono. Siga de uma etapa para a outra sem esperar.

## Contexto do dono (doc 15/17) que deve guiar a UX

- O dono vem de uma v1 em que **capas** eram muito importantes e o status era decidido errado por terceiros (Gamer Clube marcava "Dropado" jogos que ele zerou). Aqui o usuário declara tudo.
- "Missão atual": **um jogo principal em destaque** e alguns **secundários** (`featured_slot`).
- Pausa com contexto: "Aguardando a squad" (Borderlands 2) é ON_HOLD + WAITING_GROUP, nunca DROPPED.
- Tempo de jogo de várias lojas soma, com detalhamento abaixo (ex.: Just Cause 3 — 30h · Steam 20h · Epic 10h).

## Pendências técnicas herdadas (resolver nesta fase)

1. **Tipos de INSERT** exigindo colunas preenchidas por trigger (`server_seq`, `visibility`, `storage_path`…): dar `default` às colunas mantendo o trigger como autoridade, ou o ajuste mais seguro; registre.
2. **RPC `set_manual_playtime`** (decisão aprovada): correção no mesmo dia do total MANUAL como exceção explícita e auditada ao [E] (doc 04 §6), com testes.
3. **Reversão de fusão** (`reverted_at`) com a UI de fusão.
4. **Code splitting por rota** (`lazy`) para tirar o aviso de bundle > 500 kB.

## Etapas (uma branch e um PR por etapa; merge squash só com CI verde)

### 4A — Adicionar jogos (`feat/biblioteca-adicionar`)
- Busca unificada: catálogo + meus jogos manuais (trigram/normalizado, ADR-011), com resultados de jogos relacionados (remake/remaster/edição) agrupados.
- "Não encontrei — cadastrar manualmente": título, ano (data parcial), plataformas, gêneros, **URL da capa e do banner** (só https, pré-visualização, fallback elegante com iniciais/cor quando não houver imagem ou ela falhar).
- Adicionar à biblioteca: status inicial (BACKLOG padrão; permitir já marcar PLAYING ou COMPLETED com conclusão mínima "não lembro a data"), plataformas que possui, `tracking_mode` (sugestão pelo `tracking_hint`), visibilidade (padrão do usuário).
- Correção do total MANUAL e pendência 1 resolvidas aqui se fizer sentido.

### 4B — Biblioteca (`feat/biblioteca`)
- Tela Biblioteca: **grade de capas** (padrão) e lista, com filtros (status, plataforma, gênero, modo, favorito), busca, ordenação (adicionado, título, última atividade, tempo, nota) e contadores por status. Filtros em search params (Zod). Estados vazios convidativos.
- Ações rápidas no card: mudar status (com motivo ao pausar; "Concluir" abre formulário mínimo de conclusão; DROPPED pede confirmação explícita), favoritar, definir como **jogo principal** ou secundário.
- **Início**: bloco "Missão atual" com o jogo principal em destaque (capa grande, status, tempo, última sessão quando houver) e os secundários. O resto do Início (crônica) fica para a Fase 6 — deixe um espaço discreto.
- Usar as RPCs (`set_status`, `complete_game`, `trash_item`) com UUID v7 gerado no cliente (`shared/id`) e idempotência; atualização otimista com rollback.

### 4C — Página do jogo, tempo de jogo e fusão (`feat/jogo-detalhe`)
- Página do jogo em abas (doc 03/17 §7): **Visão geral** completa nesta fase (capa/banner, status com histórico de mudanças, modo, plataformas, favorito, avaliação 1–10, review, **notas privadas** em área claramente marcada "só você vê", tempo de jogo); as demais abas (Jornada, Conclusões, Capturas, Conquistas) como placeholders da Fase 5.
- **Tempo de jogo**: total somado com detalhamento por fonte, aviso de possível dupla contagem, editar total manual (com `set_manual_playtime`), alternar `included` por fonte.
- **Fusão manual → catálogo** (curador) e **reversão**, com UI simples para o dono (que é curador, R8) e confirmação explícita.
- Code splitting por rota.

## Dados de demonstração (só desenvolvimento)

Crie um seed **apenas local** (`supabase/seed.sql` ou script em `scripts/`, nunca em migration) com um usuário demo e a biblioteca real do dono para os prints e testes manuais, com status **corretos** segundo o dono: Green Hell e Just Cause 3 **COMPLETED**; The Crew Motorfest **PLAYING** ou BACKLOG (não zerado); Borderlands 2 **ON_HOLD / WAITING_GROUP**; Alan Wake e Batman: Arkham Origins COMPLETED; SOS OPS! e The Division 2 PLAYING; Counter-Strike 2, Brawlhalla e Marvel Rivals OPEN_ENDED; Dying Light, Injustice, Left 4 Dead 2, Warhammer: Vermintide 2, skate. e Sniper Elite 5 BACKLOG. Use capas por URL pública estável se houver (ex.: CDN da Steam `https://cdn.cloudflare.steamstatic.com/steam/apps/<appid>/library_600x900.jpg`), ajustando a CSP de `img-src` de forma explícita e documentada; se a imagem falhar, o fallback precisa ficar bonito.

## Testes

- pgTAP para tudo que mudar no banco (A×B, grants, `set_manual_playtime`, reversão de fusão, defaults).
- Vitest: busca, formulário de cadastro manual, filtros, ações de status (incluindo motivo de pausa e confirmação de DROPPED), jogo principal, tempo de jogo.
- Playwright: adicionar jogo manual → aparece na biblioteca → marcar como principal → aparece no Início → pausar com "Aguardando grupo" → concluir.
- **Prints** novos em `docs/relatorios/img/` (desktop e mobile): biblioteca (grade e lista), adicionar jogo, página do jogo, Início com missão atual, tempo de jogo.

## Ao terminar cada etapa

Resumo curto: link do PR, o que entrou e status do CI.

## Ao terminar a fase

Escreva `docs/relatorios/FASE-4.md` (com prints), marque a Fase 4 no roadmap, PR e merge. Depois **pare**.
