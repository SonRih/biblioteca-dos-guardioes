# ADR-098 — Conta de testes e laboratório

- **Status:** APROVADA (pedido do dono, 26/12/2026: "vamos criar uma conta pra mim realizar testes […] para
  separar coisas que o usuário final pode ver e o que não pode, e facilitar os meus testes")
- **Relacionadas:** ADR-030 (papéis), ADR-028 (o cliente nunca escolhe XP nem prêmio), ADR-039 (LGPD)

## Contexto

O dono quer usar a conta real sem medo e testar à vontade em outra. Um painel de administrador que lesse
dados de todos resolveria os testes, mas abriria uma porta que o doc 05 fecha de propósito.

## Decisão

1. **Papel novo, `TESTER`,** em `user_roles`. Ele vale **só para a própria conta**: não lê nem altera dado de
   outra pessoa e não escreve no catálogo.
2. **Quem dá o papel é o dono, no deploy** (`conta_de_testes` no fluxo "Deploy Supabase", aprovado no ambiente
   `producao`), pela função `private.set_tester`, sem grant para ninguém. O app não tem como se dar o papel.
3. **Laboratório** (`/laboratorio`), por RPCs `lab_*` que conferem o papel no banco: encher com jogos de
   exemplo, escolher o nível, liberar prêmios, simular a data dos eventos e recomeçar do zero.
4. **É a exceção à ADR-028:** nível e prêmio escolhidos só existem na conta de testes.
5. **Dados de exemplo passam pelas RPCs normais** (`add_to_library`, `save_completion`), com as mesmas regras.
   Jogo inventado é manual, com dono, e não entra no catálogo.
6. **Tela em avaliação** aparece antes só na conta de testes, com `useLab()`.
7. **Recomeçar** apaga o perfil e tudo o que depende dele e recria a conta com o mesmo nome e papel; exige
   digitar o nome de usuário.

## Fora desta decisão

- Painel que mostre dados de outros usuários. Moderação, se vier, terá ADR própria e registro de acesso.
