# ADR-040 — Capas por URL externa e `img-src https:` na CSP

- **Status:** APROVADA
- **Data:** 2026-10-14
- **Decisão de origem:** Fase 4, Etapa 4A (decisão técnica dentro do escopo autorizado)
- **Relacionadas:** ADR-011, ADR-030, doc 17 §6, doc 19

## Contexto

Capas e banners por URL externa são requisito do produto (doc 17 §6, herdado da v1): o usuário cola o endereço da imagem de qualquer site, e o catálogo usará CDNs de terceiros (Steam, IGDB). A CSP da Fase 3 só permitia imagens do Supabase, o que bloquearia todas as capas.

## Decisão

1. `img-src 'self' data: blob: https:` no cabeçalho (`vercel.json`) e na CSP do build: **qualquer imagem https**. Scripts, estilos e conexões continuam restritos (`'self'` e o Supabase do ambiente).
2. O banco só aceita `https://` em `cover_url`/`banner_url` (CHECK existente).
3. As capas são pedidas com `referrerPolicy="no-referrer"`: o host da imagem não sabe de qual página veio o acesso.
4. Se a imagem não existir ou falhar, `CoverImage` mostra uma capa gerada (tom próprio do jogo + iniciais), sem quebrar o layout.

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Lista fixa de hosts (Steam, IGDB…) | capas coladas de outros sites falhariam em silêncio; lista crescente |
| Proxy/cache das imagens agora | exige Edge Function e Storage para cada capa; desproporcional nesta fase |

## Consequências

- O host de uma capa vê o IP de quem visualiza (como em qualquer imagem externa). Mitigação futura: copiar capas para o Storage (cache próprio) na fase de Integrações; reavaliar esta ADR então.
- Imagens não executam código; o risco de XSS não muda. O teste `tests/site/vercel-json.test.ts` fixa as diretivas.
