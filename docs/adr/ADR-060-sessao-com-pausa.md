# ADR-060 — Sessão com pausa e "parei às" (emenda da ADR-052)

- **Status:** APROVADA
- **Data:** 2026-12-16
- **Decisão de origem:** Fase 11, Etapa 11B (direção do doc 17 §0; escopo em `docs/PROMPT-FASE-11.md`)
- **Relacionadas:** ADR-012 (status declarado), ADR-020, ADR-050 (XP da sessão), ADR-052 (cronômetro)

## Contexto

O dono costuma deixar o jogo aberto e sair; o tempo do save não é o tempo jogado. O cronômetro da ADR-052 só tinha iniciar e encerrar, e a única correção era diminuir a duração à mão. Faltam **pausar e retomar** e um jeito rápido de dizer "parei às 22:10".

## Decisão

1. **Estado no servidor, só online.** `active_sessions` ganha:
   - `state` (`RUNNING` | `PAUSED`);
   - `accumulated_seconds` — segundos jogados nos trechos já fechados;
   - `resumed_at` — início do trecho atual (último iniciar/retomar);
   - `paused_at` — só em `PAUSED` (CHECK de consistência).
   O cliente continua sem escrita direta. `started_at` segue sendo o início da sessão.
2. **Duração jogada** = `accumulated_seconds` + (em `RUNNING`) `agora − resumed_at`, sempre calculada no servidor, em segundos inteiros (cada trecho é arredondado para baixo: a perda é menor que 1 s por pausa). Tempo pausado não conta. Pausar e retomar quantas vezes quiser.
3. **RPCs novas, idempotentes:** `pause_session()` e `resume_session()` devolvem a linha atual; repetir não muda nada; sem sessão, `P0002`. `start_session` grava `resumed_at = started_at`.
4. **`stop_session(id, note?, confirm_long?, duration?, stopped_at?)`** (a assinatura antiga foi substituída; não há sobrecarga):
   - em `PAUSED` encerra com o acumulado; `stopped_at` é recusado (`22023`, `stopped_at_paused`) — o tempo já parou;
   - em `RUNNING`, `stopped_at` ("parei de jogar às") precisa estar entre `resumed_at` e agora (`22023`, `stopped_at_out_of_range`); o tempo jogado é contado só até ali e o `ended_at` da sessão é essa hora;
   - com `stopped_at`, uma sessão que ficaria com menos de 1 min **não é descartada em silêncio**: o servidor recusa (`stopped_at_too_early`) e a sessão continua ativa;
   - sem `stopped_at`, o comportamento da ADR-052 vale sobre o tempo jogado: < 1 min descarta (`TOO_SHORT`), > 12 h pede confirmação (`NEEDS_CONFIRMATION`), e o ajuste de duração só diminui;
   - `game_sessions.started_at` = início da sessão, `ended_at` = momento do encerramento (ou a hora informada), `duration_seconds` = só o tempo jogado. A constraint existente (`ended_at >= started_at`) continua valendo; pausas deixam o intervalo maior que a duração.
5. **XP só ao encerrar**, pela regra `SESSION_LOGGED` (ADR-050), com a duração jogada. Pausar e retomar não geram XP nem eventos.
6. **Lembrete gentil** ("Ainda jogando X? Pausar · Encerrar · Ajustar fim"): ao abrir o app, se a sessão está em `RUNNING` há mais de N horas **seguidas** (trecho atual), com N = 3 por padrão. Nada é feito sozinho. O limite é uma **preferência de tela deste aparelho** (`localStorage` por usuário, 1 a 8 h, em Configurações): não é dado da jornada, não entra na sincronização offline e não exige coluna nova em `user_settings`. O teto de 12 h com confirmação continua.
7. **Corrigir uma sessão já registrada:** continua pela edição de sessão existente (data, duração, plataforma, nota), que valida a duração (1 s a 24 h). Não há RPC nova para isso: o `ended_at` de sessões registradas não é editado à parte.
8. **"Parei às" no cliente:** a hora HH:MM é interpretada no relógio do aparelho como o instante mais recente com aquela hora que não esteja no futuro (cobre a virada da meia-noite). A tela valida antes; o servidor valida de novo.
9. **Status não muda.** Nenhuma destas RPCs toca em `status` (ADR-012).

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Registrar cada trecho como `game_session` própria | duplicaria sessões e XP; a jornada é uma sessão por vez de jogo |
| Tabela de trechos (`session_segments`) | detalhe que nenhuma estatística usa; o acumulado basta |
| Pausar automaticamente por inatividade | inferência proibida (ADR-012); o lembrete só pergunta |
| Limite do lembrete em `user_settings` | exigiria coluna, grants, mapeamento de sync; preferência de aparelho basta |
| RPC para editar o fim de sessão registrada | a edição de duração já cobre; evita código sem uso |

## Consequências

- Migration `20261105090000_sessao_pausa.sql` (colunas, `pause_session`, `resume_session`, nova `stop_session`, `start_session` e `current_session` atualizadas).
- Snapshot de grants (`002`) inalterado: o SELECT da tabela já era concedido; as funções novas são `authenticated` apenas (testado em `231_sessao_pausa.test.sql`).
- Tipos gerados atualizados.
