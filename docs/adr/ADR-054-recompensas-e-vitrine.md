# ADR-054 — Recompensas, equipar e vitrine; medalhas visíveis pela seção Medalhas

- **Status:** APROVADA
- **Data:** 2026-10-22
- **Decisão de origem:** Fase 8, Etapa 8C (decisão técnica dentro do escopo autorizado). O número vem depois de 052 e 053, já reservadas à Fase 8.5.
- **Relacionadas:** ADR-028, ADR-018, ADR-035, ADR-037, ADR-050, ADR-051, doc 04 §5 e §10, doc 11

## Contexto

A ADR-028 prevê recompensas (`TITLE`, `AVATAR_BORDER`, `BADGE`) desbloqueadas por nível ou tier, `equip_reward` validando o desbloqueio no banco, uma vitrine no perfil e medalhas que seguem `achievements_visibility`. A fase pede assets próprios e tabelas legíveis por terceiros sem colunas privadas.

## Decisão

1. **Catálogo inicial (22 recompensas):**
   - **Títulos por nível:** Guardião Iniciante (2), Aprendiz (5), Dedicado (10), Veterano (20), Lendário (40), Ancestral (75).
   - **Títulos por tier:** Zerador Veterano (Zerador Prata), Mestre Zerador (Zerador Ouro), Sempre de Volta (De novo! Prata), Parceiro de Squad (Squad Bronze), Alma do Squad (Squad Ouro), Explorador de Mundos, Cronista da Jornada, Olhar de Fotógrafo, Curador de Estantes e Guardião do Acervo (Prata de cada medalha).
   - **Bordas:** Grafite (nível 3), Bronze (10), Prata (25), Ouro (50), Âmbar (Zerador Ouro) e Squad (Squad Prata). São CSS próprio na paleta preto/grafite/âmbar, sem imagem de terceiros.
   - Cada recompensa tem **exatamente uma** regra de desbloqueio (CHECK: nível, ou medalha + tier).
2. **`BADGE` fica reservado.** A vitrine mostra as próprias medalhas (`profile_showcase` → `user_platform_achievements`, doc 04), e não um item à parte. O tipo existe no enum para não exigir migration de enum depois.
3. **Desbloqueio** em `user_rewards` [E]:
   - triggers por comando em `user_level_ups` e `user_platform_achievements` chamam `private.unlock_rewards`, e a migration roda para todos;
   - nunca é revogado (cair de nível ou perder o critério não tira o título), como as medalhas (ADR-051 §4);
   - data e fonte ficam para a atividade futura (ADR-035).
4. **Equipar:**
   - `equip_reward(type, reward_id | null)` (definer) só aceita `TITLE` e `AVATAR_BORDER`, do tipo pedido e desbloqueados por quem chama (`42501` em qualquer outro caso);
   - `profiles.equipped_*` são `SET NULL` e não têm grant de UPDATE ao cliente;
   - **título e borda fazem parte do cartão do perfil** (doc 04 §5): aparecem para quem vê o cartão. Isso não revela nada além de que a pessoa escolheu exibi-los.
5. **Vitrine.** `set_showcase(ids[])` troca a vitrine inteira: até 6 medalhas, sem repetir, todas do próprio usuário (`42501`). A ordem do array é a ordem dos slots. Escrita direta não é concedida.
6. **Visibilidade das medalhas e da vitrine:**
   - `can_view(user_id, achievements_visibility, viewer)`. O padrão é PRIVATE; com FRIENDS, até a Fase 9 ninguém é amigo; o anônimo só vê com PUBLIC.
   - O catálogo (`platform_achievements`, `achievement_tiers`, `rewards`) passa a ser legível por anônimos.
   - **`evidence` não é exposta:** o valor exato pode contar itens privados (por exemplo, 30 conclusões quando só 5 são públicas). Terceiros, e o próprio cliente, leem `user_platform_achievements` por grants de coluna sem `evidence`. O dono a recebe no export (LGPD).
7. **Leitura do dono:** `my_rewards()` traz o catálogo com o que foi desbloqueado e o que está equipado. As recompensas de medalha inativa ficam de fora.

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Título e borda pela seção Medalhas | o cartão é mínimo e público entre autenticados; esconder a borda no avatar complicaria cada lugar que mostra o avatar |
| `BADGE` como recompensa equipável | duplicaria a medalha; a vitrine já mostra a própria medalha |
| `evidence` legível por terceiros | revelaria contagens de itens privados |
| Revogar a recompensa quando o nível cai | punitivo; o desbloqueio é histórico |

## Emenda — banner do perfil (Fase 13A)

- Nova categoria `PROFILE_BANNER` (valor de enum entra numa migration própria, pois só pode ser usado depois do commit), seis banners de arte própria em SVG/CSS (`banner-graphite`, `-ember`, `-library`, `-constellation`, `-gold`, `-aurora`), desbloqueados por nível 4, 8, 15, 25, 40 e 60.
- O banner equipado fica em **`profile_banners`**, e não em `profiles`: a visibilidade dele segue `achievements_visibility` (como a vitrine), enquanto `profiles` é o cartão mínimo. `equip_reward` aceita o novo tipo e valida o desbloqueio no banco; o cliente não escreve na tabela.
- Alternativa descartada: coluna em `profiles` + grants por coluna. Mudaria o grant de uma tabela legível por todos e arriscaria o cartão.
- Recorte da foto: janela própria em canvas (zoom, arrastar, pinça, teclado), sem biblioteca nova, então sem ADR de dependência.

## Emenda — arte dos banners (25/12/2026)

O dono achou os banners genéricos. As seis artes de nível e o Eclipse 2026 foram refeitas em 3D (`scripts/arte/banners.py`), cada uma com um lugar próprio. Nomes, níveis (4, 8, 15, 25, 40 e 60), `asset_ref` e banco não mudam: quem já tinha um banner recebe a arte nova.

## Consequências

- `user_rewards` e `profile_showcase` entram no registro de dados pessoais.
- O snapshot de grants inclui os grants por coluna de `user_platform_achievements`.
- A Fase 9 cria as atividades a partir de `user_level_ups`, `user_platform_achievements` e `user_rewards`, que já têm data e fonte.
