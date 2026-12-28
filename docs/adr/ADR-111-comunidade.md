# ADR-111 — Comunidade: publicações, capturas e análises

- **Status:** APROVADA (dono, 28/12/2026: "O Feed está ruim, quero algo semelhante a comunidade da Steam, ou algo
  do tipo")
- **Relacionadas:** ADR-001, ADR-018, ADR-028, ADR-035 e ADR-057 (continuam valendo), doc 10

## Contexto

O Feed só mostrava eventos automáticos, em cartões iguais, sem imagem nem texto de quem joga. Quem tem poucos amigos
via uma página quase vazia.

## Decisão

1. **O Feed passa a se chamar Comunidade** (endereço `/feed` mantido), com três abas: Atividade, Capturas e Análises.
2. **Publicações (`posts`).** Texto puro de até 1000 caracteres, com um jogo e uma captura opcionais. São do círculo do
   feed: o autor e os amigos. Entram como atividade `POST`, com as mesmas curtidas e comentários. Só por RPC, com limite
   de 30 por dia, sem XP. O autor apaga quando quiser. Não têm preferência de liga e desliga: escrever já é escolher.
3. **Privacidade continua a mais restritiva.** O jogo e a captura de uma publicação seguem a privacidade deles; quem não
   pode vê-los recebe só o texto, e o autor é avisado no cartão. Exceção explícita: publicar uma captura "Só eu" a passa
   para "Amigos", com aviso antes. Jogo e biblioteca nunca mudam.
4. **Capturas e Análises leem as fontes direto,** sob a RLS de quem pede. Não criam atividade retroativa (ADR-057) e só
   mostram o que já dava para ver no perfil de cada um.
5. **O cartão traz o que importa:** imagem, banner, nota, tempo, nomes das conquistas e o último comentário. Jogos
   adicionados no mesmo dia pela mesma pessoa viram um cartão.
6. **Os padrões da ADR-035 não mudam:** capturas, momentos, "começou a jogar" e "adicionou" seguem desligados, com a
   escolha agora também ao lado do feed.

## Fora de escopo

Publicações públicas, fórum, seguir desconhecidos, votos e rankings.

## Consequências

Migrations `20270111090000_tipo_publicacao.sql` (valor do enum, separado porque só pode ser usado depois do commit) e
`20270111090100_comunidade.sql`; pgTAP 357. `posts` está no registro de dados pessoais (exportação e exclusão).
