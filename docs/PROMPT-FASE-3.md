# Fase 3 — Landing, perfil público e preparação para deploy

A Fase 2 foi revisada e **aprovada** (relatório `docs/relatorios/FASE-2.md`). Você está autorizado a executar a **Fase 3** do `docs/13-ROADMAP.md`, e somente ela.

Primeiro passo: copie este arquivo para `docs/PROMPT-FASE-3.md` e inclua-o no primeiro PR.

## Autorização

Mesmas regras da Fase 2: dúvida técnica → opção mais segura e alinhada às ADRs, registre e siga, **sem** o diálogo de perguntas. Pare só por decisão de produto real, CI vermelho que você não consiga corrigir ou ação manual do dono. Siga de uma etapa para a outra sem esperar.

## Pré-condição: espaço em disco

Antes de começar, rode `Get-PSDrive C` e informe o espaço livre. Se estiver abaixo de 5 GB, rode `docker system prune -f` (só imagens/containers parados e cache; **não** apague volumes do Supabase local) e `pnpm store prune`, informe quanto liberou e siga. Se ainda ficar abaixo de 3 GB, registre como bloqueio manual do dono, mas siga com as etapas que não dependem do Playwright.

## Etapas (uma branch e um PR por etapa; merge squash só com CI verde)

### 3A — Landing e páginas públicas (`feat/landing`)
- Landing em `/` para visitantes (logado continua indo para o app). Identidade do doc 12 (preto/grafite/âmbar, sensação de biblioteca/coleção pessoal, sem cara de dashboard corporativo, sem azul dominante, pouco neon).
- Mensagem central conforme doc 00 e doc 17: biblioteca pessoal + **análise da sua jornada** em primeiro plano; gamificação pessoal em segundo; social como complemento. Funciona 100% manual; integrações são opcionais. Seções curtas (o que é, como funciona em 3 passos, destaques: histórico de conclusões e replays, pausa com contexto, estatísticas da jornada, medalhas e títulos, privacidade por padrão), CTA para criar conta e entrar. Textos em PT-BR, sem prometer funcionalidades que ainda não existem como prontas (use "em breve" quando for o caso).
- Marca: logotipo/wordmark simples em SVG próprio (sem imagens de terceiros), favicon, `theme-color`, título e meta description, Open Graph básico.
- Página 404 e página de erro genérica com a mesma identidade.
- Páginas legais mínimas: Termos de uso e Política de privacidade em **rascunho**, claramente marcadas como rascunho, alinhadas à ADR-019 (o que coletamos, exportação, exclusão, lixeira de 30 dias). Registre no roadmap que precisam de revisão antes de abrir para outros usuários.
- Acessibilidade: landmarks, hierarquia de títulos, contraste AA, navegação por teclado, `prefers-reduced-motion`. Responsivo (mobile primeiro).

### 3B — Perfil público (`feat/perfil-publico`)
- Rota pública `/u/:username` (ou equivalente documentado): cartão (avatar ou iniciais, nome, username, título equipado no futuro), bio quando a visibilidade permitir.
- Respeita D8/ADR-018: anônimo só vê perfil `PUBLIC`; autenticado vê o cartão mínimo e o resto conforme visibilidade; perfil privado mostra "Este perfil é privado" sem vazar nada além do cartão permitido. Nenhum dado vem de lógica no cliente: só do que a RLS devolver.
- Seções futuras (biblioteca, estatísticas, medalhas) aparecem como espaço reservado discreto, não como promessa.
- Link "ver meu perfil público" no perfil, com aviso do que está visível para cada público (pré-visualização "como visitante").
- pgTAP para qualquer função/view nova (A×B, anônimo).

### 3C — Headers, E2E e preparação de deploy (`feat/deploy-prep`)
- `vercel.json`: rewrites de SPA, **CSP estrita** (script-src 'self'; connect-src só Supabase via variável; img-src com o Storage do Supabase e data:; frame-ancestors 'none'), `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, HSTS. Teste automatizado que valida o arquivo.
- **Playwright** (agora com espaço em disco): fluxo cadastro → confirmação via Mailpit → onboarding → perfil → perfil público como visitante; e landing → entrar. Rode no job de integração do CI. Gere **prints** das telas principais (landing, entrar, cadastrar, onboarding, perfil, perfil público, configurações, lixeira) em `docs/relatorios/img/` (desktop e mobile).
- Documente em `docs/19-DEPLOY.md` o passo a passo de staging (projeto Supabase existente) e produção, Vercel, variáveis de ambiente, redirect URLs do Auth, agendamento do expurgo, SMTP. **Não** faça deploy nem toque no projeto em nuvem: isso depende do dono.

## Ao terminar cada etapa

Resumo curto: link do PR, o que entrou e status do CI.

## Ao terminar a fase

Escreva `docs/relatorios/FASE-3.md` (com os prints), marque a Fase 3 no roadmap, PR e merge. Depois **pare**.
