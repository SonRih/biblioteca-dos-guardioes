# Fechamento da Fase 0 — push para o GitHub

Os itens 1–4 do fechamento já estão commitados (ADR-036, gitleaks, notas nas ADRs 020/022/025). Falta só o item 5.

Repositório remoto (privado, vazio): https://github.com/SonRih/biblioteca-dos-guardioes

1. Confirme que o working tree está limpo e rode `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` e `pnpm db:test`. Se algo falhar, pare e explique.
2. Rode o gitleaks localmente no histórico antes do push (`gitleaks git --redact .` ou via Docker: `docker run --rm -v "${PWD}:/repo" zricethezav/gitleaks:v8.30.1 git --redact /repo`). Se encontrar algo, pare e me mostre (sem expor o valor).
3. Configure o remoto `origin` com a URL acima e faça `git push -u origin main`. Se pedir autenticação, aguarde eu entrar pelo navegador (Git Credential Manager). Não use token em texto no terminal.
4. Acompanhe o primeiro run do GitHub Actions (com `gh run watch` se o GitHub CLI estiver disponível; senão, me peça para olhar a aba Actions). Se algum job falhar, investigue, corrija em commit separado e faça novo push.
5. Quando o CI estiver verde, atualize `docs/13-ROADMAP.md`: Fase 0 concluída com CI verde (link do run). Commit + push.

Não inicie a Fase 1. Ao terminar, mostre: `git log --oneline -5`, `git remote -v` e o status de cada job do CI.
