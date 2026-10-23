# Fase 9 — Social

As Fases 8 e 8.5 foram revisadas e **aprovadas** (relatórios `FASE-8.md` e `FASE-8.5.md`; ADR-050 a ADR-054 aprovadas). Você está autorizado a executar a **Fase 9** do `docs/13-ROADMAP.md`, e somente ela, conforme o doc 10, o doc 04 §11 e as ADRs 001, 014, 018 e 035.

O social é **complementar**. O app continua completo para quem nunca adicionar um amigo, e nada social pode dominar a arquitetura (CLAUDE.md).

## Autorização e economia de uso

São as mesmas regras das fases anteriores:

- Diante de uma dúvida técnica, escolha a opção mais segura e alinhada às ADRs, registre-a e siga, **sem** o diálogo de perguntas.
- Pare só nestes casos:
  - uma decisão de produto real;
  - CI vermelho que você não consiga corrigir;
  - uma ação manual do dono.
- Faça edições pontuais, com commit e push a cada parte estável.
- Migrations novas têm carimbo **maior que o da última** existente, e a checagem do CI vale.
- Relatórios e roadmap usam a data real.

## Decisões do dono já tomadas para esta fase

1. **Observações da conclusão viram privadas.** Antes de existir amizade, `game_completions.notes` sai da tabela legível por terceiros:
   - vai para uma tabela própria do dono (`completion_notes`, 1:1 com a conclusão, CASCADE, só o dono lê e escreve);
   - os dados existentes são migrados e a coluna é removida;
   - tudo fica coberto por export, exclusão de conta, lixeira, `personal_data_registry`, `save_completion`, Hall, detalhe e o aviso do formulário, que passa a dizer "só você vê as observações";
   - nota e duração continuam com a conclusão, visíveis para quem pode vê-la (o aviso continua dizendo isso).
   Registre na **ADR-055**, que emenda a decisão do doc 04 sobre `notes`.
2. **Sem atividades retroativas.** O feed começa na migration desta fase. Conclusões, níveis e medalhas anteriores **não** viram atividades, para não inundar o feed dos amigos. O perfil e o Hall continuam mostrando o histórico.
3. **Social não gera XP.** Pedidos, aceites, reações e comentários não geram XP (antifarm, ADR-028). A medalha **Anfitrião** é ativada com o critério "amizades aceitas que você iniciou", com limiares baixos na ADR-051 (emenda).
4. **Notificações só dentro do app:** um contador de pedidos pendentes e de reações e comentários novos. Sem e-mail, push ou tempo real. TanStack Query com refetch é suficiente.

## Ajustes vindos da revisão das Fases 8 e 8.5 (fazer na 9A)

1. **Início sem repetição.** "Missão atual", "Também em andamento" e "Continuar jogando" mostram os mesmos jogos, e "Registrar sessão" aparece ao lado de "Iniciar sessão".
   - Unifique: o jogo principal em destaque, e os demais em andamento só na faixa "Continuar jogando", sem repetir o principal.
   - Uma ação principal por card: "Iniciar sessão", ou "Encerrar sessão" se for o ativo. "Registrar sessão" (lançar à mão) fica como ação secundária discreta.
   - Atualize os testes e os prints.
2. **Vitrine sem tier repetido.** Na escolha da vitrine e na página Medalhas, mostre só o **maior tier** obtido de cada medalha. Os menores ficam no histórico da medalha.

## Etapas (uma branch e um PR por etapa; merge squash só com CI verde)

### 9A — Amizades (`feat/amizades`)

Registre a **ADR-055** (observações) e a **ADR-056** (amizades, bloqueio e limites).

**Banco:**
- `friendships` conforme o doc 04 §11:
  - par não ordenado único;
  - estados `PENDING`, `ACCEPTED`, `DECLINED` e `BLOCKED`;
  - escrita só por RPC: `request_friendship(username)`, `respond_friendship(id, accept)`, `cancel_request`, `remove_friend`, `block_user` e `unblock_user`.
- **Rate limit** de pedidos por usuário e por dia. Use a mesma técnica dos eventos de cota do catálogo.
- Recusar não avisa quem pediu. Para ele, o pedido continua "pendente" até expirar ou ser cancelado. Defina o prazo na ADR.
- **`private.are_friends`** deixa de ser o esboço e passa a responder pela amizade aceita. A partir daqui, a visibilidade `FRIENDS` vale em tudo o que já existe.
- **Bloqueio vale nos dois sentidos:**
  - impede pedidos, marcações, reações e comentários;
  - um não vê o conteúdo `FRIENDS` do outro;
  - bloquear desfaz a amizade.
- Bloquear **não revela** ao bloqueado que ele foi bloqueado. Para ele, o perfil se comporta como o de um não amigo.

**Matriz pgTAP de visibilidade** em um arquivo novo:
- quem vê: dono, amigo, não amigo autenticado, bloqueado e anônimo;
- em cada valor de visibilidade: `PRIVATE`, `FRIENDS` e `PUBLIC`;
- em todas as superfícies existentes:
  - perfil e seções;
  - biblioteca;
  - jogos;
  - conclusões;
  - momentos e capturas;
  - listas;
  - wishlist;
  - estatísticas públicas;
  - medalhas e vitrine;
  - Hall público.

Confira também, nessa matriz, que as compras e as observações da conclusão **nunca** aparecem para ninguém além do dono.

