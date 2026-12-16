# Relatório da Fase 10 — Offline

Data: 2026-12-16. Quatro etapas, um PR cada: #53 (10A), #54 (10B), #55 (10C) e 10D (`feat/offline-experiencia`). Decisões: ADR-058 (motor) e ADR-059 (service worker do app shell).

## 10A — Fundação
- Motor (Dexie por usuário, fila, backoff, pull por `server_seq`), service worker só do app shell, indicador no cabeçalho, saída segura com pendências.
- Migration `20261104090000_sync_offline.sql`: `sync_pull`, `sync_set_status`, `sync_update_user_game`, grants explícitos. **Auditoria das RPCs de escrita:** todas já eram idempotentes pelo id do cliente; nenhuma precisou de correção. pgTAP `300` (34, idempotência: um efeito, um XP, uma atividade) e `301` (28, base de conflito, `sync_pull`, isolamento).
- Demo: `seed:demo` não inventa mais conclusão para o dono; o replay real do Alan Wake em co-op marca a "Bruna (exemplo)", que confirma.

## 10B — Jornada offline
- Biblioteca, status (com `ON_HOLD` + motivo), favorito/destaque, plataformas, nota privada, sessões manuais, conclusões com participantes por nome, momentos, conquistas, adicionar jogo manual ou já visto. UI otimista e prefetch.
- Conflitos: "Este jogo mudou em outro aparelho" com as duas versões; "manter a minha" reenvia com a nova base, "usar a do servidor" descarta.
- Cronômetro só online (botão desabilitado com a explicação); amigo cadastrado exige conexão.
- Conta, XP/medalhas e estatísticas próprias em cache (nunca de outra pessoa).

## 10C — Capturas e listas
- Captura: arquivo na fila até o upload, que é retomável (arquivo já enviado é reaproveitado; falha de rede não apaga). Armazenamento negado → aviso claro.
- Coleções, wishlist e compras offline; "Comprei" cria jogo e compra numa operação, na ordem.
- Estatísticas/XP em cache com "dados de 15/12, 21h" e marca "Pendente".

## 10D — Experiência
- Configurações → Sincronização: pendências, falhas ("tentar de novo"/"descartar"), conflitos, espaço usado, "Sincronizar agora", "descartar tudo" com confirmação.
- Aviso "Salvo neste aparelho — será enviado quando a conexão voltar". Exportar e excluir a conta exigem conexão e tudo enviado.
- `pnpm deploy:check` ganhou: service worker sem cache de API, `sw.js` sem cache e CSP com `worker-src`, pré-cache sem rotas de API.

## Achados corrigidos no caminho
- O service worker errava o cache de chunks nunca abertos online por causa de `Vary: Origin` (módulos pedem com `Origin`): agora usa `ignoreVary`.
- `seed:demo` não conseguia apagar um demo antigo com participante confirmado (o CHECK de `completion_participants` exige o passo 1 da exclusão de conta); agora chama `prepare_account_deletion`. O fluxo real de exclusão de conta já fazia isso.
- Concordância no indicador ("1 alteração pendente").

## Testes
- pgTAP: 300 e 301 (62 testes novos); suíte completa verde.
- Vitest: 523. Playwright (desktop e mobile, `context.setOffline`): fila offline → recarga offline → volta sem duplicar linhas nem XP; captura offline; conflito entre dois aparelhos; sair com pendências e outro usuário no mesmo navegador sem ver nada.
- Prints com o demo (`docs/relatorios/img/`): `100-captura-aguardando`, `101-offline-pendencias`, `102-sincronizacao`, `103-estatisticas-em-cache`, `104-conflito-status` (desktop e mobile).

## Para o dono
- **Migrations a aplicar com `db push`:** `20261104090000_sync_offline.sql` (única da fase). Sem variável de ambiente nova.
- Não rodei nada contra a nuvem.

## Pendências
- Aviso explícito quando o servidor ajusta a visibilidade para a mais restritiva (a regra vale e é testada; falta o texto na UI).
- Prévias de capturas offline usam `URL.createObjectURL` sem revogar até recarregar.
- Estatísticas de outra pessoa e o social continuam só online, por decisão.
- Blobs no IndexedDB só foram exercitados em Chromium (Playwright); validar em Safari/Firefox antes de abrir a muitos usuários.
