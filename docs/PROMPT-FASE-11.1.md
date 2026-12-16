# Fase 11.1 — Acabamento do uso diário e identidade visual

A Fase 11 foi revisada e **aprovada**, e o dono testou no staging. Esta fase é **curta** e traz só os ajustes que ele pediu depois de usar. Siga o doc 17 §0: uso pessoal primeiro, **nada é removido**.

## Autorização e economia de uso

São as mesmas regras das fases anteriores:
- Diante de uma dúvida técnica, escolha a opção mais segura e alinhada às ADRs, registre-a e siga, sem o diálogo de perguntas.
- Faça edições pontuais, com commit e push a cada parte estável.
- Migrations têm carimbo **maior que** `20261105090000`, com grants explícitos. Esta fase provavelmente não precisa de nenhuma.
- Relatórios e roadmap usam a data real.
- Nada contra a nuvem.

## Etapas (uma branch e um PR por etapa; merge squash só com CI verde)

### 11.1A — Cronômetro sempre à vista, menu completo e Início sem repetição (`feat/uso-diario-acabamento`)

**1. Widget flutuante do cronômetro em todas as telas**

Hoje ele some no Início (`location.pathname === '/'` em `src/features/timer/components.tsx`).

**Nova regra:**
- **Em todas as telas, inclusive o Início**, o widget aparece sempre que houver sessão ativa (rodando ou pausada).
- **No Início**, ele só fica oculto **enquanto o cartão "Sessão atual" estiver visível na tela**. Use `IntersectionObserver`.
- Quando o dono rola a página e o cartão sai da vista, o widget aparece. Quando o cartão volta, o widget some.
- O cronômetro continua igual: estado no servidor, `RUNNING`/`PAUSED` e os botões Pausar/Retomar/Encerrar.
- **Teste (Vitest):** observer mockado, com o cartão visível (sem widget) e fora da vista (com widget).
- **Teste (Playwright):** iniciar uma sessão pelo "Continuar jogando" no Início → rolar a página → o widget aparece.

**2. Menu completo no computador**

O dono usa monitores grandes (ultrawide, QHD e Full HD 16:9) e achou o "Mais" desnecessário ali.

- **A partir de `lg` (≥ 1024 px)**, mostre **todos os itens em linha**, nesta ordem:
  1. Início
  2. Biblioteca
  3. Zerados
  4. Estatísticas
  5. Wishlist
  6. Coleções
  7. Amigos
  8. Feed
  9. Perfil
  10. Configurações
- Os contadores de Amigos e Feed ficam no próprio item.
- O destaque visual pode separar os cinco primeiros dos demais, por exemplo com um divisor sutil ou um peso menor, sem esconder nada.
- **Abaixo de `lg`** (tablet e celular), mantenha o comportamento atual: os cinco principais e o "Mais".
- **Testes:** atualize os testes do menu e cubra as duas larguras.

**3. Início sem repetição**

Quando o jogo da sessão ativa é também o **jogo principal**:
- o cartão "Missão atual" não repete os botões da sessão;
- ele mostra o jogo, o status e o tempo, com o texto "Sessão em andamento acima" no lugar dos botões.

Na faixa "Continuar jogando", o jogo da sessão ativa mostra só um selo "Em sessão", com Pausar/Encerrar num único lugar.

**4. Telas largas (só registrar)**

Registre no roadmap, como melhoria futura: "aproveitar a largura em monitores grandes (ultrawide/QHD): layouts com colunas laterais na Biblioteca, nas Estatísticas e no Início". **Não implemente nesta fase.** O máximo permitido agora é aumentar a largura útil do conteúdo de forma consistente, se for trivial e não quebrar o mobile.

### 11.1B — Landing e logo de jogos, não de livros (`feat/identidade-jogos`)

O nome é "Biblioteca", mas é de **jogos**. A prateleira de livros da landing e o escudo do logo precisam remeter a jogos.

**Ilustração da landing**

Troque a prateleira de livros por uma **prateleira de caixas de jogos**:
- caixas vistas **de frente ou levemente de lado**, nas proporções de caixa de jogo (estojo de PC/DVD e de console);
- iluminação âmbar por baixo da prateleira, na paleta preto/grafite/âmbar do doc 12;
- opcionalmente um controle apoiado ao lado.

Regras obrigatórias da ilustração:
- **Arte 100% própria**, em SVG/CSS no código ou em imagem otimizada criada por você.
- **Nenhuma capa real**, título real, logotipo ou marca: nada de PlayStation, PS5, Xbox, Steam, Epic, God of War etc.
- As capas são **inventadas e abstratas**: formas, gradientes e silhuetas genéricas, com títulos fictícios ou sem título.
- O foco do dono é **PC** (Steam, GOG, Epic), com PS5 e Xbox como secundários. Reflita isso só pelo **formato** das caixas: a maioria em estojo de PC e algumas em formato de console, com faixas de cor neutras e sem logos.
- Responsiva, leve (sem imagem pesada) e com `alt`/`aria-hidden` corretos.

**Logo (escudo)**

Redesenhe o escudo como um emblema que **mescla um controle e um teclado**. Por exemplo:
- um controle estilizado cuja metade é formada por teclas;
- ou um controle sobre uma fileira de teclas.

Requisitos:
- SVG próprio, legível em 16 px (favicon) e em 32/64 px;
- âmbar sobre fundo escuro;
- mesma forma de escudo;
- atualize o `public/favicon.svg`, o logo do cabeçalho do app e o da landing;
- o ícone para instalar o app fica para a Fase 14, mas deixe o SVG pronto para ser reaproveitado.

**Texto "O que já funciona" da landing**

Ele está desatualizado: fala em "Hall da Fama" e diz que não há uso sem internet. Atualize para o estado real:
- biblioteca com "Tenho esse jogo?";
- sessões com pausa;
- Zerados;
- estatísticas;
- wishlist e coleções;
- uso sem internet;
- medalhas e amigos.

Diga que a importação do Playnite e da Steam **ainda vem**. Não prometa o que não existe.

**Testes e prints**
- Teste de render da landing e do logo.
- Prints da landing e do cabeçalho em desktop e mobile.
- Print do favicon ampliado.

## Ao terminar cada etapa

Resumo curto: link do PR, o que entrou e status do CI.

## Ao terminar a fase

1. Escreva `docs/relatorios/FASE-11.1.md`, com prints:
   - Início com o widget aparecendo ao rolar;
   - menu completo no desktop e "Mais" no mobile;
   - Missão atual sem repetição;
   - landing nova;
   - logo/favicon.
2. Marque a Fase 11.1 no roadmap com a data real.
3. Abra o PR e faça o merge.

Depois **pare**.
