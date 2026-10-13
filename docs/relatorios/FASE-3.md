# Relatório — Fase 3: Landing, perfil público e preparação para deploy

> Concluída em 2026-10-13. Escopo: `docs/PROMPT-FASE-3.md`. Nada foi feito no projeto Supabase em nuvem nem na Vercel: o deploy é do dono (passo a passo em `docs/19-DEPLOY.md`).

**Pré-condição de disco:** 146,61 GB livres no C: no início da fase. Acima de 5 GB, então nada foi limpo.

## Entregas

| Etapa | PR | Commit na `main` | CI |
|---|---|---|---|
| 3A — landing e páginas públicas | [#9](https://github.com/SonRih/biblioteca-dos-guardioes/pull/9) | `0253375` | verde (4 jobs) |
| 3B — perfil público | [#10](https://github.com/SonRih/biblioteca-dos-guardioes/pull/10) | `4e7983b` | verde (4 jobs) |
| 3C — headers, E2E e preparação de deploy | [#11](https://github.com/SonRih/biblioteca-dos-guardioes/pull/11) | `3ccba02` | verde (4 jobs, E2E incluído) |

## Telas

Prints gerados pelo próprio E2E (`E2E_SCREENSHOTS=1 pnpm test:e2e`): 9 telas × desktop (1280 px) e mobile (Pixel 7), 18 imagens.

| Tela | Desktop | Mobile |
|---|---|---|
| Landing | ![Landing](img/01-landing-desktop.png) | ![Landing](img/01-landing-mobile.png) |
| Entrar | ![Entrar](img/02-entrar-desktop.png) | ![Entrar](img/02-entrar-mobile.png) |
| Cadastrar | ![Cadastrar](img/03-cadastrar-desktop.png) | ![Cadastrar](img/03-cadastrar-mobile.png) |
| Onboarding — identidade | ![Onboarding 1](img/04-onboarding-identidade-desktop.png) | ![Onboarding 1](img/04-onboarding-identidade-mobile.png) |
| Onboarding — visibilidade | ![Onboarding 2](img/05-onboarding-visibilidade-desktop.png) | ![Onboarding 2](img/05-onboarding-visibilidade-mobile.png) |
| Perfil | ![Perfil](img/06-perfil-desktop.png) | ![Perfil](img/06-perfil-mobile.png) |
| Configurações | ![Configurações](img/07-configuracoes-desktop.png) | ![Configurações](img/07-configuracoes-mobile.png) |
| Lixeira | ![Lixeira](img/08-lixeira-desktop.png) | ![Lixeira](img/08-lixeira-mobile.png) |
| Perfil público (visitante sem conta) | ![Perfil público](img/09-perfil-publico-visitante-desktop.png) | ![Perfil público](img/09-perfil-publico-visitante-mobile.png) |

## O que entrou

### 3A — Landing e páginas públicas
- **Landing em `/` para visitantes**; quem está logado continua no Início. O guard da área logada recebe `anonymousRoot`, só para a raiz.
- **Mensagem (docs 00 e 17):**
  - biblioteca e análise da jornada em primeiro plano, progresso pessoal em segundo, amigos como complemento;
  - "funciona sem conectar nenhuma conta";
  - selo **"em breve"** e aviso "Em construção" no que ainda não existe.
- **Marca:** emblema SVG próprio (escudo + livro aberto) e wordmark; favicon SVG, `theme-color`, meta description e Open Graph.
- **404 e erro genérico** (`errorElement` na raiz), sem detalhes técnicos.
- **`/termos` e `/privacidade` em RASCUNHO** (ADR-019), marcados na página; o roadmap registra a revisão obrigatória.
- **Acessibilidade e responsivo:** landmarks, um `h1`, "Ir para o conteúdo", contraste AA, `prefers-reduced-motion`. Conferido no navegador real: o cabeçalho cabe em 390 px; a estante tem larguras variadas para não parecer gráfico.

### 3B — Perfil público
- **`/u/:username`:** só o que a RLS devolve.
  - Cartão: para quem tem conta; para anônimos, só com perfil `PUBLIC`.
  - Bio: quando `can_view` permite.
  - Privado: cartão + "Este perfil é privado". Para anônimos, privado e inexistente são indistinguíveis.
- **Seções futuras** (biblioteca, estatísticas, medalhas) como espaço reservado discreto.
- **Painel "Seu perfil público"** no perfil: quem vê o quê, mais o link para a **pré-visualização como visitante**, que usa um cliente Supabase **sem sessão** (a RLS de um anônimo de verdade).
- **Nenhuma função ou view nova no banco.** O pgTAP `090` cobre as consultas exatas da página por visitante.

### 3C — Headers, E2E e deploy
- **`vercel.json`:** rewrites da SPA; CSP estrita com `frame-ancestors 'none'`; `nosniff`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, HSTS, COOP; cache imutável dos assets.
- **CSP em duas camadas:**
  - cabeçalho estático (`*.supabase.co`);
  - `<meta>` injetada no build com a URL exata de `VITE_SUPABASE_URL`.
  - O navegador aplica as duas, e vale a mais restrita.
- **Playwright** contra o build com CSP e o Supabase local:
  - landing → entrar → cadastro → **e-mail lido do Mailpit** → onboarding → perfil com foto → configurações e lixeira → perfil público num contexto sem sessão → sair e entrar;
  - perfil inexistente para visitante;
  - falha se houver bloqueio de CSP no console;
  - roda no CI.
- **`docs/19-DEPLOY.md`:** staging e produção (Supabase, Vercel, variáveis, Auth, templates, SMTP, Google, expurgo, backups), CSP e ordem do primeiro deploy.

## Testes

| Suíte | Quantidade | Resultado |
|---|---|---|
| pgTAP | **496** em 16 arquivos (novo `090_perfil_publico`, 14) | passando, local e CI |
| Vitest | **117** (novos: landing, páginas legais, erro, perfil público, painel; `tests/site` com `index.html`, `vercel.json` e CSP do build) | passando, local e CI |
| Integração (Edge Functions) | **12** | passando, local e CI |
| E2E (Playwright) | **4** (2 cenários × desktop e mobile) | passando, local e CI |

## Decisões

- **Landing na raiz:** feita pelo guard (`anonymousRoot`), sem mudar a URL do Início. Sair estando no início mostra a landing; sair de outra área leva ao login.
- **Pré-visualização "como visitante":** consulta com um cliente sem sessão em vez de simular a visibilidade no cliente (regra "nenhum dado de lógica no cliente").
- **CSP:** cabeçalho estático mais meta por ambiente, porque o `vercel.json` não lê variáveis. O `frame-ancestors` fica no cabeçalho, já que não funciona em meta. O dev server não usa a meta (o Vite precisa de script inline em desenvolvimento).
- **Testes de arquivos do site** (`index.html`, `vercel.json`) em `tests/site/`, fora das camadas de `src` (respeita o lint de fronteiras).
- **Contagens globais frágeis:** `020_conta` (Fase 2) e `030_catalogo` agora contam só os próprios dados.

## Pendências

**Do dono:**
- **Rotação de segredos** do projeto em nuvem (desde a Fase 0) e **credenciais do Google**.
- **Revisão jurídica** de `/termos` e `/privacidade` e definição do canal de contato, antes de abrir para outras pessoas.
- **SMTP** e **primeiro deploy**: staging e depois produção, seguindo `docs/19-DEPLOY.md`.

**Técnicas:**
- **Bundle único acima de 500 kB:** aviso do Vite; dividir por rota com `lazy` quando as áreas reais chegarem (Fase 4+).
- **Tipos de INSERT** exigindo colunas preenchidas por trigger: rever na Fase 4 (pendência da Fase 2).
- **Imagem Open Graph** (PNG) quando houver arte definitiva; hoje o OG tem título e descrição.
- **Deploy automático pelo CI** não configurado; exige ADR (segredos de deploy, ambientes protegidos).
