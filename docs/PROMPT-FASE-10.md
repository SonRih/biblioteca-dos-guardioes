# Fase 10 — Offline

O primeiro deploy (staging) está no ar e validado. O hotfix 9.2 entrou: grants explícitos para `service_role`, landing e callback. Você está autorizado a executar a **Fase 10** do `docs/13-ROADMAP.md`, e somente ela, conforme a **ADR-029**, o **doc 09**, a ADR-020 e o doc 04 §2.2.

O dono não vai acompanhar em tempo real. Trabalhe de forma autônoma até o fim da fase.

## Autorização e economia de uso

São as mesmas regras das fases anteriores:
- Diante de uma dúvida técnica, escolha a opção mais segura e alinhada às ADRs, registre-a e siga, **sem** o diálogo de perguntas.
- Pare só nestes casos: uma decisão de produto real; CI vermelho que você não consiga corrigir; uma ação manual do dono.
- Faça edições pontuais, com commit e push a cada parte estável.
- Migrations novas têm carimbo **maior que o da última** (`20261103090000`). Toda permissão é explícita (ADR-038, emenda 9.2): nada depende de padrão do ambiente.
- Relatórios e roadmap usam a data real.
- **Nada contra a nuvem.** O `db push` é do dono.

## Princípios desta fase (não negociáveis)

1. **Offline seletivo** (ADR-029):
   - só a jornada é offline-first;
   - social, conta, integrações e IGDB são online;
   - XP, medalhas e estatísticas são online, com o último resultado em cache para leitura.
2. **O servidor continua sendo a autoridade.**
   - A fila só reenvia intenções às mesmas RPCs, que precisam ser idempotentes pelo UUID gerado no cliente.
   - Reenviar uma mutação **nunca** duplica nada: linha, evento, XP, atividade ou medalha.
3. **Sem "última escrita vence" global.**
   - Cada entidade segue a política do doc 09.
   - Campos declarados (status, avaliação, modo) em conflito vão para o usuário decidir.
   - Na visibilidade, a mais restritiva vence.
4. **A ordem vem do `server_seq`**, nunca do relógio do cliente.
5. **Isolamento entre usuários no aparelho:**
   - o IndexedDB é por usuário (nome do banco derivado do id);
   - nunca guarda tokens nem segredos;
   - logout e troca de conta limpam o Dexie e o cache do TanStack Query;
   - com mutações pendentes, o logout avisa: "N alterações ainda não foram enviadas" e oferece "enviar agora" ou "sair e descartar";
   - dados de terceiros (feed, perfis de amigos) **não** vão para o IndexedDB.

## Etapas (uma branch e um PR por etapa; merge squash só com CI verde)

### 10A — Fundação (`feat/offline-fundacao`)

Registre as ADRs antes do código:
- **ADR-058**: motor de sincronização (Dexie, fila, estados, backoff, pull).
- **ADR-059**: service worker do app shell.
- Biblioteca nova é mudança de stack: a ADR justifica (Dexie já está na stack; para o service worker, avalie `vite-plugin-pwa`/Workbox contra um service worker próprio mínimo).

**Service worker só do app shell:**
- HTML, JS, CSS, fontes e ícones, para o app abrir sem internet;
- **nunca** guarda respostas da API do Supabase, das Edge Functions ou do Storage com autenticação;
- versão nova → aviso "Nova versão disponível — recarregar", nunca troca no meio de uma edição;
- `vercel.json`: `sw.js` com `Cache-Control: no-cache`;
- CSP com `worker-src 'self'`, atualizada nos dois lugares (cabeçalho e meta), com o teste de CSP ajustado;
- manifest e instalação ficam para a Fase 12.

**Dexie por usuário:**
- tabelas locais espelhando só as entidades offline-first do doc 09;
- uma tabela de **fila de mutações** com os estados `PENDING → SYNCING → SYNCED | RETRYING | FAILED`;
- backoff exponencial com teto; nunca loop infinito;
- `FAILED` visível, com "tentar de novo" e "descartar".

**Pull incremental:**
- uma RPC de leitura por cursor de `server_seq` (ex.: `sync_pull(p_cursor, p_limit)`), só do próprio usuário (RLS + `auth.uid()`), paginada, trazendo também os tombstones (`deleted_at`);
- traz junto, só para leitura: nível, XP e medalhas do próprio usuário;
- defina se é uma RPC por entidade ou uma agregada, e justifique na ADR.

**Push e auditoria das RPCs:**
- audite **todas** as RPCs de escrita da jornada: elas aceitam o id gerado no cliente e o `row_version` base? São idempotentes (mesma chamada duas vezes = mesmo resultado, sem efeito duplicado)?
- corrija em migration o que faltar, com pgTAP de idempotência **para cada uma**, incluindo XP, atividade do feed e avaliação de medalhas.

**Conexão:**
- detecção de online/offline;
- indicador discreto no cabeçalho: "Offline · 3 alterações pendentes" / "Sincronizando…" / "Tudo sincronizado".

