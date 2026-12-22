# Relatório da Fase 14.4 — Zerados mais compacto e Salão dos Heróis de verdade

Data: 2026-12-22. Três etapas, cada uma com PR e CI verde: 14.4A (#115), 14.4B (#116) e 14.4C (#117). Decisões: **ADR-079** e **ADR-080**; doc 18 regra 35.

A fase foi executada pelo **revisor**, a pedido do dono (que estava fora de casa), direto no GitHub, com o CI como ambiente de testes do banco e do E2E. Os tipos do banco foram escritos à mão e conferidos pelo passo `db:types` do CI.

## O que entrou

### 14.4A — Zerados compacto (#115)

- **Compacta (padrão):** capa menor; 3 colunas no celular, 4–5 no notebook, 6 em telas largas e 8 a partir de 1800 px. Selo "2×" só com replay, ícone de co-op com rótulo acessível, título em até 2 linhas e uma linha com data da última · tempo · nota. Sem captura.
- **Detalhada:** o card de antes; a captura só aparece no foco ou ao passar o mouse, nunca no celular.
- Escolha **lembrada por usuário neste aparelho** (localStorage, como o lembrete da ADR-060).
- Sem migration.

### 14.4B — Cadastro completo do herói (#116, ADR-079)

- Diálogo único **Novo herói / Editar herói**: nome, apelido, foto (mesmo recorte do perfil), cor, ícone, observação e "É seu amigo no app?" (opcional). O recorte abre no lugar do diálogo e o que foi digitado continua.
- **Foto privada:** bucket `companion-photos` (2 MB, JPEG/PNG/WebP) só do dono; recodificada no navegador (sem EXIF/GPS); URL assinada de 1 h; nunca aparece para outras pessoas.
- `set_companion_photo` liga só arquivo já enviado, na pasta do dono, e devolve a anterior; órfãs com mais de 1 dia saem no expurgo diário; a exclusão da conta apaga o bucket.

### 14.4C — Salão redesenhado (#117, ADR-080)

- **Herói em destaque:** o fixado pelo dono ("Destacar") ou quem tem mais jogos diferentes zerados juntos nos últimos 12 meses.
- **Galeria** com foto, nível de parceria, jogos e conclusões, último zeramento; ordenar por nível, mais recente ou nome.
- **Nível de parceria por jogos diferentes zerados juntos** (decisão do dono, 19/12): Conhecido 1 · Companheiro 3 · Parceiro de batalha 8 · Aliado lendário 15 · Irmão de jornada 30, com a barra até a próxima. Replay conta uma vez. Sem XP nem medalha.
- **Números da parceria:** heróis, jogos zerados com alguém, tempo para zerar junto (só o informado, com a contagem) e taxa de co-op (com numerador e denominador).
- **Últimos zeramentos juntos** (5) e **página do herói** com o mesmo cabeçalho e a linha do tempo por ano.
- **Fora, de propósito:** presença online, nível de jogador de terceiros, porcentagem de amizade e artes de terceiros.

## Para o dono aplicar (depois da 14.3)

1. `pnpm exec supabase db push` — migrations novas desta fase: `20261129090000_herois_cadastro`, `20261130090000_salao_redesenho` (o bucket `companion-photos` é criado pela migration).
2. `pnpm exec supabase functions deploy` (mudou `delete-account`).

## Testes

- Vitest completo local: 848/848; typecheck, lint e prettier locais.
- pgTAP `331_herois_cadastro` (bucket e RLS por pasta, `set_companion_photo`, expurgo) e `332_salao_redesenho` (nível por jogos diferentes, números, destaque único, isolamento entre usuários): CI.
- E2E `jornada` (Zerados compacto e detalhado) e `companheiros` (Salão com destaque), com prints `111b-zerados-detalhado`, `f144-salao` e `f144-heroi` sob `E2E_SCREENSHOTS=1`: CI.

## Pendências

- Os números do Salão ainda não abrem a lista de jogos (regra 31) e a página do herói não mostra a dificuldade da 14.3A.
- Avatares genéricos próprios para escolher (opcional da 14.4B) ficaram de fora.
- Validação visual no site real depende do `db push`.
