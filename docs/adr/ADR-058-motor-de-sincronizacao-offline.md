# ADR-058 — Motor de sincronização offline (Dexie, fila, estados, backoff, pull)

- **Status:** APROVADA
- **Data:** 2026-12-15
- **Decisão de origem:** Fase 10 (escopo em `docs/PROMPT-FASE-10.md`; detalhes técnicos dentro do escopo autorizado)
- **Relacionadas:** ADR-020, ADR-029, ADR-030, ADR-038, ADR-052, doc 04 §2.2, doc 09

## Contexto

A ADR-029 define offline seletivo: só a jornada é offline-first; social, conta, integrações e IGDB são online; XP, medalhas e estatísticas são somente leitura com cache. O schema já carrega `row_version`, `server_seq`, `deleted_at` e UUID v7 do cliente. O servidor continua sendo a autoridade (doc 09). Falta o motor do cliente e as garantias de idempotência e conflito no servidor.

## Decisão

1. **Dexie, um banco por usuário** (`bdg-offline-<user_id>`). Nunca guarda tokens ou segredos. Tabelas: `outbox` (fila de mutações), `reads` (último resultado das leituras da jornada, para abrir sem rede), `mirror` (linhas do próprio usuário trazidas pelo pull, com `row_version` e `server_seq`), `blobs` (arquivos de capturas aguardando envio) e `meta` (cursor, última sincronização). Dados de terceiros (feed, perfis, amigos) **nunca** entram no IndexedDB. Logout e troca de conta limpam o Dexie do usuário que sai e o cache do TanStack Query.
2. **A fila é uma decoração das portas existentes**, na raiz de composição (ADR-036). A UI e as regras de domínio não mudam: online, a escrita vai direto pela porta (erros de validação aparecem na hora). A escrita **entra na fila** quando (a) está offline, (b) a chamada falha por rede ou (c) já há mutações pendentes (a ordem de envio é a ordem de gravação). Quem enfileira recebe sucesso otimista ("Salvo neste aparelho — será enviado quando a conexão voltar") e a leitura seguinte devolve o último resultado em cache **com as pendências sobrepostas**.
3. **Estados:** `PENDING → SYNCING → SYNCED` (removida da fila), `RETRYING` (falha de rede ou 5xx, com backoff exponencial de 2 s a 5 min, com jitter, no máximo 8 tentativas), `FAILED` (rejeição do servidor ou tentativas esgotadas; visível, com "tentar de novo" e "descartar") e `CONFLICT` (decisão do usuário). Nunca há loop infinito: tentativas esgotadas viram `FAILED`.
4. **Ordem e dependência:** o envio é sequencial, por ordem de gravação. Uma entrada em `FAILED` ou `CONFLICT` **segura** as seguintes da mesma entidade (`entity_key`), que esperam a decisão; as de outras entidades seguem. A ordem de concorrência no servidor vem do `server_seq`, nunca do relógio do cliente.
5. **Idempotência é do servidor.** Toda escrita reenviada leva o UUID v7 gerado no cliente. As RPCs de escrita da jornada foram auditadas (migration `20261104090000_sync_offline.sql`, pgTAP `300_sync_idempotencia`): chamar duas vezes devolve o mesmo resultado e **não** repete linha, evento, XP, atividade nem medalha. Escritas diretas em tabela (INSERT com o mesmo `id`) tratam `23505` do próprio usuário como "já aplicado".
6. **Conflitos (doc 09):**
   - eventos (sessões, momentos, conclusões, eventos de status): união por inserção idempotente; tombstone vence edição;
   - mutáveis: o envio leva a **versão base** (`row_version` e os valores base dos campos). Com a versão atual, tudo é aplicado. Com versão desatualizada, a mescla é **campo a campo**: campo que o servidor não mudou desde a base é aplicado; campo **declarado** (status, avaliação, modo de acompanhamento, progresso, resenha) mudado nos dois lados e com valores diferentes devolve `CONFLICT` e **nada é aplicado**; o usuário vê as duas versões e escolhe;
   - visibilidade: a mais restritiva vence, automaticamente, e a UI avisa;
   - nada é decidido em silêncio, e não há "última escrita vence" global.
7. **Pull incremental agregado:** uma RPC `sync_pull(p_cursor, p_limit)` devolve, em ordem de `server_seq`, as linhas **do próprio usuário** (`user_id = auth.uid()` e RLS) das entidades offline-first, **incluindo tombstones**, paginadas por cursor; na primeira página traz também nível, XP e medalhas, só para leitura. Uma RPC agregada (e não uma por entidade) porque o cursor é único e global (`server_seq` vem de uma sequência), o que dá um só cursor no cliente, uma só ida à rede e ordem consistente entre entidades. O pull alimenta o `mirror` (base de versões para conflito e remoção local de tombstones) e invalida as leituras; ele não substitui as leituras das telas, que seguem as portas existentes (junções de catálogo, visibilidade e capas ficam no servidor).
8. **Cronômetro de sessão (ADR-052) continua só online**, por decisão do dono. Offline, "Iniciar sessão" fica desabilitado ("Sem conexão — registre a sessão manualmente"). Marcar amigo cadastrado numa conclusão é social e exige conexão; participante por nome é offline.
9. **XP, nível, medalhas e estatísticas** nunca são recalculados no cliente. Offline mostram o último resultado, com a data do dado e a marca "pendente" para o que ainda não foi enviado.
10. **Prefetch:** com sessão e conexão, o app guarda no Dexie a biblioteca e os detalhes e a jornada dos jogos mais recentes, para abrir sem rede.

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Reescrever as telas para ler só do Dexie (espelho completo, inclusive catálogo) | duplica no cliente as regras de leitura e visibilidade; risco de divergir do servidor |
| Fila no banco (`sync_queue`) | a fila é do cliente (doc 09); o servidor só precisa ser idempotente |
| "Última escrita vence" | proibido pelo doc 09 para campos declarados |
| Workbox/Background Sync | escopo do service worker é só o app shell (ADR-059); o envio roda com o app aberto |

## Consequências

- A jornada abre offline só para o que já foi visto ou pré-carregado; o resto mostra aviso claro.
- Migration nova para o dono aplicar com `db push`: `20261104090000_sync_offline.sql` (RPCs `sync_pull`, `sync_set_status`, `sync_update_user_game` e ajustes de idempotência), com grants explícitos (ADR-038, emenda 9.2).
- Toda entidade nova offline-first declara no código a política de conflito (regra permanente do doc 09).
