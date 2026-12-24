# Auditoria de 24/12/2026

Ponto de partida: análise estática feita por outra IA. Cada afirmação foi conferida no código e o banco
foi montado do zero (69 migrations num Postgres 16 limpo, com substitutos do que é próprio do Supabase)
para rodar os testes e simular ataques.

## Segurança: o que foi verificado

| Ponto | Resultado |
|---|---|
| Segredos no histórico do Git | 293 commits, nada encontrado (gitleaks) |
| Tabelas sem RLS | nenhuma |
| Função `SECURITY DEFINER` sem `search_path` fixo | nenhuma |
| Função que aceita id de outra pessoa sem conferir | nenhuma |
| Texto gravável sem limite de tamanho | nenhum |
| Storage | 4 buckets privados, com tipo e tamanho limitados |
| Edge Functions | todas exigem login; `purge-trash` exige segredo e falha fechada |
| XSS e redirecionamento aberto | sem HTML vindo de dados; CSP sem `unsafe-*`; destino do login validado |
| **Colunas privadas para terceiros** | **falha: wishlist e anotação de sessão (corrigida, ADR-089)** |
| **Dependências** | **22 alertas (4 críticos, todos em ferramentas de desenvolvimento; 2 altos no React Router): atualizadas, 0 restantes** |

## Descartado, com o motivo

| Sugestão | Motivo |
|---|---|
| Sincronizar a Steam em segundo plano | o app já lê ao abrir, 1x por dia, e nada entra sem revisão: o resultado visível é o mesmo, com mais custo e mais superfície de ataque |
| "Gerenciador de conexões" e adaptadores novos | portas e adaptadores já existem (ADR-017, ADR-026) |
| Script do Playnite para baixar | o Windows costuma bloquear scripts baixados; copiar com um clique resolve |
| Aplicativo de PC | já no backlog do dono; a própria análise não recomenda agora |
| Catálogo visual separado (Storybook) | `src/shared/ui` e o doc 12 cumprem o papel com um desenvolvedor |
| Mais filtros e indicadores no Início | a própria análise desaconselha |

## Limites desta auditoria

O Postgres local não é o do Supabase: a prova final é o CI. A produção não foi atacada, e as
configurações do painel do Supabase, da Vercel e do Google não foram vistas.
