# 17 — Diretrizes do Produto (decisões do dono do produto)

> Registradas em 08/10/2026, após análise do histórico (doc 15) e da referência Gamer Clube (doc 16).
> Estas diretrizes complementam os docs 00–14. Onde detalharem algo, valem como direção aprovada; a implementação ainda passa pelas decisões D1–D20 e ADRs.

## 0. Atualização de 16/12/2026 — uso pessoal primeiro

O dono revisou a direção: a Biblioteca é, antes de tudo, **a ferramenta dele**, que ele usa todo dia. Amigos podem usar, mas o produto não é pensado para o público em geral. Nada do que já existe é removido nem desligado; o que muda é a prioridade e o destaque.

O que importa no dia a dia, em ordem:

1. **Tempo real de jogo.** Ele costuma deixar o jogo aberto e sair; o tempo do save não é o tempo jogado. Sessões precisam de iniciar, **pausar, retomar** e encerrar com rapidez, e de um jeito fácil de corrigir quando esqueceu o jogo aberto.
2. **Onde está cada jogo.** Saber em que loja/plataforma ele tem cada jogo (Steam, Epic, GOG…), para jogar pela certa e **não comprar repetido**.
3. **Zerados.** A lista de jogos zerados (a planilha original) bem cuidada. Na interface, "Hall da Fama" passa a se chamar **Zerados**.
4. **Integrações para não digitar tudo:** importar a biblioteca do **Playnite** (que já junta Steam, Epic, GOG e outras) e sincronizar a **Steam** pela API oficial.
5. **Valor da biblioteca:** um painel discreto por plataforma — jogos, zerados, horas, quanto custou, quanto vale hoje e custo por hora ("valeu a pena?"), no espírito da calculadora do SteamDB, usando só fontes com API e termos que permitam.

Gamificação (XP, medalhas), amigos e feed continuam existindo e funcionando, como complemento — sem disputar espaço com os itens acima. Termos de uso e política de privacidade seguem em versão simples de projeto pessoal; revisão jurídica só se um dia abrir para o público.

## 0.1 Decisões de 17/12/2026 (depois de usar as integrações)

- **Simplicidade para leigos:** trazer a biblioteca precisa ser guiado e com poucos cliques (Steam já no onboarding, assistente em passos, página "Como importar").
- **XP por marcos da biblioteca:** ter a biblioteca grande dá progresso — XP uma vez por marco de tamanho (10, 25, 50, 100… jogos), com ganho crescente menos que proporcional. Continua valendo: nenhum XP por item importado.
- **Plataformas precisas:** console específico (PS1–PS5, Xbox, Nintendo) e plataformas personalizadas ("Outra" com nome).
- **Perfil é perfil:** o menu Perfil abre o perfil de verdade; edição fica em Configurações, que passa a ser dividida em seções. Personalização visual (banners por nível, molduras e, no futuro, temas) é importante para o dono.
- **Segurança da conta no dia a dia:** trocar senha exige a senha atual; sair pede confirmação (este aparelho / todos).
- **Tempo das lojas conta:** o total da Steam aparece nas estatísticas como "total acumulado", sem inventar horas por ano; daqui em diante, a diferença entre sincronizações vira tempo por período.

## 0.2 Decisão de 25/12/2026 — biblioteca de GAMES, nunca de livros

O nome "Biblioteca" confunde. Nenhuma arte, texto ou ilustração pode parecer biblioteca de livros:

- nada de livros, páginas abertas, pergaminhos ou lombadas lisas; no lugar, caixas de jogo (com a faixa da plataforma, o disco ou o cartucho), consoles, controles, portáteis e fliperamas;
- na primeira tela de quem chega, "games" ou "jogos" aparece escrito e na imagem;
- "estante" e "prateleira" valem quando está claro que são de jogos.

## 0.3 Decisões de 25/12/2026 — festas do ano

- **Presente é presente:** no Natal, todo mundo ganha, sem missão. Os outros eventos pedem registro e atividade, com missões curtas.
- **Edição única:** o que é de uma festa daquele ano não volta. No ano seguinte, o item é outro. A categoria se chama "Edição única", não "lendária".
- **Festas brasileiras:** Carnaval, Páscoa, Festa Junina, Folclore e as outras entram com skin, banner e decoração para a sala.
- **Sozinho, sem manutenção por mês:** as datas ficam programadas. Cada festa abre uns 7 dias antes e dura de 15 dias a dois meses, conforme a importância.
- **Campanhas de conscientização** têm lugar, com cuidado: apoio e informação, nunca missão ou prêmio sobre saúde mental.
- **Itens especiais têm vida:** luz, partículas e som, com o som só para quem ligar.
- **Inspiração, não cópia:** personagens e naves famosas servem de referência de clima, nunca de desenho.

