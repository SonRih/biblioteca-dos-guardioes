# 01 — Requisitos

> Detalhes de regras no doc 06; modelo no doc 04; fases no doc 13.

## Funcionais

### Conta
- Cadastro, login (e-mail/senha e Google), logout, recuperação de senha e sessão.
- Onboarding: nome de usuário, fuso horário e visibilidade padrão (com "Amigos" pré-selecionado para biblioteca, conclusões e medalhas; sem escolha, tudo fica privado). Na fase Social, o onboarding também pergunta quais tipos de atividade publicar.
- Perfil: nome de exibição, avatar, bio; título, borda e vitrine de medalhas (fase Gamificação).
- Lixeira com 30 dias para desfazer exclusões.
- Exportar meus dados (JSON + CSV) e excluir conta.

### Biblioteca
- Buscar no catálogo e, se não encontrar, **cadastrar manualmente** (sempre disponível).
- Sugestão de correspondência e fusão de jogo manual com o catálogo, por decisão do usuário.
- Editar, remover (lixeira), filtrar, ordenar.
- Status declarado: BACKLOG, PLAYING, ON_HOLD (com motivo: aguardando grupo, aguardando atualização/DLC, dando um tempo, outro), DROPPED, COMPLETED.
- Modo de acompanhamento: história (`STORY`) ou recorrente (`OPEN_ENDED`).
- Jogo principal ("missão atual") e jogos secundários em destaque.
- Favoritos, progresso declarado, avaliação, review e **notas privadas** (texto puro).
- Plataformas/lojas em que o usuário tem ou joga cada jogo.
- Playtime por fonte: total declarado, sessões e (futuramente) integrações; total somado com detalhamento por fonte.

### Jornada
- Sessões (data e duração; início/fim opcionais).
- Conclusões múltiplas (replays), com data parcial, tipo, modo, plataforma, duração, nota, observações e participantes.
- Participantes por nome (Fase 1) e amigos cadastrados com aceite (fase Social).
- Momentos (momento, marco, engraçado, outro) e capturas enviadas pelo usuário.
- Conquistas do jogo registradas manualmente (e, futuramente, importadas).
- Histórico de mudanças de status.

### Estatísticas (doc 18)
- Início com resumo em estilo crônica.
- Área Estatísticas com gráficos, filtros (período, plataforma, gênero, status), comparativos entre períodos, rankings pessoais, distribuições, linha do tempo, marcos, mapa de atividade e resumo anual.
- Estatísticas de amigos/públicas apenas sobre itens visíveis.

### Coleção
- Hall da Fama.
- Coleções/listas pessoais com nomes livres.
- Wishlist com menor preço histórico (valor, data, loja), faixa de preço aceita (mínimo–máximo), preço atual opcional e moeda (BRL padrão).

### Gamificação
- XP por eventos verificáveis, com tetos e idempotência.
- Níveis.
- Medalhas da plataforma em tiers (bronze/prata/ouro).
- Recompensas: títulos, bordas de avatar, medalhas exibíveis em vitrine.

### Social
- Amizades (pedido, aceite, recusa, bloqueio).
- Perfil e biblioteca de amigos conforme privacidade.
- Feed com eventos reais (padrões no doc 10), reações e comentários.

### Integrações
- IGDB para busca e metadados.
- Futuras: Steam, GOG, Epic, Playnite (biblioteca, tempo, conquistas) e fonte de preços (a pesquisar: SteamDB, IsThereAnyDeal).
- Integrações geram sugestões; nada vira dado pessoal sem aceite.
- Tela de saúde das conexões.

## Fora de escopo (até nova ADR)

- Moeda virtual, loja, Premium, ligas e rankings competitivos.
- Rank por letra a partir de % de conquistas.
- Capturas importadas de terceiros.
- Estatísticas offline no MVP.
- Markdown em notas (texto puro no MVP).

## Não funcionais

- isolamento seguro por usuário (RLS testada A×B em toda tabela);
- privado por padrão;
- migrations versionadas;
- LGPD: exportação, exclusão, lixeira, expurgo;
- observabilidade e falhas de integração visíveis;
- tratamento de erros sem vazamento de detalhes;
- desempenho (estatísticas com orçamento definido no doc 18);
- cache local e, em fase própria, offline seletivo e sincronização;
- responsividade (desktop prioritário, arquitetura pronta para mobile);
- acessibilidade razoável, inclusive em gráficos;
- testes automatizados nas áreas críticas;
- deploy reprodutível;
- documentação versionada e ADRs.

Uma feature só é concluída quando domínio, segurança, dados, permissões, estados, erros e testes estiverem considerados.
