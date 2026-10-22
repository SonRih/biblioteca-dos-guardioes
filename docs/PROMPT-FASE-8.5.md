# Fase 8.5 — Jornada viva

Ideias aprovadas pelo dono a partir da referência Chrono (`docs/20-REFERENCIA-CHRONO.md`). Só comece depois da Fase 8 com merge e CI verde. Você está autorizado a executar a **Fase 8.5**, e somente ela.

## Autorização e economia de uso

São as mesmas regras das fases anteriores:

- Diante de uma dúvida técnica, escolha a opção mais segura e alinhada às ADRs, registre-a e siga, **sem** o diálogo de perguntas.
- Pare só nestes casos:
  - uma decisão de produto real;
  - CI vermelho que você não consiga corrigir;
  - uma ação manual do dono.
- Faça edições pontuais, com commit e push a cada parte estável.
- Migrations novas têm carimbo **maior que o da última** existente, e a checagem do CI vale.

## Etapas (uma branch e um PR por etapa; merge squash só com CI verde)

### 8.5A — Cronômetro de sessão (`feat/cronometro`)

Registre a **ADR-052** antes do código.

**Estado no servidor:**
- `active_sessions`: no máximo uma por usuário, com `user_game_id`, `started_at` gravado **pelo servidor** e plataforma opcional.
- Só o dono lê a própria sessão ativa. Escrita só por RPC.
- A sessão sobrevive a recarregar a página, a outra aba e a outro dispositivo.

**RPCs:**
- `start_session(user_game_id, platform?)`:
  - se já houver uma sessão ativa, retorna erro claro;
  - a UI então oferece encerrar a atual ou trocar de jogo.
- `stop_session(note?)`:
  - calcula a duração no servidor (`now() - started_at`);
  - cria a `game_session` pelo mesmo caminho das sessões manuais, com `origin MANUAL`, `local_date` e `tz` do usuário, e XP pela regra de sessão da Fase 8;
  - abaixo da duração mínima, descarta com um aviso;
  - acima de um teto (por exemplo 12 h), pede confirmação ou ajuste antes de gravar, para o caso de quem esqueceu o cronômetro ligado.
- `cancel_session()`: descarta sem registrar.

**Regras:**
- O status **não** muda sozinho.
- Se o jogo não está `PLAYING`, a UI só **sugere** "Marcar como Jogando?".

**UI:**
- Botão "Iniciar sessão" na página do jogo e no card da biblioteca.
- Cartão **"Sessão atual"** no Início: capa, tempo correndo, sessão nº, tempo total no jogo e "Encerrar sessão".
- **Widget flutuante** discreto nas outras telas, com tempo e encerrar.
- Ao encerrar, aviso "Sessão de X registrada: 1 h 12 min", com link para o histórico.
- O relógio exibido é calculado a partir de `started_at`, nunca contado só no cliente.

### 8.5B — Continuar jogando (`feat/continuar-jogando`)

- No Início, uma faixa **"Continuar jogando"** com os jogos `PLAYING`, ordenados pela última sessão (ou, sem sessão, pela última mudança de status), com o botão "Iniciar sessão".
- No estilo crônica do Início (ajuste 2.2 da aprovação D1–D21): capas em destaque, sem cards de KPI genéricos.
- Estado vazio amigável, que sugere escolher o próximo jogo do backlog.

### 8.5C — Compras e custo por hora (`feat/custo-por-hora`)

Registre a **ADR-053** antes do código.

**Domínio.** O preço pago é da cópia, não do jogo. Crie `game_purchases`:
- `user_game_id` → **CASCADE**;
- plataforma ou loja;
- `amount numeric(10,2)`, que pode ser 0 (grátis ou brinde);
- moeda (BRL por padrão);
- data parcial com precisão;
- `origin`;
- nota curta;
- colunas de sync e lixeira.

Um jogo pode ter várias compras, por exemplo Steam e Epic (doc 04, R2).

**Privacidade:**
- Valores pagos são **dados privados do dono**: sem leitura por terceiros nem por anônimo.
- Nada de preço no perfil público.
- Entra no `personal_data_registry`.

**Wishlist:**
- O "Comprei" da wishlist passa a criar a compra a partir de `paid_amount`.
- Migre os `paid_amount` já existentes em compras, de forma idempotente.

**UI:**
- Seção "Compras" na página do jogo: adicionar, editar e remover.
- Na biblioteca, o filtro "Sem preço informado".

**Estatística** (doc 18, com novas regras numeradas e RPC própria):
- custo por hora do jogo = soma das compras ÷ horas totais (soma das fontes incluídas). Só aparece quando houver as duas coisas;
- jogos com custo 0 aparecem como "grátis", fora da média;
- abaixo de 1 h, mostre "pouco tempo jogado", nunca um R$/h absurdo;
- gasto por ano, pela data da compra com precisão (as mesmas regras de período);
- custo médio por hora;
- ranking "valeram cada centavo" (menor R$/h) e "ainda não se pagaram" (maior R$/h).

Na página do jogo, o card mostra: "Você pagou R$ 49,90 · 37 h · R$ 1,35/h".

**XP:** compras não geram XP.

## Testes

**pgTAP:**
- só uma sessão ativa;
- duração calculada no servidor;
- `stop` idempotente;
- cancelar não registra;
- outro usuário e anônimo não leem sessão ativa nem compras;
- XP da sessão pelo ledger;
- migração de `paid_amount` idempotente;
- RPC de custo por hora com os casos de grátis, menos de 1 h, várias lojas e período parcial;
- grants (`002`) e registro de dados pessoais atualizados.

**Vitest:**
- relógio a partir de `started_at`;
- widget;
- sugestão de "Marcar como Jogando";
- faixa Continuar jogando;
- formatação de R$/h;
- estados vazios.

**Playwright:**
- iniciar sessão → recarregar a página → o tempo continua → encerrar → a sessão aparece no histórico e o XP sobe;
- "Comprei" com preço → página do jogo mostra o R$/h → Estatísticas mostram o ranking.

**Prints** (desktop e mobile), com o demo fiel ao dono (doc 15/17):
- Início com Sessão atual e Continuar jogando;
- widget flutuante;
- página do jogo com Compras e R$/h;
- Estatísticas com custo por hora.

## Ao terminar cada etapa

Resumo curto: link do PR, o que entrou e status do CI.

## Ao terminar a fase

1. Escreva `docs/relatorios/FASE-8.5.md`, com prints.
2. Marque a Fase 8.5 no roadmap com a data real.
3. Abra o PR e faça o merge.

Depois **pare**.
