# Fase 8 — Gamificação

A Fase 7 foi revisada e **aprovada** (relatório `docs/relatorios/FASE-7.md`; listas, wishlist, Hall completo e ADR-047/048/049 aprovados). Você está autorizado a executar a **Fase 8** do `docs/13-ROADMAP.md`, e somente ela, conforme a **ADR-028**, o doc 11 e o doc 04 §10.

## Autorização e economia de uso

Mesmas regras das fases anteriores: dúvida técnica → opção mais segura e alinhada às ADRs, registre e siga, **sem** o diálogo de perguntas. Pare só por decisão de produto real, CI vermelho que você não consiga corrigir ou ação manual do dono. Siga de uma etapa para a outra sem esperar.
Edições pontuais, commit e push a cada parte estável, sem scripts grandes de edição.

## Ajustes vindos da revisão da Fase 7 (fazer na 8A)

1. **Datas reais.** As migrations da Fase 7 têm carimbos à frente da data real (`20261024…`, `20261025…`, `20261026…`, criadas em 2026-10-22) e o relatório diz "Concluída em 2026-10-26". Migrations aplicadas são imutáveis, então **não renomeie** as que já existem. A partir de agora:
   - toda migration nova tem carimbo **maior que o da última** existente (hoje `20261026090000`). Se o carimbo gerado pela data real for menor, use o próximo após a última;
   - crie uma checagem no CI (script pequeno em `scripts/` + passo no job App ou Banco) que falha se uma migration nova ordenar antes da última da `main`;
   - relatórios e roadmap usam a data real (`date`), e você corrige a data do relatório e do roadmap da Fase 7.
2. **Honestidade sobre o que a conclusão expõe.** Pelo doc 04, `notes`, `rating` e `duration_seconds` de `game_completions` são **visíveis junto com a conclusão**: quem a RLS deixa ler a conclusão consegue ler essas colunas pela API. O Hall público só não as pede. Não mude o modelo agora, porque isso exige ADR. Faça só isto:
   - no formulário de conclusão, perto de Nota/Notas, explique em uma linha que esses campos aparecem para quem pode ver a conclusão (com a visibilidade efetiva atual);
   - no `FASE-7.md` e na ADR-049, troque "ficam de fora" por "não são exibidos no perfil, mas são visíveis pela API para quem pode ler a conclusão (doc 04)";
   - registre em `docs/13-ROADMAP.md`, na Fase 9 (Social), a pendência de reavaliar notas de conclusão em tabela privada antes de amigos existirem.
3. **Rótulo da estante.** "2 zerados · 1 replay" soma o replay nos zerados e confunde. Use "2 conclusões · 1 replay · 1 em co-op" (ou "1ª vez: 1 · replays: 1"), com teste.

## Etapas (uma branch e um PR por etapa; merge squash só com CI verde)

### 8A — XP e níveis (`feat/xp`)

Registre a **ADR-050** (regras de XP, compensação e curva) antes do código.

- **Tabelas** do doc 04 §10: `xp_rules`, `xp_events` [E], `levels`, `user_levels` (cache). Grants explícitos (ADR-038): o cliente **só lê** o próprio ledger e o próprio nível; nenhuma escrita. Entram no `private.personal_data_registry` (export e exclusão).
- **`private.grant_xp(rule_key, source_type, source_id)`**: única porta de concessão, chamada pelas RPCs de domínio na mesma transação. Valor sempre de `xp_rules`. Idempotente por `UNIQUE(user_id, rule_key, source_id) WHERE amount > 0`. **Teto diário pela data de registro** (fuso do usuário), não pela data do fato.
- **Regras iniciais** (valores na ADR-050, pensados para progresso sem grind):
  - jogo adicionado;
  - primeira vez em `PLAYING`;
  - sessão com duração mínima, com teto diário;
  - conclusão e replay concluído;
  - momento e captura, com teto diário;
  - lista criada, com teto baixo.
- **Nunca geram XP:**
  - importação, ou qualquer `origin` diferente de `MANUAL`;
  - edições;
  - mudança de status que não seja a primeira em `PLAYING`;
  - fusão de jogos;
  - "Comprei" da wishlist (já gera pelo jogo adicionado).
- **Lixeira e compensação:**
  - mover a fonte para a lixeira gera evento compensatório (`amount` negativo, `voids_event_id`);
  - restaurar devolve o XP sem violar a unicidade (defina o mecanismo na ADR-050);
  - o XP líquido de uma fonte nunca passa do valor da regra, por mais que se repita lixeira → restaurar;
  - o expurgo físico não mexe no ledger.
- **Histórico existente:** um `private.rebuild_xp(user_id)` (só service role / migration) que reprocessa as fontes manuais existentes **pela ordem de `created_at`, aplicando os mesmos tetos por data de registro**. Ele roda uma vez na migration para todos os usuários e serve também para provar que o cache `user_levels` é reconstruível.
- **Curva de níveis**:
  - acessível no começo e mais lenta depois;
  - simule com o demo e com o usuário de carga (`stats:load`) e mostre a tabela na ADR;
  - meta: alguém com a biblioteca do demo chega a um nível de dois dígitos baixos, sem precisar de meses.
