# ADR-096 — Criador de Guardiões: personagem por partes, versões salvas e raridade

- **Status:** APROVADA (dono, 25/12/2026: "aprovo o ADR-096"; pedido do mesmo dia: "criar uma maior personalização do sistema de avatar
  do nosso salão de heróis"; "pegue isso como referência e mantenha o nosso estilo visual")
- **Emenda:** ADR-092 (formato da aparência) e ADR-094 (raridade das skins)
- **Relacionadas:** ADR-028 (sem moeda ou loja), ADR-035 (visibilidade), ADR-095 (efeitos)

## Auditoria: como é hoje

| Parte | Onde está | Limite |
|---|---|---|
| O que se guarda | `user_settings.character_look` e `companions.character_look`: um objeto pequeno, conferido pelo banco (`private.character_look_ok`) | aceita 11 chaves conhecidas e 600 bytes: não cabe óculos, colar, mochila nem o que vai nas mãos |
| Quem grava | só a RPC `set_character`, que recusa peça de skin não ganha | nenhum: serve ao novo sistema |
| Como se desenha | peças 3D nossas, renderizadas uma vez em cor neutra; o navegador empilha e tinge num canvas (`features/characters/draw.ts`) | o rosto é uma imagem só (5 opções) e a arma vem colada na roupa |
| Catálogo | `domain/characters/look.ts` | 6 tons de pele, 7 cabelos, 3 barbas, 9 roupas e 11 chapéus livres |
| Tela | janela sobre o Salão (`CharacterDialog`) | personagem pequeno, sem desfazer e sem versões |
| Onde aparece | Salão (destaque, sala e lista), página do herói, perfil, cartas do ano, guarda-roupa e presente, sempre pelo mesmo `CharacterFigure` | nenhum: a troca vale em todos os lugares de uma vez |
| Conquistas | `rewards`, `user_rewards` e guarda-roupa (ADR-094) | só skin completa; não há peça avulsa nem raridade |

## Alternativas para o desenho

- **3D ao vivo no navegador (three.js):** giraria o boneco, mas traz uma dependência grande, pesa no
  celular e perde a luz de estúdio que dá a cara atual.
- **SVG ou 2D:** leve, mas abandona o estilo 3D de que o dono gosta.
- **Imagens prontas de cada combinação:** não escala; são milhões.
- **Peças 3D em camadas (a de hoje), com mais partes:** mantém o estilo, sem dependência nova. O número
  de arquivos cresce com as peças, não com as combinações, e cada tela baixa só as que usa.

## Decisão

1. **Continuar com peças 3D em camadas** e separar o que hoje vem junto: olhos, sobrancelhas, boca e
   marcas; cabelo e barba; roupa; cabeça; óculos, máscara, orelhas, pescoço e pulso; costas; cada mão;
   efeito. Cada parte com cor própria quando a peça aceita cor.
2. **Catálogo livre** (`domain/characters/catalog.ts`), aberto a todos desde o primeiro dia: 17 tons de
   pele, 9 olhos, 8 sobrancelhas, 10 bocas, 8 marcas, 22 cabelos, 9 barbas, 25 roupas, 22 chapéus, 10
   óculos, 4 máscaras, 5 orelhas, 7 colares, 5 pulsos, 8 costas e 25 itens de mão.
   - **Atualização de 26/12** (análise externa, item 1): mais 61 peças livres em `scripts/arte/variedade.py`,
     entre traços de rosto, 6 cabelos, 5 barbas, joias, relógio, brincos, chapéus e 10 roupas, com dois
     filtros novos (Trabalho e Esporte) e quatro modelos. Mesmas regras: sem migration, sem selo.
3. **Peça nova = um desenho e uma linha no catálogo**, sem migration. O nome da peça é o identificador
   estável; a que o app não conhece volta ao padrão sem perder o resto.
4. **Compatibilidade entre peças no domínio** (`characterLayers`): máscara cobre boca e barba, chapéu
   fechado esconde o volume do cabelo, óculos de aviação não vão sob chapéu.
5. **Quem já montou o personagem não perde nada:** o formato antigo é convertido na leitura.
6. **Banco:** `character_look_ok` passa a aceitar as chaves novas (até 1.500 bytes). `set_character` e as
   regras de acesso não mudam.
7. **Meus visuais:** até oito versões salvas do próprio personagem (`character_versions`), só do dono,
   para trocar entre casual, guerreiro, executivo e especial com um toque.
8. **Raridade nas recompensas** (`rewards.rarity`): Incomum, Raro, Épico, Lendário e Edição única. O que
   é livre não leva selo. Skins de nível 10, 20, 30 e 50 viram Incomum, Raro, Épico e Lendário. O mesmo
   catálogo passa a aceitar peça avulsa (`CHARACTER_PIECE`), para medalhas e eventos liberarem um item.
9. **Tela cheia** (`/personagem` e `/companheiros/:id/personagem`): personagem no pedestal, partes de um
   lado, opções do outro; desfazer, refazer, voltar ao salvo, sorteio e três tamanhos. No celular, o
   personagem fica no alto e as opções rolam embaixo.
10. **Pedestal no Salão:** cada herói em pé sobre a pedra com o aro aceso na cor dele. Desde 26/12 o
    material segue o nível de parceria: pedra, bronze, aço, mármore e cristal. É derivado, não se guarda.
11. **Inspiração, nunca cópia:** a referência traz um "Mestre Jedi" e um ninja com símbolo de franquia.
    Eles não entram. No lugar, personagens nossos (Lâmina das sombras, Lutador, Estrela do rock).

## Fora desta decisão

- Formatos de cabeça e de corpo: cada um exigiria refazer cabelos, chapéus e roupas. Poses além das três
  atuais também ficam para depois.
- Compra, moeda ou sorteio pago (ADR-028).

## Etapas

1. Peças em qualidade final, criador e formato novo no banco.
2. Pedestal no Salão.
3. Meus visuais.
4. Raridade e peça avulsa por conquista.
5. Festas do calendário já usando peças avulsas.
