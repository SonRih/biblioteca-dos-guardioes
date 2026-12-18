# ADR-071 — Companheiros de jornada (Salão dos Heróis)

- **Status:** APROVADA
- **Data:** 2026-12-18
- **Decisão de origem:** Fase 14.2 (`docs/PROMPT-FASE-14.2.md`), Etapa 14.2A
- **Relacionadas:** ADR-014 (participantes), ADR-035 (visibilidade), ADR-070 (importador de zerados), doc 04, doc 06 §3, doc 18 regra 19

## Contexto

O formulário de conclusão só oferecia amigos do app ou um nome solto, digitado de novo a cada conclusão. O dono joga com pessoas que não usam o app (SonecaDC, SamuraiK, Gih): quer cadastrá-las uma vez, escolhê-las sempre e ver com quem mais zerou.

## Decisão

1. **Tabela `companions` [S]**, privada do dono: `name` (1–80), `nickname`, `note` (≤ 280), `color` (`#rrggbb`), `icon` (≤ 8), `linked_user_id` (amigo do app, opcional) e colunas padrão de sincronização. `name_key` (coluna gerada: minúsculas, sem acento, espaços colapsados) com **unicidade por usuário** entre os não apagados. Leitura direta só do dono (RLS); **toda escrita por RPC** (`save_companion`, `merge_companions`, `link_companion`, `delete_companion`), que aplicam as regras de nome, junção e amizade. Online-only nesta fase (não entra no pull offline).
2. **`completion_participants.companion_id`** referencia o companheiro (`ON DELETE SET NULL`). `display_name` continua como o **texto "da época"**: o histórico não muda quando o companheiro é renomeado ou juntado.
3. **Um gatilho `BEFORE INSERT`** cria ou reaproveita o companheiro por nome normalizado para todo `GUEST` novo. Assim `save_completion`, a importação e qualquer outro caminho passam a funcionar sem mudar a assinatura de nenhuma função. Os `GUEST` existentes viram companheiros por **backfill idempotente**, juntando grafias iguais (sem diferenciar maiúsculas e acentos) do mesmo usuário, com a grafia mais usada.
4. **Companheiro ligado a amigo.** `link_companion` só liga a amigo aceito e sem bloqueio, e um amigo só liga a um companheiro. Marcar um companheiro ligado numa conclusão **segue o fluxo de convite com aceite** (ADR-014, 9B): o app envia o `friendId`, não um nome. A ligação só vale enquanto forem amigos (as leituras checam amizade e bloqueio na hora). Companheiro só por nome nunca aparece para terceiros.
5. **Junção.** `merge_companions(from, into)` repassa as participações, mantém uma só participação por conclusão, preserva a ligação com amigo quando só um dos dois tinha (dois amigos diferentes é recusado) e remove o `from`. Repetir é idempotente. **Apagar** só vale para quem não tem conclusões; os outros devem ser juntados (o histórico nunca perde o nome).
6. **Estatística "Com quem mais zerou"** (doc 18, regra 19) agrupa por companheiro (nome atual), soma o amigo ligado que confirmou a participação e continua contando **uma vez por conclusão**; cada item traz `companion_id`, e o app abre a página do companheiro.
7. **Importação (14.1).** "Com quem" casa com os companheiros pelo nome; nomes novos viram companheiros e aparecem na prévia (`new_partners`). Com companheiros e modo **vazio ou solo**, a prévia **sugere co-op online** (troca rápida para local ou solo). Em conclusão já registrada, o modo só é completado quando ela veio de importação e ainda é solo; escolha do dono (solo explícito) nunca é sobrescrita.
8. **UI.** Página **Salão dos Heróis** (`/companheiros`, no menu "Mais" e linkada em Amigos) com lista, quantas conclusões e jogos, página do companheiro (jogos clicáveis, editar, ligar a amigo, juntar, apagar). O formulário de conclusão usa um **seletor** com busca, "+ Novo companheiro" e amigos do app marcados "no app".

## Consequências

- Migrations `20261119090000_companheiros.sql` e `20261120090000_import_modo_companheiros.sql`; LGPD: `companions` entra no registro de dados pessoais e na exportação.
- A lista de companheiros não funciona offline (como as plataformas personalizadas, ADR-067); a conclusão em si continua offline e cria o companheiro ao sincronizar.
- Risco: renomear um companheiro muda o nome nas estatísticas, mas não o texto histórico de cada conclusão.
