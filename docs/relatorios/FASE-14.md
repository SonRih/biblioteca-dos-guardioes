# Relatório da Fase 14 — Valor da biblioteca

Data: 2026-12-17. Cinco etapas, cada uma com PR, CI verde e merge squash: #93 (14A), #94 (14B), #95 (14C), #96 (14D) e este PR (14E, com este relatório e o roadmap). Decisão registrada na **ADR-069**.

## O que entrou

### 14A — fundação (#93)
- **Dados de loja no catálogo** (globais, só leitura para o app): preço atual, melhor preço entre lojas, menor histórico (com loja e data), desenvolvedora, publicadora, Windows/Mac/Linux, tipo do produto (jogo, demo, programa, DLC, trilha).
- **Edge Function `prices-refresh`** atualiza a biblioteca e a wishlist de quem pede: no máximo 1 vez por dia por jogo (o botão "Atualizar preços" aceita 1 hora), lotes de 20, cota de 12 lotes por hora e retomada. Fontes: Steam `appdetails` (BRL) e API oficial do IsThereAnyDeal; IGDB só completa desenvolvedora e publicadora. **O SteamDB não é acessado em lugar nenhum.**
- **Demos e programas** da Steam podem ser importados **marcados** ("Importar como demo/programa"). O título só sugere; quem decide é você.
- **Steam:** nível e idade da conta aparecem na conexão ("Steam · nível 10 · conta com 12 anos").

### 14B — painel Valor da biblioteca (#94)
- Aba **Valor da biblioteca** em Estatísticas: quanto vale hoje e pelo menor preço, quanto você pagou (com "preço informado em X de Y jogos"), preço médio, **custo por hora em três leituras** (todos, só pagos, só jogados), horas em jogos pagos, grátis, sem preço, demos e outros produtos (demos ficam fora do valor e do custo), tabela **por loja** e tabela **"Valeu a pena?"** (ordenável; estimado marcado com `~`).
- **Regra do custo por jogo:** o que você pagou > grátis na loja > menor histórico (estimado) > preço atual (estimado). Estimado nunca é gravado como compra (doc 18, regras 22–27).
- Filtro por loja/plataforma; um jogo em duas lojas conta nas duas linhas e o total conta uma vez.
- Página **Quanto paguei?** para informar o que falta em lote: campo de valor, "Grátis", "Presente" e a sugestão do menor preço, que só preenche o campo (nada é gravado sem confirmar).
- **Perfil:** o bloco de estatísticas usa a mesma leitura da aba Tempo (totais por jogo), com o ano e a vida inteira.

### 14C — wishlist com preços (#95)
- Cada item mostra **melhor preço** com loja, desconto e link oficial da loja, e **menor histórico** com loja e data, automáticos.
- Os campos manuais continuam: valem quando ainda não há preço automático e nunca são apagados.
- "Na sua faixa!" e "Mais perto da faixa" usam o preço automático; novo filtro **"Em promoção"**; atualização ao abrir (1 vez por dia por jogo) e botão "Atualizar preços"; atribuição "Preços: IsThereAnyDeal · Steam".

### 14D — página do jogo (#96)
- Seção **Sobre o jogo**: desenvolvedora, publicadora, **onde roda** (Windows, macOS, Linux e consoles por família), preço agora e menor histórico com link oficial da loja e link para comparar no IsThereAnyDeal. Aviso quando a entrada é demo ou programa.
- O seletor do jogo virou **"Onde você tem"**, para não se confundir com "onde roda". Jogos cadastrados à mão não mostram a seção.

## Migrations (para o `db push`, nesta ordem)
| Migration | O que faz |
|---|---|
| `20261116090000_precos_fundacao.sql` | `games.app_type`, `game_store_data`, `price_observations`, `price_lows`, fila `prices_refresh_targets`, `prices_apply` (só service_role), `catalog_prices`, nível e idade da conta Steam, importar como demo/programa. |
| `20261117090000_valor_biblioteca.sql` | `stats_library_value`, `library_missing_prices` e o acesso de leitura dos totais por jogo ao perfil público. |

Se faltar alguma das fases anteriores (`20261110090000` a `20261115090000`), o mesmo `pnpm exec supabase db push` aplica tudo.

