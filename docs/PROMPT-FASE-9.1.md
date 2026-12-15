# Fase 9.1 — Acabamento do social e preparação do primeiro deploy

A Fase 9 foi revisada e **aprovada** (relatório `docs/relatorios/FASE-9.md`; ADR-055 a ADR-057 aprovadas). Esta é uma fase **curta**: ajustes vindos da revisão e a preparação do repositório para o primeiro deploy (staging). O deploy em nuvem é feito pelo dono, com o doc 19. Você **não** cria contas, **não** linka projeto em nuvem e **não** roda `db push`.

## Autorização e economia de uso

São as mesmas regras das fases anteriores:

- Diante de uma dúvida técnica, escolha a opção mais segura e alinhada às ADRs, registre-a e siga, sem o diálogo de perguntas.
- Faça edições pontuais, com commit e push a cada parte estável.
- Migrations novas têm carimbo **maior que o da última** (`20261031090000`).
- Relatórios e roadmap usam a data real.

## Etapas (uma branch e um PR por etapa; merge squash só com CI verde)

### 9.1A — Feed sem enchente de níveis (`fix/feed-niveis`)

**Problema:** quem está começando sobe vários níveis no mesmo dia e o feed mostra um card para cada um ("nível 2", "nível 3", "nível 4"; veja `social-feed-desktop.png`).

**Regra nova:** `LEVEL_UP` é **agrupado por dia local** do usuário. Há uma atividade por dia, com o **maior** nível alcançado naquele dia.

**Implementação:**
- use `aggregate_key` (o dia local), como `GAME_ACHIEVEMENTS_DAILY`;
- uma nova subida no mesmo dia **atualiza** a atividade do dia (nível no payload e `occurred_at`), em vez de criar outra;
- reações e comentários já feitos na atividade do dia são preservados.

**Migration:** junte as atividades `LEVEL_UP` já existentes do mesmo usuário e do mesmo dia em uma só, mantendo:
- o maior nível;
- as reações e os comentários de todas, sem duplicar a reação de uma mesma pessoa.

**Documentação:** emenda na ADR-057 e atualização do doc 10.

**Testes:**
- pgTAP: três subidas no mesmo dia geram uma atividade com o maior nível; dias diferentes geram atividades diferentes; a migração dos duplicados preserva reações e comentários; reprocessar é idempotente;
- Vitest: o card mostra só o maior nível.

### 9.1B — Participantes confirmados no perfil público (`feat/participantes-publicos`)

- No detalhe da conclusão do **Hall público** e do perfil de terceiros, mostre os amigos que **confirmaram** a participação, usando a RPC `completion_confirmed_participants`, que já existe e já é testada.
- Mostre só o nome de exibição e o @ de quem confirmou, com link para o perfil, sem nada além do cartão mínimo.
- Pendentes e recusados **nunca** aparecem para terceiros.
- Participantes por nome (`GUEST`) continuam aparecendo como hoje.
- "Com quem mais zerou" (Estatísticas) passa a contar também amigos confirmados, somando ao nome solto da mesma pessoa quando for o caso. Registre a regra no doc 18.
- **Testes:** pgTAP (anônimo e não amigo só veem os confirmados, conforme a visibilidade da conclusão); Vitest; um passo a mais no `e2e/social.spec.ts`.

### 9.1C — Preparação do primeiro deploy (`chore/preparar-deploy`)

**Revise o `docs/19-DEPLOY.md` contra o estado atual:**
- a lista de Edge Functions e as variáveis de ambiente;
- os buckets e o agendamento do expurgo;
- o que as Fases 7 a 9 acrescentaram.

Corrija o que estiver desatualizado. O doc continua dizendo, passo a passo, o que o dono faz no painel e no terminal.

**Crie `pnpm deploy:check`**, um script local que **só lê** e nunca chama a nuvem. Ele confere:
- que as migrations estão em ordem;
- que não há segredo nem chave de serviço em `src/`, `.env.example` e `vercel.json`;
- que o `vercel.json` e a CSP estão como o teste espera;
- que o build de produção passa;
- que `supabase/config.toml` tem `verify_jwt` desligado **só** na `purge-trash`.

O script imprime um checklist e **nunca** imprime valores de `.env.local`.

**Dados do dono no staging:**
- garanta que `pnpm seed:demo` continua recusando qualquer Supabase que não seja o local;
- documente que o staging começa vazio e que o dono cadastra a própria conta.

**Prints com o demo fiel ao dono** (doc 15/17): rode o `seed:demo` e refaça, em desktop e mobile, Início, Feed (o demo com um amigo fictício claramente marcado como exemplo), Amigos e perfil público. Eles substituem os de usuários de teste no relatório.

## Ao terminar cada etapa

Resumo curto: link do PR, o que entrou e status do CI.

## Ao terminar a fase

1. Escreva `docs/relatorios/FASE-9.1.md`, com prints e a saída do `pnpm deploy:check`.
2. Marque a Fase 9.1 no roadmap com a data real.
3. Abra o PR e faça o merge.

Depois **pare**. O deploy e a Fase 10 só começam com nova autorização.
