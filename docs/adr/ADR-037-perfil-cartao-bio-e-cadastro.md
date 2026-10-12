# ADR-037 — Perfil: cartão mínimo, bio em tabela própria e dados iniciais do cadastro

- **Status:** APROVADA
- **Data:** 2026-10-12
- **Decisão de origem:** Fase 1, Etapa 1A (lacunas do doc 04 respondidas pelo dono do produto)
- **Relacionadas:** ADR-018, ADR-019, ADR-030

## Contexto

O doc 04 colocava `bio` em `profiles`. Mas `profiles` precisa ser legível por qualquer usuário autenticado (cartão mínimo, ADR-018 item 6), enquanto a bio segue `profile_visibility`, que nasce `PRIVATE`. Isso viola o princípio "tabelas legíveis por terceiros não têm colunas privadas" (ADR-018 item 5, doc 04 §1). Uma view com `security_invoker` não resolve, porque a RLS da tabela continua valendo; uma view sem ela é proibida.

Além disso, o trigger de cadastro precisa preencher `username` (NOT NULL, único, `[a-z0-9_]{3,30}`) e `display_name` (NOT NULL), e o doc 04 não dizia de onde esses valores vêm.

## Decisão

1. **`profiles` é só o cartão mínimo:** `id`, `username`, `display_name`, `avatar_path`, `created_at`, `updated_at`. Legível por autenticados; por anônimos só quando `profile_visibility = PUBLIC`.
2. **A bio vai para `profile_bios`** (`user_id` PK → `profiles` **CASCADE**, `bio` ≤ 500 NULL, texto puro), com leitura por `can_view(user_id, profile_visibility, auth.uid())`. O dono só edita `bio`; a linha é criada no cadastro.
3. **Dados iniciais do cadastro:** o trigger em `auth.users` usa `raw_user_meta_data.username` e `raw_user_meta_data.display_name` enviados pelo formulário, **se válidos**:
   - `username`: aparado e convertido para minúsculas; precisa casar com `[a-z0-9_]{3,30}` e estar livre;
   - `display_name`: aparado, 1–60 caracteres, sem caracteres de controle.
4. Quando ausentes ou inválidos, usa placeholder: `username = guardiao_` + 8 hex aleatórios (nova tentativa em colisão) e `display_name = Guardião`. **O cadastro nunca falha** por username indisponível; o usuário o troca no onboarding (Fase 2).
5. Nada é derivado do e-mail nem do nome do provedor OAuth (Google), para não expor PII a outros usuários sem consentimento.
6. O trigger só roda na criação: mudanças posteriores em `user_metadata` não afetam o perfil.

## Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Bio em `profiles`, leitura de terceiros só por RPC | até a Fase 3/9, B não veria nem o cartão de A; as RPCs teriam de reimplementar a RLS |
| Grants por coluna (sem SELECT em `bio`) | o próprio dono não leria a bio sem uma RPC |
| Username só por placeholder | o formulário de cadastro não poderia definir o username |
| Usar o nome do Google como `display_name` | expõe o nome real a todos os autenticados sem escolha explícita |

## Consequências

- Exportação e exclusão de conta (ADR-019) incluem `profile_bios`; a cascata a partir de `profiles` já cobre a exclusão.
- Perfis públicos (Fase 3) leem `profiles` + `profile_bios`, ambos já filtrados pela RLS.
- A metadata de cadastro é dado do cliente: a validação acima é a barreira, não o formulário.
