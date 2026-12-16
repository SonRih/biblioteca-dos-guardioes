# ADR-062 — Importação do Playnite por script oficial e arquivo JSON

- **Status:** APROVADA
- **Data:** 2026-12-16
- **Decisão de origem:** Fase 12, Etapa 12C
- **Relacionadas:** ADR-017, ADR-061

## Contexto

O Playnite agrega GOG, Epic, Steam e outras lojas, mas não tem exportação de biblioteca nativa. É proibido ler o banco interno do Playnite.

## Decisão

1. **Exportação por script do próprio Playnite**, executado na janela oficial *Interactive SDK PowerShell* (documentada no manual de scripting do Playnite), usando apenas a API pública (`$PlayniteApi.Database.Games`). Alternativa pesquisada: extensões de terceiros (ex.: Library Exporter Advanced, CSV); descartadas como caminho principal porque dependem de manutenção externa e de um formato que não controlamos.
2. **Formato:** JSON (lista de objetos), UTF-8. Campos: `id`, `name`, `source`, `plugin`, `gameId`, `platforms`, `playtime` (s), `lastActivity` (ISO UTC), `completion`, `favorite`, `year`. O `gameId` só vira ref externa para Steam e GOG com id numérico; os ids dos plugins oficiais de Steam, Epic e GOG são conhecidos, as demais lojas vêm pelo nome da fonte.
3. **Leitura no navegador, Zod, descarte.** Limites: 8 MB, 20 000 linhas, 200 por lote (servidor: 500). Linhas inválidas ou repetidas são ignoradas e listadas; texto é tratado como texto puro; datas absurdas são descartadas.
4. **Cada loja vira uma plataforma** do jogo; o mesmo jogo em duas lojas é um `user_game` com duas plataformas (ADR-061).
5. "Concluído" e favorito do Playnite são só sugestões.
6. **Não validado contra um Playnite real nesta fase:** o script segue a API documentada e o formato é coberto por fixture fictícia; o dono deve rodá-lo uma vez e reportar qualquer campo diferente.
