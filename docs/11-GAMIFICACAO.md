# 11 — Gamificação

> ADR-028. Tabelas no doc 04 §10. Implementação na fase de Gamificação (doc 13).

## Objetivo

Dar sensação de progresso sem criar grind excessivo e sem economia virtual.

## XP

### Fontes possíveis

Adicionar jogo, iniciar jogo, sessão, conclusão, replay concluído, conquista do jogo, captura, momento, coleção, medalha e interação social válida. Valores e tetos são definidos em `xp_rules` na fase de Gamificação. **Regras iniciais (Fase 8A):** jogo adicionado, primeira vez jogando, sessão de 15 min ou mais, conclusão, replay concluído, momento, captura e lista criada, com os valores e tetos da ADR-050.

### Ledger

```text
xp_events
- user_id
- rule_key       (→ xp_rules)
- source_type
- source_id
- amount         (vem da regra; negativo em compensação)
- voids_event_id
- created_at
```

Nunca `profile.xp += 10`.

### Anti-abuso

- O cliente nunca informa a quantidade nem insere eventos.
- Concessão apenas por `grant_xp(rule_key, source_type, source_id)` chamada pelas RPCs de domínio.
- Idempotência: `UNIQUE(user_id, rule_key, source_id)`.
- Tetos por período contados pela **data de registro**, não pela data do fato (cadastrar 100 conclusões retroativas não gera 100× XP no dia).
- Edições nunca geram XP.
- Excluir a fonte gera evento compensatório.
- **Importação nunca gera XP por item.** Exceção única (ADR-066): marcos de tamanho da biblioteca (10, 25, 50, 100, 200, 350, 500, 750 e 1000 jogos), de qualquer origem, rendem XP uma vez por marco, pela regra `LIBRARY_MILESTONE` com valores da tabela `library_milestones`; não são compensados se a biblioteca encolher e valem retroativamente.
- Sessões com duração mínima e teto diário.

## Níveis

`levels(level, xp_required)`; `user_levels` é cache reconstruível. A curva é definida na fase de Gamificação, depois de mapear as fontes. A progressão deve ser acessível. **Curva (ADR-050):** `xp_required(L) = 10 × (L² − 1)`, níveis 1 a 100. `user_level_ups` guarda a primeira vez em cada nível.

**Mascotes (ADR-123):** `xp_required(N) = ritmo × (N² − 1)`, níveis 1 a 30, com ritmo 2 (incomum), 3 (rara e especial), 4 (épica e única) ou 5 (lendária). O XP é o mesmo do ledger, contado nos períodos em que o mascote esteve com a pessoa.

## Medalhas da plataforma

No estilo "**Anfitrião Bronze** — Trouxe 1 amigo": ícone, nome, tier, descrição curta.

- `platform_achievements` (definição, categoria, `criteria_key`) + `achievement_tiers` (`BRONZE`, `SILVER`, `GOLD`, com limiar).
- Avaliadas no servidor, de forma idempotente, usando as agregações do doc 18.
- Critérios **cumulativos** (1/5/10 conclusões, 3 jogos em co-op, 10 momentos…); sem sequência diária obrigatória nem prazo.
- **Podem considerar dados importados** (a origem fica registrada em `evidence`).
- Limiares definidos na fase de Gamificação; devem ser alcançáveis sem grind.

Medalhas da plataforma são diferentes das **conquistas do jogo** (doc 07).

## Recompensas

| Tipo | Uso |
|---|---|
| `TITLE` | título exibido no perfil |
| `AVATAR_BORDER` | borda/moldura da foto de perfil |
| `PROFILE_BANNER` | banner de fundo do cabeçalho do perfil (Fase 13A): seis cenas próprias em 3D (`scripts/arte/banners.py`), desbloqueadas por nível (4, 8, 15, 25, 40 e 60) |
| `CHARACTER_SKIN` | skin completa do personagem (ADR-094): missão escolhida (ADR-125), evento ou presente. Quem ganhou usa também cada parte dela com outras roupas (ADR-122), menos nos quatro personagens inteiros |
| `CHARACTER_AURA` | efeito em volta do personagem, com qualquer roupa (ADR-095), por missão escolhida ou presente |
| `CHARACTER_STAND` | pedestal debaixo do personagem, com qualquer roupa, por missão escolhida ou presente (ADR-125) |
| `ROOM_DECOR` | decoração da sala do Salão, uma por vez, via `set_room_decor` (ADR-095) |
| `KEEPSAKE` | cartão com um retrato da jornada no dia em que foi ganho (ADR-095) |
| `CHARACTER_PET` | mascote ao lado do personagem, por missão, via `claim_skin` (ADR-097). Tem nível próprio, de 1 a 30, com o XP ganho enquanto está com a pessoa; o nível abre coleira (10), sela e montaria (20) e armadura (30) (ADR-123) |
| `BADGE` | medalha exibível na vitrine do perfil |

- Desbloqueadas por nível, por tier de medalha, por missão, em evento ou em presente. **Edição única** é o que veio de uma festa que não se repete (ADR-095).
- **Raridade** (ADR-096, ADR-125, `rewards.rarity`): Incomum, Rara, Épica e Lendária dizem o tamanho da missão (dias, semanas, um mês ou dois, uma estação); Edição única é de evento e Especial é o que tem história no app (ADR-123). Peça livre não tem selo.
- **Missão escolhida** (ADR-125): uma por trilha (skin; mascote; efeito ou pedestal), as três ao mesmo tempo. Só conta o que aconteceu e foi registrado com ela escolhida, sem importação. Trocar guarda o que já foi feito; não há prazo. O nível abre algumas missões (`min_level`) e não entrega skin.
- Equipar (título, moldura, banner, vitrine) somente via `equip_reward`, que valida o desbloqueio no banco.
- O **banner** equipado mora em `profile_banners` e é visível conforme `achievements_visibility` (como a vitrine), e não pelo cartão do perfil.
- Desbloqueios podem gerar atividade (doc 10), conforme as preferências do usuário.

## Fora de escopo (até nova ADR)

- moeda virtual, compra ou loja;
- Premium ou limitação de funções básicas para monetizar;
- ligas com rebaixamento e rankings competitivos;
- missões diárias com pressão de retorno.

Missões leves (ex.: desafio pessoal do mês, escolha 1 de 3) podem ser avaliadas no futuro por ADR própria.
