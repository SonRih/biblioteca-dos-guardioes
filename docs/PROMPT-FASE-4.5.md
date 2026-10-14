# Fase 4.5 — Catálogo com IGDB (antecipada)

A Fase 4 foi revisada e **aprovada** (relatório `docs/relatorios/FASE-4.md`). O dono decidiu **antecipar a integração com o IGDB** (antes prevista na Fase 11) para que os testes reais de cadastro já usem busca automática de jogos, capas, banners, gêneros, plataformas e datas. Você está autorizado a executar esta fase, e somente ela.

## Autorização

Mesmas regras das fases anteriores: dúvida técnica → opção mais segura e alinhada às ADRs, registre e siga, **sem** o diálogo de perguntas. Pare só por decisão de produto real, CI vermelho que você não consiga corrigir ou ação manual do dono. Siga de uma etapa para a outra sem esperar.

## Princípios (não negociáveis)

- ADR-003/004/011/017: o modo manual continua completo. O IGDB **enriquece**, nunca é dono dos dados. ID externo nunca é identidade (`game_external_refs`). O catálogo só é escrito pelo servidor. Matching só **sugere**; fusão sempre confirmada pelo usuário.
- Segredos (Client ID/Secret da Twitch e token de acesso) **só no servidor** (Edge Functions + Vault/secrets). Nunca no frontend, no repositório, em logs ou em respostas.
- Se o IGDB estiver fora do ar, sem credencial ou estourar limite, o app continua funcionando com catálogo + manual, e a UI explica com calma.

## Credenciais

O dono vai criar o app na Twitch (dev.twitch.tv/console) e colocar `IGDB_CLIENT_ID` e `IGDB_CLIENT_SECRET` em `supabase/.env.local` (não versionado). Documente as duas variáveis em `supabase/.env.example` **sem valores**. Se as credenciais ainda não existirem quando você chegar nesse ponto, implemente e teste tudo com respostas simuladas, registre a validação real como pendência do dono e siga.

## Etapas (uma branch e um PR por etapa; merge squash só com CI verde)

### 4.5A — Adaptador e busca (`feat/igdb-busca`)
- ADR nova: integração IGDB (autenticação client credentials da Twitch, cache do token no servidor com expiração, limite de 4 req/s e concorrência, campos usados, mapeamento de gêneros/plataformas para a taxonomia própria, URLs de imagem `images.igdb.com` com tamanhos definidos, licença/atribuição exigida pelos termos do IGDB).
- Porta `GameMetadataSource` no domínio e adaptador IGDB isolado (ADR-026), com validação Zod de toda resposta externa.
- Edge Function `catalog-search` (exige JWT): recebe o termo, consulta o IGDB, devolve candidatos normalizados (título, ano + precisão, capa, plataformas, gêneros, tipo: jogo principal/remake/remaster/DLC/expansão, e se já existe no catálogo). Rate limit por usuário. Cache de respostas por termo normalizado por tempo curto.
- Respostas de erro sem vazar detalhes do provedor.

### 4.5B — Importação sob demanda e UX (`feat/igdb-importar`)
- Edge Function `catalog-import` (service role, chamada pelo usuário autenticado): cria o jogo no catálogo **sob demanda** a partir do IGDB (nunca importa o IGDB inteiro), com `game_external_refs` (UNIQUE source+external_id: se já existe, reaproveita), gêneros, plataformas, data com precisão, capa e banner (artwork ou screenshot). Idempotente.
- Na tela **Adicionar jogo**: resultados em três grupos — "Na sua biblioteca", "Catálogo" e "Do IGDB" —, com capas, ano, plataformas e o tipo (remake, remaster, DLC). Escolher um resultado do IGDB importa para o catálogo e segue para o mesmo fluxo de adicionar à biblioteca. "Não encontrei — cadastrar manualmente" continua lá.
- **Sugestão para jogos manuais:** na página do jogo manual, "Encontramos este jogo no IGDB — vincular?" mostrando lado a lado o que muda (capa, gêneros, ano). Confirmar usa a fusão existente (`merge_game`, auditada e reversível). Nunca automático.
- Atribuição ao IGDB onde os termos exigirem.
- "Saúde das conexões" mínima nas configurações: IGDB disponível / sem credencial / instável (sem expor detalhes técnicos).

### 4.5C — Qualidade e dados (`feat/igdb-qualidade`)
- Script **só local** para vincular os jogos do seed de demonstração ao IGDB (por ID conhecido ou busca + confirmação no próprio script), para os prints mostrarem dados reais.
- Testes de matching com casos difíceis: "Resident Evil 4" (2005) × "Resident Evil 4" (2023, remake); "The Crew Motorfest" × "The Crew"; "Batman: Arkham Origins" × "Batman: Arkham Origins Blackgate"; títulos com acento e pontuação; DLCs e edições (GOTY, Deluxe) agrupadas sob o jogo principal.
- Atualize o `docs/13-ROADMAP.md`: insira esta **Fase 4.5** entre a 4 e a 5 e ajuste a Fase 11 (IGDB sai; ficam Steam, GOG, Epic, Playnite e preços). Atualize docs 08 e 04 conforme o que mudar.

## Testes

- Adaptador IGDB e Edge Functions **sem rede no CI**: fixtures gravadas de respostas reais (sem credenciais nos arquivos) e `fetch` simulado. Casos: sucesso, vazio, 401 (token expirado → renova uma vez), 429 (respeita limite), 5xx/timeout (degrada), resposta malformada (rejeitada pelo Zod).
- Autorização: sem JWT não busca nem importa; o usuário não consegue escrever no catálogo por fora da função; importar o mesmo jogo duas vezes não duplica.
- pgTAP para qualquer mudança no banco.
- Vitest da UI de busca em três grupos, do vínculo sugerido e da degradação sem IGDB.
- Playwright: buscar → escolher do IGDB (respostas simuladas no ambiente de teste) → adicionar → aparece na biblioteca com capa.
- **Prints** novos (desktop e mobile): busca com resultados do IGDB, sugestão de vínculo na página do jogo manual, biblioteca com capas vindas do IGDB (se as credenciais existirem).

## Ao terminar cada etapa

Resumo curto: link do PR, o que entrou e status do CI.

## Ao terminar a fase

Escreva `docs/relatorios/FASE-4.5.md` (com prints), marque no roadmap, PR e merge. Depois **pare**.