**Ajuste do demo (doc 15/17):**
- o `seed:demo` não pode inventar conclusões para o dono. Remova a conclusão fictícia de Brawlhalla;
- para mostrar a amiga fictícia marcada, use o **replay real do Alan Wake em co-op**, que já existe, com a "Bruna (exemplo)" confirmada como participante;
- a conclusão dela também é fictícia e marcada como exemplo.

### 10B — Jornada offline (`feat/offline-jornada`)

Funcionam sem internet, gravando no Dexie e na fila, com a UI otimista e a mesma validação de domínio do online:
- **Biblioteca:**
  - mudar status, com `ON_HOLD` + `hold_reason` e o evento de status;
  - plataformas do jogo;
  - jogo principal;
  - notas privadas;
  - adicionar jogo **manual** ou de um item do catálogo **já em cache** (a busca no IGDB fica indisponível offline, com aviso claro).
- **Sessões manuais.**
- **Cronômetro (ADR-052):** decisão do dono, **continua só online**. Offline, o botão "Iniciar sessão" fica desabilitado, com "Sem conexão — registre a sessão manualmente". Se a conexão cair com um cronômetro rodando, ele continua no servidor, e o encerrar espera a volta da conexão.
- **Conclusões:** com data parcial, modo, nota, duração e observações privadas (`completion_notes`), e participantes **por nome**. Marcar amigo cadastrado é social, portanto online.
- **Momentos.**

**Conflitos (doc 09):**
- **eventos:** união com inserção idempotente; tombstone vence edição;
- **mutáveis:** mescla campo a campo por `row_version`;
- **status, avaliação ou modo** alterados nos dois lados geram um **conflito para o usuário**: uma tela/aviso "Este jogo mudou em outro aparelho", com as duas versões e a escolha. Nada é decidido em silêncio;
- **visibilidade:** a mais restritiva vence, automaticamente, e a UI avisa.

### 10C — Capturas, listas e wishlist (`feat/offline-capturas-listas`)

**Capturas:**
- o metadado entra na fila e o **arquivo** fica no IndexedDB até o upload;
- o upload é retomável quando a conexão volta;
- a linha só é confirmada depois do upload (doc 09);
- mostre o limite de espaço e o que fazer se o navegador negar armazenamento;
- os mesmos limites de tipo e tamanho do online, validados antes de enfileirar.

**Coleções**, itens de coleção e **wishlist** offline-first, com mescla campo a campo. O "Comprei" offline cria a compra na fila e adiciona o jogo, na ordem certa.

**Somente leitura em cache** (sem recalcular offline):
- XP, nível e medalhas aparecem com a marca "pendente" para o que ainda não foi sincronizado;
- a última versão das Estatísticas e do Resumo do ano, com a data "dados de 15/12, 21h".

### 10D — Experiência e prova (`feat/offline-experiencia`)

- **Tela "Sincronização"** em Configurações:
  - pendentes, falhas e conflitos abertos, com ações;
  - última sincronização;
  - botão "Sincronizar agora".
- **Textos claros**, nunca técnicos: "Salvo neste aparelho — será enviado quando a conexão voltar".
- **Exportação e exclusão de conta** exigem conexão e todas as pendências enviadas (ou descartadas com confirmação).
- **Atualize o `pnpm deploy:check`:** service worker sem cache de API; `sw.js` sem cache; CSP com `worker-src`.

## Testes

**pgTAP:**
- idempotência de cada RPC de escrita da jornada: mesma mutação duas vezes → um efeito, um XP, uma atividade;
- `row_version` desatualizado → resposta de conflito, não sobrescrita;
- `sync_pull`: só o próprio usuário, cursor, paginação e tombstones;
- usuário B nunca recebe nada de A;
- grants explícitos e snapshot `002` atualizados.

**Vitest:**
- fila: estados, backoff, teto, falha, tentar de novo, descartar;
- mescla por entidade e conflito de campo declarado;
- visibilidade: a mais restritiva vence;
- logout limpa tudo e avisa sobre pendências;
- troca de conta não vê dados da anterior;
- service worker sem rotas de API;
- indicador de conexão.

**Playwright**, com `context.setOffline`:
- ficar offline → mudar status, registrar sessão manual, concluir com participante por nome, criar momento, enviar captura → recarregar a página offline (o app abre pelo service worker e os dados locais aparecem) → voltar online → tudo sincroniza, sem duplicar XP;
- **dois contextos do mesmo usuário** mudam o status do mesmo jogo, um deles offline → ao reconectar aparece o conflito → o usuário escolhe;
- logout com pendências → aviso;
- outro usuário no mesmo navegador não vê nada do anterior.

**Prints** (desktop e mobile), com o demo fiel ao dono:
- indicador offline com pendências;
- tela Sincronização;
- conflito de status;
- captura aguardando envio;
- Estatísticas em cache com a data.

## Ao terminar cada etapa

Resumo curto: link do PR, o que entrou e status do CI.

## Ao terminar a fase

1. Escreva `docs/relatorios/FASE-10.md`, com prints, decisões e as migrations que o dono precisa aplicar com `db push`.
2. Atualize o doc 09 com o que foi construído.
3. Marque a Fase 10 no roadmap com a data real.
4. Abra o PR e faça o merge.

Depois **pare**.
