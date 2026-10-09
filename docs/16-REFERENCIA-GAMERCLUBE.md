# Referência externa — Gamer Clube (gamerclube.com)

> Analisado em 08/10/2026 com a conta @sonrih (somente leitura). Versão do site: v1.5.51 BETA.
> Este documento é **referência**, não requisito. Nada aqui entra no projeto sem decisão registrada.

## O que é

Rastreador de conquistas da Steam, PSN e Xbox (Nintendo com desafios manuais), com uma camada competitiva e social pesada. A biblioteca vem quase toda da sincronização com as plataformas.

## Mapa do site

| Área | Conteúdo |
|---|---|
| **Feed** | Abas Seguindo / Explorar / Notícias / Assuntos. "Jogo em foco" em votação. Cards gerados automaticamente: "desbloqueou 8 conquistas em X" (capa, plataforma, tempo jogado, ícones das conquistas), "badge desbloqueada", notícias. Reações, comentários, compartilhar, salvar imagem. |
| **Jogos (central)** | Atalhos: Listas e Backlog, Sala de Jogos (em breve), Calendário, Wishlist e Promoções. Desafio Pessoal do Mês, jogado recentemente, próximos lançamentos da wishlist, contadores (Biblioteca 36, Em andamento 15, Finalizados 4, Rank S 1). |
| **Listas e Backlog** | Abas Backlog / Minhas listas / Franquias. Categorias de backlog com nomes humanos: **Jogando agora, Jogo casual, No radar, Dando uma pausa, Me salve, Meu 2026**. Cada item mostra plataforma, status, progresso de conquistas e horas; seletor de categoria e reordenação manual. |
| **Wishlist e Promoções** | Ofertas Steam/PlayStation com preço cheio, promocional e desconto; filtros; wishlist; alertas de preço nas notificações. |
| **Calendário** | Lançamentos do mês, favoritos e wishlist. |
| **Página do jogo** | Abas Sobre, Conquistas, Atividades, Reviews, Discussões, Dicas, Promoções. "Feitos da comunidade" (Vanguardista, Pioneiro, Velocista, Tartaruga, Sábio, Sênior, Guia). Estatísticas globais. Ações rápidas: favoritar, marcar, wishlist, listas. Botão "Seguir jogo". |
| **Perfil** | Avatar, nível, seguidores. Contadores: Jogados, Concluídos, Jogos 100%, Steam LVL, Tempo total. Vitrine de jogos. Abas Jogos / Conquistas / Reviews / Atividade. Distribuição de rank S, A+, A, B, C, D, E, F pelo % de conquistas. Resumo do ano. **Marcos** (linha do tempo de primeiras conquistas e 100%). Plataformas mais jogadas. **Mapa de atividade** (heatmap). |
| **Explorar** | Fórum, Reviews (nota 0–100), Badges e Dicas, Comunidades. |
| **Competir** | Rankings, Ligas (grupos de 30, elos Bronze…, sobem/descem por temporada), Rankings da comunidade, Game War. |
| **Clube** | Premium, Lojinha de cosméticos (cabeçalho, tema, moldura, mascote) comprados com GP (moeda virtual). |
| **Configurações** | Geral, Perfil, Segurança, Conexões, Saúde das conexões, Notificações, Privacidade. Convites limitados (1/mês no básico, mais no Premium ou por doação). |
| **Topo fixo** | Saldo de GP + missões diárias, nível + XP, notificações, perfil. Mascote "GCBoy" com chat. PWA instalável. |

Status vistos na biblioteca: Jogando, Dropado, Finalizado, Completado (100%), Online (recorrente), Jogado.

## Vale aproveitar (alinha com nossos docs)

- **Categorias de backlog com linguagem humana** ("Dando uma pausa", "No radar", "Me salve"). Ótimo para UX; podem ser *listas* do usuário, separadas do status de domínio.
- **Feed gerado por eventos reais** da jornada, com card rico (capa + o que aconteceu). Confirma o doc 10.
- **Marcos** e **mapa de atividade** no perfil: história, não só estado atual. Combina com "Histórico importa".
- **Resumo do ano** ("Meu 2026").
- **Wishlist com preços e alertas** — atende o requisito da v1 (menor preço histórico + preço que aceito pagar).
- **Calendário de lançamentos** ligado à wishlist.
- **Franquias** como agrupamento.
- **Página do jogo em abas** (Sobre, Conquistas, Atividades, etc.) — bom esqueleto para o doc 03.
- **Vitrine** no perfil para destacar jogos escolhidos.
- **Desafio pessoal do mês** como missão leve (escolha 1 de 3, sem grind).
- **Saúde das conexões** nas configurações: deixa visível quando uma integração está falhando (doc 08, "falhas observáveis").

## Cuidado — conflita com nossos princípios

- **Integração primeiro.** Quase tudo depende da Steam; nosso ADR-003 exige que o manual funcione completo.
- **"Dropado"** aparece em vários jogos com pouco tempo jogado; parece inferido por inatividade. Nosso ADR-005 proíbe isso.
- **Conclusão = 100% de conquistas.** Não há histórico de conclusões nem replays (ADR-006) nem participantes.
- **Sem capturas/momentos pessoais.** O registro da jornada é só conquista + horas.
- **Gamificação e monetização pesadas:** moeda virtual, loja, ligas com rebaixamento, convites limitados, Premium. Nosso doc 11 pede progresso sem grind e o doc 00 diz que social é consequência, não motor.
- **Rank por letra (S…F) pelo % de conquistas** pode ser desmotivador para quem joga casualmente.
- **Identidade visual roxo/neon**; nosso design system pede preto/grafite/âmbar com pouco neon.

## Perguntas para decidir

1. Ligas/rankings competitivos entram no escopo? Em que fase?
2. Moeda virtual e cosméticos: sim, não, ou só títulos/badges sem economia?
3. Reviews, dicas e fórum por jogo entram no social (doc 10) ou ficam fora?
4. Rastreamento de preços: qual fonte (Steam, IsThereAnyDeal, outra)? É integração da Fase 10?
5. Categorias de backlog: listas livres do usuário ou um conjunto fixo?
6. Rank/nota de "completude" faz sentido para nós, ou o foco fica em conclusões e momentos?
