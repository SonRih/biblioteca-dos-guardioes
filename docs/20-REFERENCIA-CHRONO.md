# 20 — Referência: Chrono (app de um amigo do dono)

> Analisado em 2026-10-22, a partir de um vídeo de demonstração, considerando só a tela, sem o áudio. É **referência**, como o doc 16. O doc 17 e as ADRs prevalecem. Nada aqui muda regra de negócio sem ADR.

## O que é

O Chrono é um app de **desktop** (Tauri) para a biblioteca de jogos. Ele junta Steam, GOG, Epic e jogos manuais, detecta os jogos instalados, abre o jogo e cronometra a sessão. A interface é preta com laranja e tem estas áreas:

- **Início:** visão geral, continuar jogando, adicionados recentemente, promoções do dia e biblioteca por plataforma;
- **Todos os jogos:** por loja;
- **Instalados;**
- **Coleções;**
- **Histórico;**
- **Conquistas;**
- **Jogos zerados;**
- **Ofertas;**
- **Lista de desejos;**
- **Jogos grátis;**
- **Configurações:** PT, EN e ES.

## Ideias e destino

| Ideia | Situação na Biblioteca dos Guardiões | Destino |
|---|---|---|
| **Cronômetro de sessão**: iniciar e encerrar, cartão "Sessão atual" no Início, widget flutuante e aviso "sessão registrada" | Hoje as sessões só são lançadas à mão | **Fase 8.5** |
| **Continuar jogando** no Início (jogos em andamento, mais recentes primeiro) | Parcial | **Fase 8.5** |
| **Custo por hora**: preço pago ÷ horas, como no SteamDB (R$/h, total gasto, valor da conta) | Hoje só existe o `paid_amount` no "Comprei" da wishlist | **Fase 8.5** (compras + estatística) |
| **Tempo para zerar** (história, história + extras, completo) **vs. o seu tempo** | Não existe | **Fase 11** (IGDB `game_time_to_beats`), como dado de catálogo |
| Conquistas por jogo (28/52) | Não existe | **Fase 11** (Steam), já prevista |
| Promoções do dia e jogos grátis | Não existe | **Fase 11** (fonte de preços oficial, sem raspagem) |
| Biblioteca por plataforma (rosca) e atalhos rápidos | Já existe nas Estatísticas | — |
| Página do jogo com arte desfocada no topo, métricas na mesma linha e plataformas disponíveis | Já temos a página do jogo | Melhoria visual opcional, quando houver revisão de design |

## O que não trazemos (e por quê)

- **"Instalados", "Jogar agora" e "Em execução":** exigem um app nativo com acesso ao disco. Somos web (ADR-021 a ADR-024). Se um dia houver, vem pela integração com o Playnite (Fase 11) ou pelo app nativo (Fase 12).
- **"Platinados" contados pelos 100% de conquistas:** conclusão é declarada e independe do percentual de conquistas (regras críticas). O 100% de conquistas pode aparecer como métrica à parte, nunca como "zerado".
- **Status inferido ao abrir o jogo:** status é sempre declarado. O cronômetro registra a sessão e, no máximo, **sugere** "marcar como Jogando", sem mudar sozinho.
- **Opções de idioma:** fora do escopo. O produto é PT-BR. Os textos já ficam em componentes, sem prometer internacionalização.
