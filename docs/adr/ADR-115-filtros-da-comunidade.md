# ADR-115 — Filtros da Comunidade e Configurações em linguagem simples

- **Status:** APROVADA (dono, 28/12/2026: pedido na análise enviada por ele; "pode fazer direto […] e eu aprovo depois")
- **Relacionadas:** ADR-111, ADR-103 (enfeites), ADR-035

## Decisão

1. **Filtros no banco,** porque as listas são paginadas: tipo de atividade em `feed()`; pessoa e jogo em
   `community_captures()`; pessoa, jogo e nota mínima em `community_reviews()`. Parâmetros opcionais, sob a mesma RLS.
2. **No celular,** amigos e opções ficam recolhidos em cima da atividade.
3. **Enfeites de festa inteiros só no Início.** Nas outras telas, menores e mais apagados.
4. **Configurações:** as mesmas oito seções e os mesmos endereços, com nomes e textos que dizem o resultado de cada
   opção. Na privacidade, o que vale agora fica separado do que vale para os próximos registros.

## Consequências

Migration `20270113090000_filtros_da_comunidade.sql`; pgTAP 361.
