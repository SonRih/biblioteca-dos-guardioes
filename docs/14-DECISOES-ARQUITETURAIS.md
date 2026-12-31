# 14 — Decisões Arquiteturais (índice)

Cada ADR vive em `docs/adr/` no formato: contexto, decisão, alternativas consideradas, consequências, status e data. Mudanças de decisão criam nova ADR e marcam a anterior como `SUBSTITUÍDA POR ADR-XXX` (ADR-010).

| ADR | Título | Status | Origem |
|---|---|---|---|
| [001](adr/ADR-001-produto-pessoal-social-complementar.md) | Produto pessoal com social complementar | APROVADA | — |
| [002](adr/ADR-002-multiusuario-desde-o-inicio.md) | Multiusuário desde o início | APROVADA | — |
| [003](adr/ADR-003-entrada-manual-obrigatoria.md) | Entrada manual obrigatória | APROVADA | — |
| [004](adr/ADR-004-integracoes-nao-sao-donas-dos-dados.md) | Integrações não são donas dos dados | APROVADA | — |
| [005](adr/ADR-005-nao-inferir-abandono.md) | Não inferir abandono | APROVADA | — |
| [006](adr/ADR-006-multiplas-conclusoes.md) | Múltiplas conclusões | APROVADA | — |
| [007](adr/ADR-007-jogos-recorrentes.md) | Jogos recorrentes | APROVADA | — |
| [008](adr/ADR-008-seguranca-no-backend.md) | Segurança no backend | APROVADA | — |
| [009](adr/ADR-009-documentacao-como-contexto-de-ia.md) | Documentação como contexto de IA | APROVADA | — |
| [010](adr/ADR-010-mudancas-futuras.md) | Mudanças futuras | APROVADA | — |
| [011](adr/ADR-011-catalogo-unico-com-escopo-e-fusao.md) | Catálogo único com escopo, refs externas e fusão auditada | APROVADA | D1, R8 |
| [012](adr/ADR-012-status-declarado-e-eventos-de-status.md) | Status declarado, `ON_HOLD` com motivo e eventos de status | APROVADA | D2, R1 |
| [013](adr/ADR-013-conclusoes-como-eventos.md) | Conclusões como eventos, datas parciais e ordinal derivado | APROVADA | D3, R1, R3 |
| [014](adr/ADR-014-participantes-com-consentimento.md) | Participantes com consentimento | APROVADA | D4 |
| [015](adr/ADR-015-tracking-mode-jogos-recorrentes.md) | `tracking_mode` para jogos recorrentes | APROVADA | D5, R1 |
| [016](adr/ADR-016-playtime-por-fonte.md) | Playtime por fonte e política de total (soma) | APROVADA | D6, R2 |
| [017](adr/ADR-017-integracoes-staging-e-sugestoes.md) | Integrações via staging e sugestões | APROVADA | D7, R12 |
| [018](adr/ADR-018-visibilidade-e-rls.md) | Visibilidade PRIVATE/FRIENDS/PUBLIC e RLS | APROVADA | D8, R13 |
| [019](adr/ADR-019-ciclo-de-vida-dos-dados-lgpd.md) | Ciclo de vida dos dados e LGPD | APROVADA | D9, R4 |
| [020](adr/ADR-020-uuid-v7-gerado-no-cliente.md) | UUID v7 gerado no cliente | APROVADA | D10, R6 |
| [021](adr/ADR-021-stack-e-regras-no-postgres.md) | Stack confirmada; regras transacionais em Postgres | APROVADA | D11 |
| [022](adr/ADR-022-pnpm.md) | pnpm | APROVADA | D12 |
| [023](adr/ADR-023-react-router.md) | React Router | APROVADA | D13 |
| [024](adr/ADR-024-ambiente-local-e-ambientes.md) | Supabase local, pgTAP no CI e ambientes | APROVADA | D14, R9 |
| [025](adr/ADR-025-git-e-github.md) | Git trunk-based, PR obrigatório, repositório privado | APROVADA | D15 |
| [026](adr/ADR-026-camadas-portas-e-adaptadores.md) | Camadas, portas e adaptadores | APROVADA | D16 |
| [027](adr/ADR-027-dominio-hibrido-e-familias-de-conquistas.md) | Domínio híbrido; duas famílias de conquistas | APROVADA | D17 |
| [028](adr/ADR-028-gamificacao.md) | Gamificação: ledger, medalhas em tiers, recompensas | APROVADA | D18, R12 |
| [029](adr/ADR-029-offline-seletivo.md) | Offline seletivo e schema pronto para sync | APROVADA | D19, R10 |
| [030](adr/ADR-030-baseline-de-seguranca.md) | Baseline de segurança | APROVADA | D20, R14 |
| [031](adr/ADR-031-analise-de-dados.md) | Análise de dados da biblioteca | APROVADA | D21, ajuste 2.2 |
| [032](adr/ADR-032-nome-do-produto.md) | Nome do produto: Biblioteca dos Guardiões | APROVADA | R11 |
| [033](adr/ADR-033-escopo-incremental-por-fase.md) | Escopo incremental por fase | APROVADA | ajuste 2.3 |
| [034](adr/ADR-034-wishlist-e-precos.md) | Wishlist com preços manuais; integração de preços futura | APROVADA | R7 |
| [035](adr/ADR-035-politica-padrao-do-feed.md) | Política padrão do feed e onboarding social | APROVADA | R13 |
| [036](adr/ADR-036-raiz-de-composicao.md) | Raiz de composição única em `src/app` | APROVADA | fechamento da Fase 0 |
| [037](adr/ADR-037-perfil-cartao-bio-e-cadastro.md) | Perfil: cartão mínimo, bio em tabela própria e dados iniciais do cadastro | APROVADA | Fase 1, Etapa 1A |
| [038](adr/ADR-038-schema-private-e-grants-explicitos.md) | Schema `private` para funções internas e grants explícitos | APROVADA | Fase 1, Etapa 1A |
| [039](adr/ADR-039-lgpd-registro-edge-functions-expurgo.md) | LGPD: registro de dados pessoais, Edge Functions e agendamento do expurgo | APROVADA | Fase 2, Etapa 2C |
| [040](adr/ADR-040-capas-por-url-externa-e-csp.md) | Capas por URL externa e `img-src https:` na CSP | APROVADA | Fase 4, Etapa 4A |
| [041](adr/ADR-041-integracao-igdb.md) | Integração com o IGDB: busca e importação sob demanda | APROVADA | Fase 4.5, Etapa 4.5A |
| [042](adr/ADR-042-miniaturas-de-capturas-no-cliente.md) | Capturas: compressão e miniaturas geradas no cliente | APROVADA | Fase 5, Etapa 5B |
| [043](adr/ADR-043-estatisticas-rpcs-e-limites.md) | Estatísticas: RPCs, regras de período e limites | APROVADA | Fase 6, Etapa 6A |
| [044](adr/ADR-044-graficos-em-svg-proprio.md) | Gráficos: componentes SVG próprios | APROVADA | Fase 6, Etapa 6B |
| [045](adr/ADR-045-estatisticas-apresentacao.md) | Estatísticas: visões na URL, comparativo e o que ficou de fora | APROVADA | Fase 6, Etapa 6B |
| [046](adr/ADR-046-estatisticas-no-perfil-publico.md) | Estatísticas no perfil público e leitura anônima (ajusta o item 1 da ADR-043) | APROVADA | Fase 6, Etapa 6C |
| [047](adr/ADR-047-listas-pessoais.md) | Listas pessoais: visibilidade, capa, ordem e lixeira | APROVADA | Fase 7, Etapa 7A |
| [048](adr/ADR-048-wishlist.md) | Wishlist: plataforma desejada, quanto pagou, "Comprei", faixa e lançamentos | APROVADA | Fase 7, Etapa 7B |
| [049](adr/ADR-049-hall-completo.md) | Hall da Fama completo: detalhe, ordenações, estante por ano (série com co-op) e Hall no perfil público | APROVADA | Fase 7, Etapa 7C |
| [050](adr/ADR-050-xp-compensacao-e-curva.md) | XP: regras e tetos, compensação e restauração na lixeira, reconstrução e curva de níveis | APROVADA | Fase 8, Etapa 8A |
| [051](adr/ADR-051-medalhas.md) | Medalhas da plataforma: catálogo, limiares, avaliação por comando, evidência e não revogação | APROVADA | Fase 8, Etapa 8B |
| [052](adr/ADR-052-cronometro-de-sessao.md) | Cronômetro de sessão com estado no servidor (`active_sessions`, start/stop/cancel) | APROVADA | Fase 8.5, Etapa 8.5A |
| [053](adr/ADR-053-compras-e-custo-por-hora.md) | Compras por cópia (privadas do dono) e custo por hora | APROVADA | Fase 8.5, Etapa 8.5C |
| [054](adr/ADR-054-recompensas-e-vitrine.md) | Recompensas, equipar e vitrine; medalhas pela seção Medalhas, sem a evidência | APROVADA | Fase 8, Etapa 8C |
| [055](adr/ADR-055-observacoes-da-conclusao-privadas.md) | Observações da conclusão em tabela própria, só do dono (emenda o doc 04 sobre `notes`) | APROVADA | Fase 9, decisão 1 do dono |
| [056](adr/ADR-056-amizades-bloqueio-e-limites.md) | Amizades por RPC, recusa e bloqueio silenciosos, prazo, limite diário e Anfitrião (emenda à ADR-051) | APROVADA | Fase 9, Etapa 9A |
| [057](adr/ADR-057-feed-atividades-visibilidade.md) | Feed: geração por triggers, visibilidade calculada na leitura, reclassificação, preferências, reações e comentários | APROVADA | Fase 9, Etapa 9C |
| [058](adr/ADR-058-motor-de-sincronizacao-offline.md) | Motor de sincronização offline: Dexie por usuário, fila de mutações, estados, backoff, conflitos e pull agregado | APROVADA | Fase 10 |
| [059](adr/ADR-059-service-worker-do-app-shell.md) | Service worker só do app shell (próprio, sem cache de API) | APROVADA | Fase 10 |
| [060](adr/ADR-060-sessao-com-pausa.md) | Sessão com pausa (`RUNNING`/`PAUSED`), "parei às" e lembrete de 3 h (emenda da ADR-052) | APROVADA | Fase 11, Etapa 11B |
| [061](adr/ADR-061-fundacao-das-integracoes.md) | Fundação das integrações: contas, staging, matching no servidor, revisão em lote e desfazer | APROVADA | Fase 12, Etapa 12B |
| [062](adr/ADR-062-importacao-do-playnite.md) | Importação do Playnite por script oficial (Interactive SDK PowerShell) e arquivo JSON | APROVADA | Fase 12, Etapa 12C |
| [063](adr/ADR-063-importacao-de-zerados-csv.md) | Importação da planilha de zerados em CSV: prévia, confirmação, sem duplicar | APROVADA | Fase 12, Etapa 12D |
| [064](adr/ADR-064-sincronizacao-com-a-steam.md) | Sincronização com a Steam pela Web API (`steam-sync`), matching por appid via IGDB | APROVADA | Fase 12, Etapa 12E |
| [067](adr/ADR-067-plataformas-personalizadas-e-estatistica-por-console.md) | Plataformas personalizadas do usuário e estatística por console (família como agrupamento opcional) | APROVADA | Fase 13, Etapa 13B |
| [068](adr/ADR-068-visibilidade-da-biblioteca-importada.md) | Visibilidade da biblioteca importada (padrão do usuário, correção com consentimento, lote) e pré-visualização honesta | APROVADA | Fase 13.1 |
| [065](adr/ADR-065-importacao-liga-os-jogos-no-igdb.md) | Importação que liga os jogos da biblioteca ao IGDB em lote, a pedido do dono (emenda das ADR-061/064) | APROVADA | Fase 12.1, Etapa 12.1A |
| [066](adr/ADR-066-xp-por-marcos-da-biblioteca.md) | XP por marcos de tamanho da biblioteca, de qualquer origem (emenda das ADR-028 e ADR-050) | APROVADA | Fase 13, Etapa 13C |
| [069](adr/ADR-069-precos-e-dados-de-loja-no-catalogo.md) | Preços e dados de loja no catálogo (Steam appdetails, IsThereAnyDeal; dados globais, só `service_role` escreve) | APROVADA | Fase 14, Etapa 14A |
| [070](adr/ADR-070-notas-meio-ponto-e-importador-de-zerados-completo.md) | Notas com meio ponto (`numeric(3,1)`) e importador de zerados completo (tempo, tipo, parceiros, marcar Concluído, completar dados) | APROVADA | Fase 14.1, Etapa 14.1A |
| [071](adr/ADR-071-companheiros-de-jornada-salao-dos-herois.md) | Companheiros de jornada (Salão dos Heróis): tabela própria, gatilho que reaproveita por nome, junção e ligação a amigo | APROVADA | Fase 14.2, Etapa 14.2A |
| [072](adr/ADR-072-nota-consolidada-do-jogo.md) | Nota consolidada do jogo: nota do dono, senão média das conclusões (derivada, nunca gravada) | APROVADA | Fase 14.2, Etapa 14.2B |
| [073](adr/ADR-073-o-passado-conta-nas-estatisticas.md) | O passado conta: conclusões importadas no mapa, tempo para zerar por mês e lista por trás de cada número | APROVADA | Fase 14.2, Etapa 14.2C |
| [074](adr/ADR-074-revisao-em-lote-do-que-entrou.md) | Revisar o que entrou: tabela e edição em lote com filtros prontos, correções sugeridas só com confirmação e desfazer | APROVADA | Fase 14.2, Etapa 14.2D |
| [075](adr/ADR-075-planilhas-reais-e-dificuldade.md) | Planilhas reais na importação de zerados (datas dd/mm/aa, caixas, feat., console específico, replays) e dificuldade da conclusão | APROVADA | Fase 14.3, Etapa 14.3A |
| [076](adr/ADR-076-busca-precisa.md) | Busca precisa: todas as palavras (uma pode ser erro de digitação), ordem exato → começa com → todas as palavras; homônimos vazios do IGDB viram "Edições e extras" | APROVADA | Fase 14.3, Etapa 14.3B |
| [077](adr/ADR-077-biblioteca-grande.md) | Biblioteca grande: nenhuma tela pede mais de 500 linhas (my_library paginada, Zerados e Revisar em páginas), janela de 120 na Biblioteca, pausa clara no IGDB em lote e cenário de carga no CI | APROVADA | Fase 14.3, Etapa 14.3C |
| [078](adr/ADR-078-anos-lado-a-lado-e-consoles.md) | Anos lado a lado e consoles nas Estatísticas (ícone genérico da família, sem logos), cada número abre a lista | APROVADA | Fase 14.3, Etapa 14.3D |
| [079](adr/ADR-079-foto-do-heroi.md) | Foto do herói em bucket privado só do dono (recortada e recodificada no navegador, URL assinada, órfãs no expurgo), cadastro completo num diálogo e ligação com amigo do app opcional | APROVADA | Fase 14.4, Etapa 14.4B |
| [080](adr/ADR-080-salao-redesenhado.md) | Salão dos Heróis com herói em destaque (fixado ou automático), galeria, nível de parceria por jogos diferentes zerados juntos (sem XP), números da parceria e últimos zeramentos juntos; sem presença online nem nível de jogador de terceiros | APROVADA | Fase 14.4, Etapa 14.4C |
| [081](adr/ADR-081-deploy-supabase-pelo-github.md) | Deploy do Supabase (migrations e Edge Functions) por workflow manual no GitHub, com ambiente `producao` e aprovação obrigatória do dono; segredos só no ambiente | APROVADA | Pedido do dono (22/12) |
| [082](adr/ADR-082-casamento-e-juncao-na-importacao.md) | Casamento com o IGDB: expansão independente e edição no título valem, ano diferente não descarta, busca com variações; página do jogo manual com a busca no topo; importar a biblioteca junta com o jogo manual de mesmo título | APROVADA | Retorno do dono (22/12) |
| [083](adr/ADR-083-conclusao-leva-o-jogo.md) | Conclusão que chega ao jogo leva a Concluído (sem desmarcar, sem XP); a nota da única conclusão vira a nota do jogo e, com replays, a média é opção; corrige os jogos atuais | APROVADA | Retorno do dono (22/12) |
| [084](adr/ADR-084-trocar-jogo-do-catalogo.md) | Trocar o jogo do catálogo de um registro (relink_game, auditado em game_merges e reversível); homônimos sem ano não viram sugestão automática | APROVADA | Retorno do dono (22/12) |
| [085](adr/ADR-085-nota-10-mais.md) | Nota 10+: nota 10 com selo de jogo especial (borda dourada); planilha aceita 11 ou "10+"; médias não mudam | APROVADA | Pedido do dono (22/12) |
| [086](adr/ADR-086-redesenho-visual.md) | Redesenho visual: Sora/Onest servidas pelo site, menu de cinco itens com ícones e "Mais", Início em painel e landing repaginada; cores mantidas | APROVADA | Pedido do dono (22–23/12) |
| [087](adr/ADR-087-retrospectiva-e-presente-do-ano.md) | Retrospectiva do ano e presente da edição | APROVADA | dono 23/12 |
| [088](adr/ADR-088-franquias-do-igdb.md) | Franquias vindas do IGDB | APROVADA | dono 23/12 |
| [089](adr/ADR-089-leitura-de-terceiros.md) | Terceiros leem só colunas públicas: wishlist por função própria e anotação da sessão em tabela só do dono | APROVADA | auditoria 24/12 |
| [090](adr/ADR-090-perfil-e-retrospectiva-em-capitulos.md) | Perfil como identidade (vitrine de jogos, ficha, companheiros, marcos) e Retrospectiva em capítulos com cartões em imagem |
| [091](adr/ADR-091-bau-do-ano.md) | Baú do ano: prêmios pelo estilo e pelas metas (emenda à 087) | APROVADA | dono 25/12 |
| [092](adr/ADR-092-personagens.md) | Personagens montados pelo dono, para ele e para cada companheiro; peças pré-renderizadas e tingidas no navegador | APROVADA | dono 25/12 |
| [093](adr/ADR-093-cartas-colecionaveis.md) | Cartas: uma por jogo zerado, derivada, com raridade pelo que a pessoa fez | APROVADA | dono 25/12 |
| [094](adr/ADR-094-guarda-roupa.md) | Guarda-roupa: skins por nível marcante, missão e evento; baú de evento com escolha de um prêmio | APROVADA | dono 25/12 |
| [095](adr/ADR-095-presente-edicao-unica-e-efeitos.md) | Presente de Natal, edição única, efeitos do personagem, decoração da sala, partículas e som | APROVADA | dono 25/12 |
| [096](adr/ADR-096-criador-de-guardioes.md) | Criador de Guardiões: personagem por partes, até oito visuais salvos, raridade das skins e pedestal | APROVADA | dono 25/12 |
| [097](adr/ADR-097-skins-lendarias-e-mascotes.md) | Skins lendárias e criaturas, mascotes e efeitos por missão, armas novas | APROVADA | dono 25/12 |
| [098](adr/ADR-098-conta-de-testes.md) | Conta de testes: papel `TESTER`, laboratório com dados de exemplo e data simulada | APROVADA | dono 26/12 |
| [099](adr/ADR-099-vitrine-do-heroi.md) | Vitrine do herói: título conquistado juntos, sala à escolha e pose de vitória | APROVADA | dono 26/12 |
| [100](adr/ADR-100-calendario-de-festas.md) | Calendário de festas com datas calculadas no banco; Carnaval é a primeira | APROVADA | dono 26/12 |
| [101](adr/ADR-101-anuncio-no-inicio-e-ano-jogado.md) | Festas no Início uma semana antes, Páscoa e Festa Junina, tempo do ano e trilha própria | APROVADA | dono 26/12 |
| [102](adr/ADR-102-cartas-vivas.md) | Cartas com verso, moldura que evolui, conjuntos, envelope e três no perfil | APROVADA | dono 26/12 |
| [103](adr/ADR-103-enfeites-de-festa.md) | Enfeites de festa nas telas: Natal elaborado, demais discretas | APROVADA | dono 26/12 |
| [104](adr/ADR-104-personagem-em-3d.md) | Personagem em 3D para girar, com as mesmas peças exportadas do Blender; `three` na stack | APROVADA | dono 26/12 |
| [105](adr/ADR-105-skin-de-cada-edicao.md) | Skin de evento não volta: cada edição traz a sua (emenda às 094, 100 e 101) | APROVADA | dono 26/12 |
| [106](adr/ADR-106-colecoes-de-skins.md) | Seis coleções com 18 skins: lendárias com estágios, entrada, algo que flutua e pedestal; mãos avulsas | APROVADA | dono 26/12 |
| [107](adr/ADR-107-skins-de-festa-lendarias.md) | Skins de festa no nível das lendárias; prêmios do Folclore, Dia das Crianças e Halloween; `event_edition` marca qualquer prêmio de edição única | APROVADA | dono 26/12 |
| [108](adr/ADR-108-oficios-pecas-livres-e-campanhas.md) | Quatro skins de ofício, peças livres no criador, laços de outubro e novembro e acolhimento em setembro | APROVADA | dono 26/12 |
| [109](adr/ADR-109-franquia-certa-de-cada-jogo.md) | Franquia mais específica que aparece no título, edição no lugar do original e fila própria de busca | APROVADA | dono 26/12 |
| [110](adr/ADR-110-janela-da-franquia.md) | Janela da franquia com cartões e detalhes, mesmo do que não se tem; série um nível abaixo da franquia | APROVADA | dono 27/12 |
| [111](adr/ADR-111-comunidade.md) | Comunidade no lugar do Feed: publicações para amigos, abas de capturas e análises; privacidade continua a mais restritiva | APROVADA | dono 28/12 |
| [112](adr/ADR-112-colecoes-em-etapas.md) | Coleções de skins em etapas (rara, épica, lendária) com trava no banco; retrato das missões no resgate | APROVADA | dono 28/12 |
| [113](adr/ADR-113-franquias-e-listas-do-jogador.md) | Ajuste de franquia por pessoa; listas aceitam jogos que não se tem | APROVADA | dono 28/12 |
| [114](adr/ADR-114-salao-em-3d-e-amigos.md) | Herói em destaque em 3D sob demanda; Amigos em cartões com o jogo de agora | APROVADA | dono 28/12 |
| [115](adr/ADR-115-filtros-da-comunidade.md) | Filtros da Comunidade no banco; enfeites inteiros só no Início; Configurações em linguagem simples | APROVADA | dono 28/12 |
| [116](adr/ADR-116-personagem-vivo-e-apresentacao.md) | Personagem que respira, raridade à vista, entrada por coleção e tela de conquista | APROVADA | dono 28/12 |
| [117](adr/ADR-117-estilo-figura-de-anime.md) | Personagens em estilo figura de anime: corpo CC0 com esqueleto, moldes de roupa, rosto pintado; todas as peças refeitas com os mesmos nomes | APROVADA | dono 29/12 |
| [118](adr/ADR-118-esqueleto-unico-dos-personagens.md) | Esqueleto único, corpos masculino e feminino, movimentos por alvos e fotos 2D tiradas pelo motor do app | APROVADA | dono 29/12 |
| [119](adr/ADR-119-efeitos-por-shader.md) | Efeitos contínuos por shader, com uma tela WebGL só; vitrines mostram a skin sem o efeito e o mascote de quem olha | SUBSTITUÍDA pela 124 | dono 29/12 |
| [120](adr/ADR-120-herois-e-viloes.md) | Heróis e Vilões: seis skins fechadas, com personagem, efeito e missões próprios | APROVADA | dono 29/12 |
| [121](adr/ADR-121-acabamento-alto-dos-personagens.md) | Acabamento alto dos personagens: modelo inteiro com física de cabelo e capa, movimento gravado e o Guardião como base livre | APROVADA | dono 30/12 |
| [122](adr/ADR-122-personagem-por-pecas.md) | Personagem por peças num motor só: todas as skins refeitas, roupa em partes e uma cor por zona | APROVADA | dono 30/12 |
| [123](adr/ADR-123-mascotes-que-crescem.md) | Mascotes que crescem: nível próprio com o XP ganho ao lado deles, pelo, movimento, traje e montaria | APROVADA | dono 30/12 |
| [124](adr/ADR-124-efeitos-entradas-e-raridades.md) | Efeitos em profundidade que nascem do contorno do corpo, entradas em 3D e o que cada raridade mostra | APROVADA | dono 30/12 |
| [125](adr/ADR-125-missao-escolhida-e-recomeco.md) | Uma missão escolhida por trilha, recomeço dos prêmios visuais, pedestais como prêmio, boas-vindas e presentes de 2026 refeitos | APROVADA | dono 30/12 |
| [126](adr/ADR-126-as-salas-da-dupla.md) | As cinco salas da dupla: da garagem ao Grande Salão, com os mascotes no chão e a visita em tela cheia | APROVADA | dono 30/12 |

As decisões D1–D21 e as respostas R1–R14 foram aprovadas pelo dono do produto em 2026-10-08 (`docs/PROMPT-APROVACAO-D1-D21.md`).
