# Prompts de arte — Pacote C

Prompts para gerar as artes do app numa ferramenta de imagem (Mage, Gemini, GPT Image, FLUX…).
O dono gera, escolhe e manda o arquivo; a aplicação no app fica com o Claude. Escritos em inglês
porque os modelos de imagem respondem melhor; o sentido de cada um está em português logo acima.

> **24/12/2026:** os heróis genéricos (item 1) e o banner da amizade (item 2) já existem em 3D,
> gerados por `scripts/arte/`. Os prompts continuam valendo para quem quiser retratos próprios.

## Regras para todas as artes

- **Paleta do site:** fundo quase preto `#0c0c0e`, grafite `#1f1f24`, âmbar `#f0a63a` como
  destaque, ouro `#e9c46a`, bronze `#c58a5c`, prata `#c9ccd3`. **Sem neon**, sem roxo forte.
- **Arte original:** nada de personagens, logotipos ou marcas de jogos e consoles reais (nada de
  logo da Sony, Nintendo, Microsoft, Valve ou personagens de franquias). Consoles aparecem como
  formas genéricas que lembram a geração, sem marca.
- **Sem texto dentro da imagem** (o app escreve nomes e números por cima).
- **Formatos:** avatar 1024×1024 (quadrado, rosto centralizado, com folga para recorte redondo);
  banner 2400×600 (4:1), com o assunto à direita e a esquerda mais escura para o texto;
  ilustração de plataforma 768×768 com fundo transparente ou liso `#16161a`.
- **Arquivos:** PNG ou WebP. Nome sugerido em cada item.

Sufixo comum (colar no fim de cada prompt):

```
original artwork, no text, no letters, no logos, no brand marks, dark background #0c0c0e,
warm amber (#f0a63a) and soft gold (#e9c46a) accent lighting, no neon, cinematic, high detail
```

## 1. Avatares dos heróis (Salão dos Heróis)

Estilo único para todos, como o "Hall dos Parceiros" da planilha do Sonnet: busto ilustrado,
expressivo, que lembra a pessoa e o que ela gosta. **Usar a foto só com o "ok" da pessoa.**

Modelo (troque o que está entre colchetes):

```
Stylized bust portrait illustration of a friendly gamer, [descrição física: cabelo, barba,
óculos, tom de pele], wearing [tema que a pessoa curte: ex. samurai armor / hooded assassin
robe / football jersey / medieval warrior cloak], confident smile, looking at the viewer,
semi-realistic digital painting, soft rim light in amber, plain dark vignette background,
centered for circular crop, 1024x1024
```

Exemplos para os heróis atuais:

- **samuraik** (`heroi-samuraik.png`): `… wearing ornate dark red samurai armor with gold trim,
  kabuto helmet held under one arm …`
- **Diego / SonecaDC** (`heroi-diego.png`): `… curly black hair, wearing a sharp dark suit with a
  subtle gamer touch, mischievous grin …` (ajustar ao gosto dele)
- **giovelvit** (`heroi-giovelvit.png`): descrever pela foto e por um tema que ele goste.

## 2. Banner da amizade por nível (destaque do Salão)

Um banner por nível de parceria, ficando mais rico a cada nível. Mesma composição em todos:
duas silhuetas de jogadores lado a lado à direita, olhando para frente; a esquerda escura.

| Nível (jogos zerados juntos) | Arquivo | Prompt (antes do sufixo comum) |
|---|---|---|
| Conhecido (1–2) | `amizade-1-conhecido.png` | `Wide banner, two gamer silhouettes sitting side by side on a couch facing a glowing screen, simple cozy room, dim warm light, minimalist, 2400x600` |
| Companheiro (3–7) | `amizade-2-companheiro.png` | `Wide banner, two adventurers standing back to back at a campfire at night, sparks rising, warm amber glow, 2400x600` |
| Parceiro de batalha (8–14) | `amizade-3-batalha.png` | `Wide banner, two warriors side by side on a ruined battlefield at dusk, crossed swords, embers in the air, bronze and amber tones, epic, 2400x600` |
| Aliado lendário (15–29) | `amizade-4-lendario.png` | `Wide banner, two legendary heroes on a cliff above a vast fantasy kingdom at golden hour, capes in the wind, silver and gold light, 2400x600` |
| Irmão de jornada (30+) | `amizade-5-irmaos.png` | `Wide banner, two heroes walking together on a long road under a sky full of stars and a golden aurora, monumental, awe-inspiring, gold highlights, 2400x600` |

