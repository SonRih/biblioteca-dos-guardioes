# Relatório da Fase 9.1 — Acabamento do social e preparação do deploy

Data: 2026-12-15. Três etapas, um PR cada: #48 (9.1A), #49 (9.1B) e #50 (9.1C).

## 9.1A — Subidas de nível por dia
- Uma atividade `LEVEL_UP` por usuário e dia local (`aggregate_key` = dia). Nova subida no mesmo dia atualiza o nível e o `occurred_at`; reações e comentários ficam.
- Migration `20261101090000_feed_niveis_diarios.sql` junta os duplicados antigos (maior nível; reações sem repetir a pessoa; comentários movidos) com função idempotente.
- ADR-057 emendada; doc 10 atualizado. pgTAP `280` (14), Vitest (card com o maior nível).

## 9.1B — Participantes confirmados
- Hall do perfil de outra pessoa: "Conclusões" lista os amigos que confirmaram (nome, @, link). Pendente e recusado nunca aparecem; visitante sem conta não vê.
- "Com quem mais zerou" soma amigos confirmados aos nomes soltos, contando a mesma pessoa uma vez por conclusão (doc 18, regra 19). Migration `20261102090000_companheiros_amigos.sql` (helper `private.confirmed_companions`).
- pgTAP `290` (7), Vitest (+2), passo novo em `e2e/social.spec.ts`.

## 9.1C — Preparação do deploy
- `docs/19-DEPLOY.md` revisado: conferência local, o que as Fases 7–9 acrescentaram (só migrations; nenhuma função, bucket, secret ou agendamento novo) e que o staging começa vazio.
- `pnpm deploy:check` (`scripts/deploy-check.mjs`): só lê, não chama a nuvem, não abre `.env.local`.
- `seed:demo` continua recusando Supabase não local e agora cria a amiga fictícia "Bruna (exemplo)" (somente local), com amizade, uma conclusão dela e uma conclusão do demo com ela confirmada.
- Prints com o demo (`docs/relatorios/img/`, desktop e mobile): `90-inicio`, `91-feed`, `92-amigos`, `93-perfil-publico`.

## Saída do `pnpm deploy:check`

```
[ok]     Migrations em ordem — 34 migrations, última 20261102090000
[ok]     Sem segredo ou chave de serviço em src/, .env.example e vercel.json — 262 arquivos conferidos
[ok]     vercel.json e CSP — cabeçalhos e rewrite ok (o teste tests/site/vercel-json.test.ts cobre o detalhe)
[ok]     verify_jwt desligado só na purge-trash — funções: catalog-import, catalog-search, connections-health, delete-account, export-data, purge-trash
[ok]     Buckets e job do expurgo nas migrations — avatars, captures, exports e purge-trash-daily
[ok]     seed:demo recusa Supabase que não é o local — guarda de host local presente
[ok]     Build de produção — tsc -b && vite build passou
Tudo certo. Os passos em nuvem seguem o docs/19-DEPLOY.md (são seus).
```

## Pendências
- Primeiro deploy (ação do dono, doc 19). Nada foi criado, linkado ou enviado à nuvem.
- Medir o custo de leitura do feed antes de abrir para muitos usuários.
- O feed do demo mostra muitas medalhas no mesmo dia (efeito do seed recém-criado), não de uso real.
