# Relatório da Fase 11.1 — Acabamento do uso diário e identidade visual

Data: 2026-12-16. Duas etapas: #64 (11.1A) e #65 (11.1B). CI verde e merge squash em ambas. Sem migrations nesta fase.

## 11.1A — Cronômetro à vista, menu completo e Início sem repetição
- **Widget em todas as telas:** aparece sempre que há sessão ativa (rodando ou pausada), inclusive no Início. No Início fica oculto só enquanto o cartão "Sessão atual" está na tela (`IntersectionObserver`; estado de UI em `session-card-visibility.ts`). Sem `IntersectionObserver`, o cartão conta como visível e nada muda.
- **Menu completo no computador:** a partir de `lg` (1024 px) os dez itens ficam em linha (Início, Biblioteca, Zerados, Estatísticas, Wishlist | Coleções, Amigos, Feed, Perfil, Configurações), com um divisor sutil entre os cinco primeiros e os demais e os contadores em Amigos e Feed. Abaixo de `lg`, os cinco principais e o "Mais", como antes.
- **Início sem repetição:** se o jogo da sessão é o principal, a "Missão atual" mostra "Sessão em andamento acima" no lugar dos botões; em "Continuar jogando", o jogo da sessão ganha o selo "Em sessão". Pausar/Encerrar ficam num lugar só (cartão "Sessão atual" e widget).
- **Largura:** conteúdo e cabeçalho passam de `max-w-6xl` para `max-w-7xl` a partir de `2xl`. Layouts com colunas laterais ficaram registrados no roadmap como melhoria futura, sem implementação.
- **Testes:** Vitest com observer mockado (cartão visível: sem widget; fora da vista: com widget; pausada), menu em duas larguras (`matchMedia` mockado) e Início sem repetição; Playwright novo `e2e/widget-inicio.spec.ts` (iniciar pelo "Continuar jogando" → rolar → widget aparece → voltar → some). O E2E do social foi adaptado ao menu largo.

## 11.1B — Landing e logo de jogos
- **Landing:** a prateleira de livros virou uma prateleira de caixas de jogos em SVG próprio (`GameShelf.tsx`): maioria em estojo de PC, algumas em formato de console com faixa neutra, capas abstratas inventadas (sol, montanhas, anéis, faixa, grade, lua), luz âmbar sob a prateleira e um controle ao lado. Sem texto, capas, títulos ou marcas reais; decorativa (`aria-hidden`), leve e responsiva.
- **Logo:** o escudo agora tem um controle sobre uma fileira de três teclas, em âmbar sobre fundo escuro, na mesma forma de escudo. Atualizados `public/favicon.svg`, o cabeçalho do app e a landing (mesmo componente `LogoMark`). O `favicon.svg` é autônomo e serve de base para o ícone de instalação da Fase 14.
- **Texto "O que já funciona":** biblioteca com "Tenho esse jogo?", sessões com pausa, Zerados, estatísticas, wishlist e coleções, uso sem internet, medalhas e amigos; diz que a importação do Playnite e da Steam ainda vem.
- **Testes:** Vitest de render da landing (texto, ilustração decorativa sem texto) e do logo.

## Prints (demo, desktop e mobile, em `docs/relatorios/img/`)
- `120-landing` — landing nova.
- `121-favicon` — favicon em 16, 32, 64 e 256 px.
- `122-cabecalho` — menu completo no desktop e "Mais" no mobile.
- `123-missao-sem-repeticao` — Início com a sessão no jogo principal.
- `124-widget-ao-rolar` — widget aparecendo ao rolar o Início.

Gerados por `e2e/prints.spec.ts` ("prints da Fase 11.1"), só local com `pnpm seed:demo`. O print do favicon perde o espaçamento entre os ícones porque a CSP do app bloqueia estilo inline; os tamanhos estão corretos.

## Migrations
Nenhuma nesta fase. Continua pendente o `db push` de `20261105090000_sessao_pausa.sql` (e de `20261104090000_sync_offline.sql`, se ainda não aplicada).

## Validação
Lint, typecheck, Vitest (545), pgTAP, E2E e gitleaks verdes no CI dos dois PRs. O primeiro CI do #65 falhou em `format:check` por formatação de uma edição minha em `prints.spec.ts`; corrigido antes do merge.

## Pendências e riscos
- Telas largas (colunas laterais em Biblioteca, Estatísticas e Início): só registradas no roadmap.
- A ilustração da landing e o logo foram avaliados só nos prints; vale o dono olhar no staging.
- O ícone de instalação (PWA) fica para a Fase 14.
