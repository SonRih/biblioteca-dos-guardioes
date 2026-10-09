# 08 — Integrações

> ADRs: 004, 011, 016, 017, 034.

## Princípio

Integrações são fontes externas. O modelo interno é soberano. Integrações **sugerem**; o usuário decide.

## Manual

Funciona sem nenhuma integração, com as mesmas capacidades.

## Posse dos dados

| Dono | Dados |
|---|---|
| Usuário | biblioteca, status e histórico, sessões, conclusões, participantes, notas, avaliação, capturas, momentos, wishlist, coleções, visibilidade, preferências de inclusão de tempo |
| Catálogo | metadados, gêneros, plataformas, capas, refs externas, relações entre jogos |
| Integração | conta conectada, credenciais (Vault), staging da biblioteca externa, snapshots de tempo da fonte, conquistas do jogo vindas da fonte, sugestões, observações de preço |

## Fluxo

```text
Adaptador (Edge Function)
 → external_library_entries (staging)
 → matching (ref externa exata = vínculo; título = sugestão)
 → import_suggestions
 → aceite do usuário (individual ou em lote)
 → user_games / conclusões / etc. com origin = IMPORT ou SUGGESTION_ACCEPTED
```

Sem confirmação, a integração grava apenas **dados da fonte**: snapshots de tempo e conquistas do jogo.

Exemplos de sugestão: "A Steam indica que você desbloqueou a conquista final — marcar como concluído?"; "Encontramos 120 jogos novos — importar como Backlog?".

## Regras

- Nunca alterar status, conclusões, notas ou avaliações.
- Nunca inferir status por horas ou atividade recente.
- Importação nunca gera XP; medalhas podem considerar dados importados.
- Capturas nunca são importadas.
- Desconectar: credenciais apagadas, conta `DISCONNECTED`; dados pessoais intactos; staging removido ou mantido por escolha do usuário; `origin` preservado.

## IGDB

Busca e enriquecimento: capa, banner, metadados, plataformas, gêneros, desenvolvedora e lançamento. Cria itens de catálogo **sob demanda**. Não é requisito para abrir a biblioteca. Chaves de API apenas em Edge Functions.

## Futuras fontes

| Fonte | Pode fornecer |
|---|---|
| Steam, GOG, Epic | biblioteca, tempo por fonte, conquistas do jogo |
| Playnite | biblioteca e tempo (fonte agregadora; excluída do total quando houver fonte específica) |
| Preços | menor preço histórico e preço atual (ADR-034) |

### Preços (pesquisa na fase de Integrações)

O dono do produto quer avaliar o **SteamDB**. Verificar se há API oficial e termos de uso compatíveis; comparar com alternativas (ex.: IsThereAnyDeal). Raspagem sem permissão não é aceitável. Dados vão para `price_observations` e nunca sobrescrevem os campos manuais da wishlist. Alerta de preço na faixa desejada é funcionalidade futura.

## Adaptadores e portas

Cada integração tem adaptador próprio em `src/infrastructure` (cliente) e/ou `supabase/functions` (servidor), implementando portas do domínio: `GameMetadataSource`, `LibrarySource`, `PlaytimeSource`, `PriceSource`. Não espalhar lógica de API por componentes React.

## Matching

Identificar que fontes diferentes representam o mesmo jogo sem confiar só no título: ref externa → título normalizado + ano + plataforma (sugestão) → decisão do usuário (ADR-011).

## Falhas

Se uma API externa estiver indisponível:
- o aplicativo continua funcionando;
- o cache continua servindo;
- a sincronização pode ser reprocessada com backoff e limite (sem loops);
- falhas ficam visíveis em **Configurações → Saúde das conexões** (status, última sincronização, último erro).