- **UI**:
  - nível e barra de XP no cabeçalho/perfil;
  - página "Seu progresso" com o histórico de XP, mostrando o motivo legível de cada evento e as compensações;
  - aviso discreto ao subir de nível;
  - nada de moeda, loja, ranking, sequência diária ou pressão para voltar (ADR-028).

### 8B — Medalhas da plataforma (`feat/medalhas`)

- `platform_achievements`, `achievement_tiers` (`BRONZE`, `SILVER`, `GOLD`) e `user_platform_achievements` [E], com `evidence jsonb`, que registra a origem quando entra dado importado.
- **Avaliadores SQL por `criteria_key`**:
  - usam as mesmas agregações do doc 18 (ADR-031), sem DSL genérica;
  - são idempotentes;
  - são chamados ao fim das RPCs relevantes e por um `private.evaluate_achievements(user_id)` reconstruível;
  - desbloqueio nunca é revogado por edição posterior. Se o critério deixar de valer, registre na ADR o que acontece; a sugestão é manter, porque é histórico.
- **Catálogo inicial**: cumulativo, alcançável, sem prazo nem sequência diária. Limiares na ADR-051. Sugestões, ajuste os nomes ao tom do produto:
  - Zerador (conclusões);
  - Replay (replays concluídos);
  - Squad (conclusões em co-op; é a cara do dono, com Borderlands 2 esperando o grupo);
  - Cronista (momentos);
  - Fotógrafo (capturas);
  - Curador (listas com jogos);
  - Explorador (gêneros distintos com conclusão);
  - Multiplataforma (plataformas distintas com conclusão);
  - Guardião da biblioteca (jogos na biblioteca).
- "Anfitrião — trouxe amigos" depende do Social: defina a medalha, mas deixe-a `active = false` até a Fase 9.
- **UI** página Medalhas:
  - medalhas obtidas e por obter, com progresso ("7 de 10");
  - tier atual e o próximo;
  - descrição curta e data do desbloqueio, no estilo "**Squad Bronze** — Zerou 1 jogo em co-op".
- Medalhas **não** são conquistas do jogo (doc 07) e não aparecem misturadas com elas.

### 8C — Recompensas e vitrine (`feat/recompensas`)

- `rewards` (`TITLE`, `AVATAR_BORDER`, `BADGE`) desbloqueadas por nível ou por tier, `user_rewards` [E] e `profile_showcase` (slots 1–6).
- `profiles.equipped_title_reward_id` e `equipped_border_reward_id`: **SET NULL**, alterados só pela RPC `equip_reward`, que valida o desbloqueio no banco. A vitrine é escolhida por RPC própria, que valida que a medalha é do usuário.
- **Assets próprios**:
  - bordas em SVG/CSS na paleta preto/grafite/âmbar (bronze, prata e ouro, mais algumas de nível);
  - títulos em texto, por exemplo "Guardião Iniciante" e "Zerador Veterano";
  - nada copiado de jogos ou marcas.
- **Perfil e perfil público**:
  - título e borda aparecem no perfil;
  - vitrine e medalhas seguem `achievements_visibility` (padrão PRIVATE; efetiva = a mais restritiva);
  - anônimo só vê com PUBLIC;
  - tabelas legíveis por terceiros sem colunas privadas.
- **Feed**: a Fase 9 cria as atividades (ADR-035). Agora só garanta que desbloqueio de nível e de medalha têm data e fonte para virar atividade depois. Não crie feed.

## Testes

- **pgTAP**:
  - inserção direta em qualquer tabela de gamificação falha (cliente e anônimo);
  - repetir a mesma fonte não duplica XP;
  - teto diário contado pela data de registro (100 conclusões retroativas no mesmo dia);
  - importação e edição não geram XP;
  - lixeira → compensação → restaurar, sem passar do valor da regra;
  - `rebuild_xp` reproduz exatamente o `user_levels`;
  - avaliação de medalhas idempotente, com `evidence` de importação;
  - `equip_reward` recusa recompensa não desbloqueada e recompensa de outro usuário;
  - A×B e anônimo com cada valor de `achievements_visibility`;
  - snapshot de grants (`002`) e registro de dados pessoais atualizados;
  - checagem de ordem das migrations.
- **Vitest**: barra de XP, histórico com compensação, medalhas com progresso, equipar título e borda, vitrine, rótulo da estante.
- **Playwright**: registrar uma conclusão → XP no histórico → subir de nível; desbloquear medalha → equipar título e borda → aparecem no perfil; visitante não vê a vitrine com `achievements_visibility` PRIVATE.
- **Prints** (desktop e mobile) com o demo, que continua com a verdade do dono (doc 15/17) e ganha XP e medalhas pelo `rebuild`, sem nada inventado:
  - Seu progresso;
  - Medalhas;
  - Perfil com título, borda e vitrine;
  - perfil público visto por anônimo.

## Ao terminar cada etapa

Resumo curto: link do PR, o que entrou e status do CI.

## Ao terminar a fase

Escreva `docs/relatorios/FASE-8.md` (com prints e a tabela da curva), marque a Fase 8 no roadmap com a data real, PR e merge. Depois **pare**.
