# ADR-059 — Service worker só do app shell

- **Status:** APROVADA
- **Data:** 2026-12-15
- **Decisão de origem:** Fase 10 (escopo em `docs/PROMPT-FASE-10.md`)
- **Relacionadas:** ADR-024, ADR-029, ADR-030, ADR-058, doc 05

## Contexto

Para o app abrir sem internet, o HTML, o JS, o CSS, as fontes e os ícones precisam estar no aparelho. Dados do usuário **não** podem ir parar num cache compartilhado do navegador: respostas autenticadas do Supabase, das Edge Functions e do Storage têm de ficar fora.

## Decisão

1. **Service worker próprio e mínimo** (`sw.js`, gerado no build por um plugin do Vite, sem dependência nova), em vez de `vite-plugin-pwa`/Workbox. Motivo: o escopo é pequeno (pré-cache da lista de arquivos do build e uma estratégia por tipo de requisição); evitar uma cadeia grande de dependências em código que roda com privilégio de interceptar toda requisição da origem reduz a superfície de supply chain (ADR-030) e deixa a regra "nunca API" legível e testável. Se o escopo crescer (Fase 12, PWA instalável), reavaliar com nova ADR.
2. **Só mesma origem e só GET.** O worker ignora (não chama `respondWith`) qualquer requisição de outra origem (Supabase, IGDB, capas externas), qualquer método diferente de GET e qualquer caminho `/auth/`, `/rest/`, `/functions/`, `/storage/`. As APIs são de outra origem, então nunca passam pelo cache; as regras extras protegem contra um futuro proxy na mesma origem.
3. **Estratégias:** arquivos com hash em `/assets/` e os da lista de pré-cache: cache primeiro. Navegação (HTML): rede primeiro e, sem rede, o `index.html` em cache (SPA). Nada mais é guardado.
4. **Atualização sem surpresa:** o worker novo instala e **espera** (sem `skipWaiting` automático). A UI mostra "Nova versão disponível — recarregar"; só ao clicar o worker assume e a página recarrega, nunca no meio de uma edição. A versão do cache vem de um hash da lista de arquivos; versões antigas são apagadas na ativação.
5. **Cabeçalhos:** `vercel.json` serve `/sw.js` com `Cache-Control: no-cache` (e `Service-Worker-Allowed: /`). CSP com `worker-src 'self'` no cabeçalho **e** no meta do build (`buildCsp`), com o teste de CSP ajustado.
6. **Registro** só em produção e só se o navegador suporta. Manifest e instalação ficam para a Fase 12.
7. **Logout** não precisa limpar o cache do worker: ele só tem arquivos públicos do app.

## Consequências

- O `deploy:check` confere que o worker não referencia APIs, que `sw.js` não é cacheado e que a CSP tem `worker-src`.
- Em desenvolvimento (`vite dev`) não há worker.

## Emenda (Fase 10D)

O cache de `/assets/` usa `ignoreVary`: os módulos pedem com `Origin` e o pré-cache baixa sem; um `Vary: Origin` do servidor faria o cache errar justo nos chunks nunca abertos online. Teste em `tests/site/service-worker.test.ts`.
