# ADR-108 — Skins de ofício, peças livres e campanhas do ano

- **Status:** APROVADA (dono, 26/12/2026: "pode seguir com tudo o que é novo de uma vez só")
- **Relacionadas:** ADR-094 (guarda-roupa), ADR-096 (criador), ADR-100 (calendário), ADR-103 (enfeites)

## Decisão

1. **Quatro skins de missão, fora das coleções:** Ferreiro do Vulcão (5 de plataforma), Aprendiz de Poções (5
   independentes), Relojoeira de Latão (5 de simulação) e Gatuno de Gala (3 em co-op). Contam a história toda.
   Não são lendárias: sem estágios, entrada própria ou pedestal.
2. **O nome "Ladrão de Casaca" virou Gatuno de Gala,** porque o original é o título de um personagem conhecido da
   literatura. O desenho também não lembra ele.
3. **Viajante do Tempo** ganha costas: relógio, engrenagens, cauda da casaca e areia do tempo. O jeito de ganhar
   não muda.
4. **Catorze peças livres no criador,** para todos: cinco marcas (garras, olho, queixo, raio, costurinha) e nove
   para a cabeça (bandana, lenços, capuzes, tiaras e louros).
5. **Outubro Rosa e Novembro Azul:** um laço preso à foto de perfil durante o mês. Segue a preferência de enfeites.
6. **Setembro Amarelo:** mensagem de acolhimento no Início, com o telefone (188) e o chat do CVV e o SAMU (192).
   Sem missão, prêmio, contagem, partícula ou dado enviado ao servidor. Não segue a preferência de enfeites, porque
   não é enfeite; quem fecha só volta a ver no ano seguinte, neste aparelho.
7. **Campanha é só do app,** pela data da pessoa (`campaignOf`): não é evento, não tem linha no banco.

## Consequências

- Arte em `scripts/arte/oficios.py`.
- Os contatos do CVV foram conferidos no site da entidade em 26/12/2026; rever antes de cada setembro.