## 1. Foco do produto

Ordem de importância:

1. **Biblioteca e análise de dados** — registrar a jornada e *exibir informação útil* sobre ela: estatísticas, histórico, padrões, marcos, tempo, conclusões, comparativos ao longo do tempo.
2. **Gamificação pessoal** — conquistas, níveis e recompensas que dão sensação de progresso.
3. **Social** — interação leve: ver a jornada e as conquistas dos amigos, reagir, comentar.

O social existe e é desejado, mas não é o motor. Telas de análise e biblioteca têm prioridade sobre feed.

## 2. Referências externas são só referência

O Gamer Clube (doc 16) e qualquer outro site servem como inspiração pontual. Nenhuma funcionalidade entra por ter sido vista lá; entra só se respeitar os docs 00–14 e for aprovada.

## 3. O usuário é a fonte da verdade sobre o próprio status

Problema real observado no Gamer Clube com a biblioteca do próprio dono:

| Jogo | O site diz | A verdade |
|---|---|---|
| Green Hell | Dropado | Zerado |
| Just Cause 3 | Dropado | Zerado |
| The Crew Motorfest | Finalizado | Não zerado |
| Borderlands 2 | Dropado | Pausado, aguardando a squad |

Regras que decorrem disso:

- Status e conclusões são **declarados pelo usuário**. Nada é inferido por inatividade, horas jogadas ou % de conquistas (reforça ADR-005).
- Integrações podem **sugerir** ("A Steam indica que você desbloqueou a conquista final — marcar como concluído?"), nunca alterar sozinhas.
- Conclusão ≠ 100% de conquistas. São coisas independentes: um jogo pode estar zerado com 30% de conquistas, ou com 100% sem estar "zerado" no sentido do usuário.
- Deve existir um estado/motivo para pausa com contexto, por exemplo "aguardando grupo/squad", distinto de abandono.
- Importações nunca sobrescrevem status, conclusões ou notas definidos manualmente.
- Registrar ou importar uma conclusão é o dono declarando que zerou: o jogo vai para Concluído e, se for a única conclusão com nota e o jogo não tiver nota, a nota dela vira a do jogo (22/12/2026, ADR-083). Depois o dono pode declarar outro status.

## 4. Gamificação e recompensas

Quer-se:

- **Conquistas da plataforma** (badges/medalhas próprias do sistema), no estilo da medalha "Anfitrião Bronze — Trouxe 1 amigo": ícone, nome, tier (bronze/prata/ouro…), descrição curta.
- **Níveis** por XP vindo de eventos verificáveis (doc 11).
- **Recompensas desbloqueáveis**, ao menos:
  - títulos exibidos no perfil;
  - bordas/molduras para a foto de perfil;
  - medalhas exibíveis no perfil (vitrine).
- Conquistas e desbloqueios podem gerar atividade no feed, se o usuário permitir.

Não se quer (até decisão contrária):

- moeda virtual comprável, loja paga ou Premium;
- ligas com rebaixamento ou ranking competitivo como centro da experiência;
- limitar funções básicas para empurrar monetização.

Regras: o cliente nunca concede conquista, XP ou recompensa a si mesmo; desbloqueios são idempotentes e auditáveis; tiers devem ser alcançáveis sem grind.

## 5. Social desejado

- Ver perfil, biblioteca (conforme privacidade) e conquistas de amigos.
- Feed com eventos reais: conclusão, replay, conquista da plataforma, nível, captura, momento.
- Reações e comentários.
- Privado por padrão (doc 05 / D8).

## 6. Requisitos herdados da v1 (ainda válidos)

- Jogo principal / "missão atual" em destaque, com jogos secundários.
- Wishlist com **menor preço histórico** e **preço que aceito pagar** (fonte de preços a definir).
- Capturas: somente as enviadas pelo usuário, nunca importadas de terceiros.
- Capas e banners por URL externa, com enriquecimento opcional (IGDB).

## 7. Ideias da referência aprovadas como direção (a detalhar)

- Listas pessoais com nomes humanos (ex.: "No radar", "Dando uma pausa"), separadas do status de domínio.
- Perfil com marcos (linha do tempo) e mapa de atividade.
- Resumo anual.
- Página do jogo organizada em abas.
- Indicador de saúde das integrações.
