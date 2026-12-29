# ADR-119 — Efeitos contínuos por shader e vitrine limpa

- **Status:** Aprovada (dono, 29/12/2026: efeitos mais fortes, e só em quem os usa)
- **Relacionadas:** ADR-095, ADR-097, ADR-106, ADR-116

## Decisão

1. Fogo, sombra, raio, energia, água, vento, névoa e símbolo são desenhados por um shader (`shared/fx/flow.ts`), sem
   biblioteca nova. Uma tela WebGL só, fora da página, atende todos os efeitos e carimba o resultado em cada canvas.
2. Cada efeito tem uma camada atrás e outra na frente da pessoa. As partículas ficam para o que voa solto.
3. O efeito nasce do chão e só aparece em pé. Na sala do Salão, ninguém tem efeito.
4. Vitrines (Guarda-roupa, metas, eventos, Criador) mostram a skin sem o efeito, o mascote e os acessórios de quem olha.

## Consequências

- Sem WebGL, ficam o clarão, a luz no chão e as partículas. Com movimento reduzido, um instante parado.
- O desenho para fora da tela e em aparelho que não acompanha.