## 3. Banners do perfil (substituem os atuais)

| Recompensa | Arquivo | Prompt (antes do sufixo comum) |
|---|---|---|
| Banner Grafite (nível 4) | `banner-grafite.png` | `Wide banner, dark brushed graphite metal texture with subtle hexagonal pattern, faint amber light line, elegant, 2400x600` |
| Banner Brasa (nível 8) | `banner-brasa.png` | `Wide banner, glowing embers and drifting sparks rising from the bottom right, dark smoky background, 2400x600` |
| Banner Biblioteca (nível 15) | `banner-biblioteca.png` | `Wide banner, tall dark wooden shelves full of game cases lit by warm amber strip lights, library of a gamer, depth of field, 2400x600` |
| Banner Constelação (nível 25) | `banner-constelacao.png` | `Wide banner, night sky with a constellation shaped like a game controller drawn in thin gold lines, deep space, 2400x600` |
| Banner Ouro Antigo (nível 40) | `banner-ouro-antigo.png` | `Wide banner, ancient golden relief carvings of heroes and dragons, museum lighting, aged gold, 2400x600` |
| Banner Aurora (nível 60) | `banner-aurora.png` | `Wide banner, aurora in amber, soft green and silver over a dark mountain range, majestic, 2400x600` |
| Eclipse 2026 (Retrospectiva) | `banner-eclipse-2026.png` | `Wide banner, total solar eclipse with a blazing golden corona on the right, black sky with faint stars, rare and special, 2400x600` |

## 4. Plataformas (página de plataformas / estatísticas)

Ilustrações isométricas, mesmo ângulo e luz para todas, **sem marcas**:

```
Isometric 3D illustration of a generic [descrição] inspired by [geração], no logos, no brand
names, clean studio lighting with a soft amber rim light, plain background #16161a, 768x768
```

| Plataforma | Arquivo | [descrição] / [geração] |
|---|---|---|
| PC | `plataforma-pc.png` | gaming desktop tower with a monitor and keyboard / modern PC gaming |
| PS1 | `plataforma-ps1.png` | light gray boxy disc console with two round buttons / mid-1990s |
| PS2 | `plataforma-ps2.png` | slim black vertical console / early 2000s |
| PS3 | `plataforma-ps3.png` | glossy black curved console / late 2000s |
| PS4 | `plataforma-ps4.png` | flat matte black angular console / 2010s |
| PS5 | `plataforma-ps5.png` | tall white and black curved console / 2020s |
| Switch | `plataforma-switch.png` | hybrid handheld tablet with detachable colored side controllers / late 2010s |
| 3DS / DSi | `plataforma-3ds.png` | clamshell dual-screen handheld / 2010s |
| GBA | `plataforma-gba.png` | horizontal purple handheld / early 2000s |
| SNES | `plataforma-snes.png` | gray 16-bit console with colorful buttons / early 1990s |
| Xbox 360 | `plataforma-x360.png` | white vertical console with a round ring light / late 2000s |
| Arcade | `plataforma-arcade.png` | classic arcade cabinet with joystick and buttons / 1980s |

## Como entregar

Mande os arquivos no chat (ou numa pasta do PC conectada). O Claude otimiza (WebP, tamanhos
para tela normal e retina), guarda no projeto e troca as artes no app; os avatares dos heróis
entram como a foto de cada herói (privada, como já é hoje).
