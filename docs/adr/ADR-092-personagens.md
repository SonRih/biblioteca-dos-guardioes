# ADR-092 — Personagens do jogador e dos companheiros

- **Status:** APROVADA (dono, 25/12/2026: "quero uma personalização no salão dos heróis"; "os dois
  personagens sentados tem que ser o personagem personalizado do jogador e o personagem do amigo em
  destaque")
- **Relacionadas:** ADR-079 (foto do herói), ADR-080 (Salão), ADR-028 (gamificação)

## Contexto

O Salão tinha oito bonecos prontos, dados por ordem, e o banner da amizade mostrava sempre os mesmos
dois desconhecidos. O dono gostou dos bonecos e quer montar o próprio e o de cada amigo.

## Decisão

1. **Quem tem personagem:** o jogador (`user_settings.character_look`) e cada companheiro
   (`companions.character_look`). Vazio = um modelo padrão. Quem monta o do companheiro é o dono do
   registro; amigo com conta não vê nem herda essa aparência.
2. **O que se guarda:** um objeto pequeno com chaves conhecidas (tom de pele, rosto, cabelo, barba,
   roupa, chapéu, capa e cores), validado no banco (`private.character_look_ok`, até 600 bytes).
   Nenhuma imagem é enviada nem gravada.
3. **Escrita:** só pela RPC `set_character`, que resolve o dono pela sessão. Leitura: só o dono.
4. **Desenho:** as peças são renderizadas uma vez (`scripts/arte/personagem.py`), em cor neutra, e o
   navegador empilha e tinge no `canvas`. Nenhuma dependência nova; cada tela baixa só as peças que usa.
5. **A sala** continua evoluindo pelo nível de parceria. Capas e coroas deixam de vir do nível e viram
   peças livres.
6. **É só visual:** não rende XP, não se compra e nada fica bloqueado por nível.
7. **No retrato do companheiro** vale o personagem montado; sem ele, a foto; sem foto, um modelo.

## Consequências

- Peça nova = um render e uma opção na lista, sem migration: o banco aceita qualquer nome curto e o app
  ignora o que não conhece.
- As artes antigas dos heróis prontos e do banner foram substituídas.
