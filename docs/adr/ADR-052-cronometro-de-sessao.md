# ADR-052 — Cronômetro de sessão com estado no servidor

- **Status:** APROVADA
- **Data:** 2026-10-22
- **Decisão de origem:** Fase 8.5, Etapa 8.5A (ideia aprovada pelo dono a partir do doc 20; detalhes técnicos dentro do escopo autorizado)
- **Relacionadas:** ADR-012 (status declarado), ADR-016, ADR-020, ADR-050 (XP da sessão), doc 04 §6 (`game_sessions`), doc 20

## Contexto

Hoje as sessões só são lançadas à mão, com a duração digitada. O dono quer iniciar e encerrar uma sessão, com o relógio visível em qualquer tela. O relógio precisa sobreviver a recarregar a página, a outra aba e a outro dispositivo, e nunca deve mudar o status do jogo sozinho.

## Decisão

1. **`active_sessions`**: no máximo uma por usuário.
   - Colunas: `user_id` PK → `profiles` **CASCADE**; `id` (UUID v7 do cliente, que será o id da `game_session`); `user_game_id` → `user_games` **CASCADE**; `platform_id` → `platforms` **SET NULL**; `started_at` (gravado **pelo servidor**, `now()`); `created_at`.
   - Não leva as colunas de sincronização [S]. É estado efêmero, que vira `game_session` ao encerrar. Na Fase Offline, o relógio offline será outra decisão.
   - Só o dono lê a própria linha. O cliente não tem INSERT, UPDATE nem DELETE: tudo passa pelas RPCs.
2. **`start_session(id, user_game_id, platform?)`**:
   - o jogo precisa ser do usuário e estar fora da lixeira;
   - já existindo uma sessão ativa: com o mesmo `id`, devolve a mesma (idempotente); com outro, falha com `P0001` e `hint = 'session_active'`. A tela então oferece encerrar a atual e começar a nova, ou trocar o jogo da atual;
   - `switch_session_game(user_game_id)` troca o jogo da sessão atual e mantém o `started_at` (para quem iniciou no jogo errado).
3. **`stop_session(id, note?, confirm_long = false, duration?)`** devolve `{status, session_id, duration_seconds}`:
   - a duração é calculada no servidor (`now() − started_at`), em segundos inteiros;
   - **abaixo de 1 min** (`TOO_SHORT`): descarta a sessão ativa, e a tela avisa que nada foi registrado;
   - **acima de 12 h sem confirmação** (`NEEDS_CONFIRMATION`): nada é gravado e a sessão continua ativa. A tela pergunta se foi isso mesmo ou pede a duração real, para o caso de quem esqueceu o cronômetro ligado;
   - com `confirm_long`, a duração informada só pode **diminuir** a calculada (nunca aumentar), com no mínimo 1 min. O teto é o de `game_sessions` (24 h);
   - `SAVED`: cria a `game_session` com `id` = id da sessão ativa, `origin = MANUAL`, `source = MANUAL`, `started_at`, `ended_at`, `local_date` e `tz` do usuário no início da sessão, plataforma e nota. É o mesmo INSERT das sessões manuais, então o XP vem pela regra `SESSION_LOGGED` (ADR-050), com a mesma duração mínima e o mesmo teto;
   - **idempotente:** repetir `stop` com o mesmo id, depois de gravado, devolve `SAVED` com a sessão já criada.
4. **`cancel_session()`** descarta a sessão ativa sem registrar nada. Repetir não faz nada.
5. **Jogo na lixeira** leva junto a sessão ativa dele, que é descartada (trigger). Restaurar o jogo não reativa o cronômetro.
6. **Status não muda.** Nenhuma RPC do cronômetro toca em `status`. Se o jogo não está `PLAYING`, a tela só **sugere** "Marcar como Jogando?", e a mudança é a `set_status` de sempre, pela escolha do usuário.
7. **Relógio:**
   - `current_session()` devolve a sessão ativa com `server_now`, o número da sessão (sessões do jogo + 1) e o título do jogo;
   - a tela calcula o tempo como `agora + (server_now − hora local da resposta) − started_at`. A diferença entre os relógios fica corrigida e nada é contado só no cliente;
   - a consulta é relida ao voltar à aba e a cada minuto, de modo que outra aba ou outro dispositivo veem o encerramento.

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Cronômetro só no cliente (localStorage) | some ao trocar de dispositivo; a duração dependeria do relógio do aparelho |
| `started_at` enviado pelo cliente | permitiria inventar horas |
| Gravar `game_session` aberta (`ended_at` nulo) | quebraria o CHECK e as estatísticas, que somam sessões fechadas |
| Marcar `PLAYING` ao iniciar | status é declarado (ADR-012) |

## Consequências

- `active_sessions` entra no registro de dados pessoais (CASCADE de `profiles`).
- O snapshot de grants ganha só a leitura do dono.
- O teto de XP de sessão vale igual para as sessões cronometradas.