**Tela "Amigos":**
- buscar por nome de usuário, usando o cartão mínimo do perfil;
- pedidos recebidos e enviados;
- lista de amigos;
- remover e bloquear;
- bloqueados, com desbloquear;
- contador de pendentes no menu.

**Perfil público, vindo da Fase 7:**
- seção Biblioteca;
- "Ver tudo" do Hall;
- botão "Adicionar amigo" no perfil de outra pessoa.

**Ajustes 1 e 2** acima.

### 9B — Participantes cadastrados (`feat/participantes-amigos`)

- `completion_participants` passa a aceitar `kind = USER`. Só é possível marcar um amigo com amizade aceita e sem bloqueio.
- A marcação nasce **pendente**. O amigo aceita ou recusa, e só aceita aparece para terceiros. Enquanto isso, o dono vê "aguardando".
- **O aceite não copia nada** (ADR-014). Ele oferece "Registrar minha própria conclusão", que abre o formulário do amigo já preenchido com o jogo, a data e o modo, e o amigo confirma.
- **Desfazer amizade ou bloquear:**
  - as marcações existentes viram nome solto (`GUEST`) com o nome de exibição da época;
  - o histórico do dono não perde a pessoa;
  - o ex-amigo deixa de estar vinculado.
- Os participantes por nome (`GUEST`) continuam funcionando como hoje.

### 9C — Feed, reações e comentários (`feat/feed`)

Registre a **ADR-057** (geração, visibilidade e reclassificação das atividades).

**`activities` e `feed_preferences`** (doc 04 §11):
- As atividades são geradas por triggers nas fontes, com idempotência por fonte (`UNIQUE(user_id, type, source_id)`) e `aggregate_key` para `GAME_ACHIEVEMENTS_DAILY` (por jogo e dia local).
- Os tipos ligados por padrão seguem a ADR-035. Fonte importada **não** gera atividade em massa.
- **Visibilidade herdada da fonte, efetiva = a mais restritiva da cadeia:**
  - rebaixar a fonte, ou o jogo, ou a biblioteca, ou as seções do perfil, reclassifica a atividade;
  - fonte na lixeira esconde a atividade, e restaurar mostra de novo;
  - prefira calcular a visibilidade na leitura pela RLS a copiar valores. Se copiar, prove a reclassificação nos testes.
- **Payload** só com ids e contagens (ADR-035 §6). Nunca observações, notas privadas, preços ou compras.
- **Desligar um tipo** em `feed_preferences` vale para as próximas atividades. Na ADR, diga se esconde ou não as que já existem; a recomendação é esconder.

**Onboarding:**
- nova etapa de feed, em que o usuário confirma ou desliga cada tipo, com uma explicação curta de que gerar atividade não é publicar;
- quem já passou pelo onboarding vê essa etapa **uma vez**, como aviso no Início;
- a mesma escolha fica em Configurações.

**Tela "Feed":**
- cards no estilo da referência (doc 16): capa, o que aconteceu, contexto (plataforma, modo, tier, nível) e data;
- só amigos e você, em ordem cronológica e paginado;
- filtro "só eu / amigos".

**Interações:**
- reações (`LIKE`) e comentários em texto puro (≤ 1000), com rate limit;
- o autor apaga o próprio comentário, e o dono da atividade apaga qualquer comentário nela;
- bloqueio impede interagir;
- comentários de quem exclui a conta são apagados.

**Contador de novidades** (reações e comentários nas suas atividades) no menu, sem tempo real.

## Testes

**pgTAP:**
- a matriz de visibilidade da 9A;
- amizade: pedido duplicado, autoamizade, rate limit, recusa silenciosa, bloqueio nos dois sentidos, `are_friends`;
- observações privadas: migração, export, nenhum terceiro lê;
- participante `USER`: só amigo, aceite, desfazer vira `GUEST`, bloqueio;
- atividades:
  - idempotência;
  - agrupamento diário;
  - importação sem atividade;
  - reclassificação ao rebaixar cada elo da cadeia;
  - lixeira;
  - preferências;
  - payload sem conteúdo privado;
- reações e comentários: só quem vê a atividade interage, rate limit, bloqueio, exclusão de conta;
- Anfitrião;
- social sem XP;
- grants (`002`) e registro de dados pessoais atualizados.

**Vitest:**
- telas de Amigos, Feed e onboarding do feed;
- marcação de amigo pendente e aceita;
- Início unificado;
- vitrine só com o maior tier;
- aviso de observações privadas.

**Playwright** com dois usuários:
- A pede amizade a B, e B aceita;
- A conclui um jogo com B marcado;
- B aceita a marcação e registra a própria conclusão;
- a atividade de A aparece no feed de B, que reage e comenta;
- A rebaixa a conclusão para "Só eu" e a atividade some para B;
- A bloqueia B, e B não interage mais.

**Prints** (desktop e mobile), com o demo fiel ao dono (doc 15/17) e um segundo usuário de exemplo **claramente fictício** como amigo:
- Amigos;
- perfil de outro com "Adicionar amigo";
- Feed com reações e comentários;
- onboarding do feed;
- conclusão com amigo marcado;
- Início unificado.

## Ao terminar cada etapa

Resumo curto: link do PR, o que entrou e status do CI.

## Ao terminar a fase

1. Escreva `docs/relatorios/FASE-9.md`, com prints.
2. Marque a Fase 9 no roadmap com a data real.
3. Abra o PR e faça o merge.

Depois **pare**.
