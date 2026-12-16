# Fase 11 — Uso diário

A Fase 10 foi revisada e **aprovada**. O staging está no ar em `https://biblioteca-dos-guardioes.vercel.app`, com login por e-mail e Google, SMTP e templates em português.

**Leia primeiro o doc 17 §0 (atualização de 16/12/2026).** O dono revisou a direção: a Biblioteca é a ferramenta pessoal dele, que ele usa todo dia. **Nada do que existe é removido nem desligado.** XP, medalhas, amigos, feed e coleções continuam funcionando; muda só o destaque.

Você está autorizado a executar a **Fase 11** do `docs/13-ROADMAP.md`, e somente ela.

## Autorização e economia de uso

São as mesmas regras das fases anteriores:

- Diante de uma dúvida técnica, escolha a opção mais segura e alinhada às ADRs, registre-a e siga, sem o diálogo de perguntas.
- Faça edições pontuais, com commit e push a cada parte estável.
- **Migrations:**
  - carimbo **maior que o da última** (`20261104090000`);
  - grants explícitos (ADR-038);
  - o dono faz o `db push`.
- Relatórios e roadmap usam a data real.
- Nada contra a nuvem.

## Etapas (uma branch e um PR por etapa; merge squash só com CI verde)

### 11A — Menu enxuto e "Zerados" (`feat/menu-enxuto`)

**Menu principal** (desktop e mobile), nesta ordem:
1. **Início**
2. **Biblioteca**
3. **Zerados**
4. **Estatísticas**
5. **Wishlist**

**O resto continua acessível**, num menu **"Mais"** ou no menu do avatar, sem perder rota nem funcionalidade:
- Coleções;
- Amigos, com o contador de pendências visível no "Mais" e no avatar;
- Feed, com o contador de novidades;
- Perfil, com medalhas e progresso;
- Configurações.

**"Hall da Fama" passa a se chamar "Zerados"** em toda a interface:
- menu, títulos, links "Ver Hall da Fama", perfil público e textos;
- rota nova `/zerados`, com a antiga **redirecionando** para ela (links antigos não quebram);
- os nomes internos de código podem ficar como estão, se renomear custar caro.

**Coleções:** hoje são listas manuais. Deixe isso claro no texto da tela: "Listas que você monta — por exemplo, uma franquia ou jogos para jogar com a squad". Agrupar franquias automaticamente pelo IGDB fica registrado como ideia futura no roadmap; não é desta fase.

**Prints e testes atualizados.**

### 11B — Sessões com pausa (`feat/sessao-pausa`)

Registre a **ADR-060**, emenda da ADR-052. O cronômetro continua **com estado no servidor** e só online.

**Estados:** `RUNNING` e `PAUSED` na sessão ativa. Novas RPCs:
- `pause_session()` e `resume_session()`, idempotentes;
- `stop_session(...)`, que passa a aceitar um ajuste opcional.

**Duração:** tempo acumulado dos trechos em `RUNNING`, sempre calculado no servidor. Pausar e retomar quantas vezes quiser. Tempo pausado não conta.

**"Esqueci o jogo aberto":**
- ao encerrar, o dono pode informar **"parei de jogar às HH:MM"**;
- o servidor valida que a hora está entre o último retomar e agora;
- só o tempo jogado até ali conta;
- o mesmo ajuste vale para a sessão encerrada logo depois: editar o fim de uma sessão já registrada continua possível, com as mesmas validações.

**Lembrete gentil:** se a sessão estiver em `RUNNING` há mais de **3 h** (valor configurável em Configurações), ao abrir o app aparece "Ainda jogando X? Pausar · Encerrar · Ajustar fim". O teto de 12 h com confirmação continua.

**UI:**
- botões **Pausar/Retomar** e **Encerrar** no cartão "Sessão atual" do Início, no widget flutuante e na página do jogo;
- o widget mostra claramente "Pausada";
- iniciar sessão em outro jogo com uma ativa continua oferecendo encerrar ou trocar.

**XP:** só ao encerrar, pela regra de sessão existente, com a duração jogada (sem as pausas). Pausar e retomar não geram XP.

**Testes:**
- **pgTAP:**
  - pausar e retomar várias vezes;
  - duração sem as pausas;
  - "parei às" fora do intervalo é recusado;
  - idempotência;
  - outro usuário não mexe na sessão;
  - grants e snapshot `002`.
- **Vitest:**
  - relógio parado em `PAUSED`;
  - widget;
  - lembrete de 3 h.
- **Playwright:** iniciar → pausar → recarregar a página (continua pausada) → retomar → encerrar com "parei às" → a sessão no histórico tem o tempo certo.

### 11C — Tempo real e "onde está meu jogo" (`feat/onde-esta`)

**Tempo real × tempo do save**, na página do jogo e na biblioteca:
- **"Tempo real"** é a soma das sessões;
- **"Tempo do save/loja"** é o total declarado ou importado;
- revise os rótulos que hoje dizem "Total declarado por você" / "Sessões registradas" para esses nomes, com uma linha explicando a diferença;
- as estatísticas continuam seguindo a regra do doc 18; não mude cálculo sem ADR.

**"Tenho esse jogo?":**
- um campo de busca no topo da Biblioteca que mostra, para cada resultado, as **lojas/plataformas onde ele está** (selos Steam, Epic, GOG, PlayStation…);
- se não tiver, mostra "Você não tem" com atalho para adicionar ou pôr na wishlist;
- na Biblioteca, filtro "por loja" e a contagem por loja.

**Aviso de repetido:**
- ao **adicionar à wishlist**, ao **registrar uma compra** ou ao **adicionar um jogo** que você **já tem** (mesmo jogo do catálogo, inclusive outra edição do mesmo jogo base, quando o vínculo existir), aparece "Você já tem este jogo na GOG"; o dono confirma se quiser mesmo assim;
- comprar em outra loja é permitido e vira outra plataforma do mesmo jogo, **sem duplicar o jogo**.

**Testes:** Vitest e um passo de Playwright (wishlist de um jogo que já está na biblioteca → aviso).

## Ao terminar cada etapa

Resumo curto: link do PR, o que entrou e status do CI.

## Ao terminar a fase

1. Escreva `docs/relatorios/FASE-11.md`, com prints em desktop e mobile, com o demo fiel ao dono:
   - menu;
   - Zerados;
   - sessão pausada;
   - lembrete;
   - "parei às";
   - "Tenho esse jogo?";
   - aviso de repetido.
2. Liste as migrations para o `db push` do dono.
3. Marque a Fase 11 no roadmap com a data real.
4. Abra o PR e faça o merge.

Depois **pare**.