## Edge Functions
- **Nova:** `prices-refresh`. **Alterada:** `steam-sync`.
- Pendentes de antes, se ainda não feitos: `import-link` e `connections-health`.
```bash
pnpm exec supabase functions deploy prices-refresh
pnpm exec supabase functions deploy steam-sync
```

## Variáveis de ambiente
- **`ITAD_API_KEY`** (segredo, só na Edge Function). Sem ela, os preços da Steam continuam atualizando; o ITAD (melhor preço entre lojas e menor histórico) fica de fora.
- `STEAM_STORE_URL`, `ITAD_API_URL` e `PRICES_STEAM_INTERVAL_MS` existem **só no CI/desenvolvimento** (apontam para o simulado). Não defina na nuvem.

## O que o dono precisa fazer
1. **Conta no IsThereAnyDeal:** crie a conta em isthereanydeal.com e registre o app em "Apps" para obter a chave gratuita.
2. **Defina o segredo** com o nome explícito e **sem `--env-file`** (o CLI lê o `supabase/.env` local e já sobrescreveu segredos do staging antes):
   ```bash
   pnpm exec supabase secrets set ITAD_API_KEY=<sua chave>
   pnpm exec supabase secrets list
   ```
   Confira que `APP_ORIGINS` e `PURGE_TRASH_SECRET` continuam os do ambiente.
3. `pnpm exec supabase db push`.
4. Deploy das funções (acima). Depois, abra Estatísticas → Valor da biblioteca: a primeira atualização leva alguns minutos (a Steam é consultada a ~1 jogo por segundo); o painel avisa quando falta e retoma sozinho.
5. Informe o que você pagou em **Quanto paguei?** para o custo por hora deixar de ser estimado.
6. **Pendente da Fase 13:** em Authentication → Email, ligue **"Require current password when updating"** se ainda não estiver.

## Prints (`docs/relatorios/img/`, desktop e mobile)
`f14-valor` (painel), `f14-valor-loja` (filtro por loja), `f14-quanto-paguei`, `f14-wishlist` (preços e "Em promoção") e `f14-jogo` (Sobre o jogo). Os prints foram tirados num ambiente sem a função `prices-refresh` no ar, por isso o painel mostra "Atualizando preços…" ou "Não foi possível atualizar" sobre os valores gravados.

## Testes executados
- **pgTAP:** suíte completa passando (59 arquivos, 1584 testes), incluindo `319_precos_fundacao` (escrita só pela service_role, fila, validações, leitura só de catálogo), `320_importar_como_demo` e `321_valor_biblioteca` (custo em 4 camadas, demos fora, moeda diferente, por loja, isolamento entre usuários, sugestão nunca gravada).
- **Vitest:** 733 passando (painel, ordenação, filtro por loja, "Quanto paguei?", wishlist com preços, página do jogo, perfil). ESLint, tsc e Prettier limpos.
- **Integração (CI):** `prices-refresh` contra a Steam e o ITAD **simulados** (cache de 1 dia, 429 com `Retry-After`, jogo sem preço, BRL), com limpeza do catálogo ao final para não interferir nos outros arquivos.
- **Playwright (`valor-biblioteca`):** painel, filtro por loja, "Quanto paguei?", wishlist e página do jogo, em desktop e mobile (passou localmente e no CI).

## Não validado
- **ITAD real:** a documentação oficial não pôde ser lida durante o trabalho (a página recusou o acesso). Os nomes dos campos seguem o que se conhece da API e o leitor é estrito; **valide com a chave real** no primeiro uso. Se um campo diferir, o jogo fica "sem preço do ITAD" (sem quebrar) e o ajuste é pequeno, num único arquivo.
- **Steam real:** `appdetails` é público mas **não documentado oficialmente**; o formato pode mudar. A função falha com calma e a ADR-069 registra o risco.
- Edge Functions rodaram só no CI (o runtime local estava parado).

## Decisões e limites
- Só informamos: preço de loja nunca altera status, conclusão, nota nem gera XP.
- Sem links de afiliado; só a página oficial da loja ou do ITAD, com a atribuição "Preços: IsThereAnyDeal · Steam".
- "Preço médio" ignora jogos grátis; o custo por hora é a soma dos custos dividida pela soma das horas, nunca a média das médias.
- Alerta de preço por e-mail ou push ficou no backlog.
