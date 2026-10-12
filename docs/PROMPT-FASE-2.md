# Fase 2 — Conta

A Fase 1 foi revisada e **aprovada** (relatório `docs/relatorios/FASE-1.md`). Você está autorizado a executar a **Fase 2** do `docs/13-ROADMAP.md`, e somente ela. É a primeira fase com telas.

Primeiro passo: copie este arquivo para `docs/PROMPT-FASE-2.md` e inclua-o no primeiro PR.

## Contexto

- Contrato: doc 03 (UX/onboarding), doc 05 (segurança), doc 06, doc 12 (design system), ADRs 018, 019, 021–026, 030, 036, 037 e 038.
- Desenvolvimento 100% no Supabase **local**. Nada no projeto em nuvem.
- Idioma da interface: PT-BR. Texto puro em campos livres (ADR-030).

## Autorização

Dúvida técnica: escolha a opção mais segura e alinhada às ADRs, registre (doc ou ADR nova) e siga, **sem** usar o diálogo de perguntas. Pare só por decisão de produto real (aparência que contradiga o doc 12, mudança de escopo), CI vermelho que você não consiga corrigir ou ação manual do dono.

## Etapas (uma branch e um PR por etapa; merge squash só com CI verde; siga de uma para a outra sem esperar)

### 2A — Fundação do frontend e autenticação (`feat/app-auth`)
- Design system base (doc 12): tokens (preto/grafite/âmbar), tipografia, e os componentes Button, Input, Field com erro, Card, Toast, Spinner, Skeleton e EmptyState. Acessível (foco visível, labels, contraste AA).
- React Router com layouts: público (entrar, cadastrar, recuperar senha) e autenticado (shell do app com navegação das áreas do doc 03, só placeholders).
- Supabase client em `infrastructure`, ligado pela `src/app/composition.ts` (ADR-036). TanStack Query para dados do servidor. Zod nos formulários.
- Fluxos: cadastro com e-mail/senha (envia `username`/`display_name` na metadata, ADR-037), login, logout, sessão persistida, recuperação e redefinição de senha (Mailpit local), guard de rota (só UX; a segurança é a RLS).
- Login com Google: implemente o fluxo e a configuração (`config.toml` lendo variáveis de ambiente, `.env.example` documentado). **Não** coloque credenciais. Se precisar das credenciais para testar, registre como pendência manual do dono e siga.
- Endurecer o Auth no `config.toml`: senha mínima 8 com complexidade razoável, confirmação de e-mail ligada, rate limits padrão revisados, redirect URLs só localhost.

### 2B — Onboarding, perfil e configurações (`feat/app-onboarding-perfil`)
- **Usernames reservados** (admin, suporte, root, sistema, moderador, guardiao, biblioteca, api, etc.): bloqueados no banco (tabela ou função em `private` + CHECK/trigger), com teste pgTAP, e validados também no formulário.
- Onboarding no primeiro login (doc 03): username, nome de exibição, fuso horário (detectado do navegador, editável), visibilidade padrão (pré-selecionada em "Amigos" para biblioteca, conclusões e medalhas, mas só grava com confirmação explícita; o padrão do sistema continua PRIVATE). Só termina quando o usuário confirma.
- Perfil: editar nome, username, bio (500 caracteres) e avatar (upload no bucket de avatares, até 2 MB, JPEG/PNG/WebP, com recorte quadrado simples ou centralização). Cartão do perfil com avatar padrão gerado (iniciais) quando não houver foto.
- Configurações: privacidade (visibilidades padrão e do perfil), fuso, troca de senha, sessão.

### 2C — Dados e LGPD (`feat/app-lgpd`)
- `data_requests` (doc 04 §7) com RLS e testes A×B.
- **Exportação:** Edge Function que gera JSON + CSV de todos os dados do usuário (incluindo lista de arquivos do Storage) e devolve link assinado de curta duração. Teste de cobertura: falha se existir tabela com dado pessoal fora do export (ADR-019).
- **Exclusão de conta:** reautenticação (senha ou login recente), confirmação forte na UI ("digite seu username"), Edge Function com service role na ordem da ADR-019 (Storage, linhas, auth.users), registro em `data_requests`. Teste de ponta a ponta local.
- **Lixeira na UI:** listar itens apagados nos últimos 30 dias, restaurar lote, contador de dias restantes.
- **Expurgo:** job que apaga de vez o que passou de 30 dias, incluindo os objetos do Storage (pela Storage API, não por SQL direto). Use pg_cron + Edge Function ou a solução mais simples e segura disponível no Supabase local; documente como agendar em staging/produção.

## Testes obrigatórios

- Vitest + Testing Library: formulários (validação, erros do servidor, estados de carregamento), guard de rota, onboarding.
- pgTAP para tudo que for novo no banco (A×B, anônimo, grants, usernames reservados, `data_requests`).
- Edge Functions com testes (Deno test ou Vitest) cobrindo autorização: o usuário A nunca exporta nem exclui dados de B.
- Se tiver tempo no fim: um teste Playwright do fluxo cadastro → onboarding → perfil contra o Supabase local (opcional nesta fase; se fizer, rode no CI).

## Ao terminar cada etapa

Resumo curto: link do PR, o que entrou e status do CI.

## Ao terminar a fase

Escreva `docs/relatorios/FASE-2.md` (telas, fluxos, funções, testes, decisões, pendências, **prints das telas principais em `docs/relatorios/img/`** se conseguir gerar com Playwright), marque a Fase 2 no roadmap, faça o PR e o merge. Depois **pare**.
