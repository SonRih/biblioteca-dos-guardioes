# Fase 13 — Experiência de uso

As Fases 12 e 12.1 foram aprovadas, e o dono já usou as integrações de verdade: conectou a Steam, procurou os jogos no IGDB e importou 137 jogos. Ele achou o fluxo **com passos demais para alguém leigo** e trouxe uma lista de ajustes de UX e de regras. Esta fase transforma esse retorno em produto.

Leia o **doc 17 §0** (uso pessoal primeiro) e o **§0.1**, que é novo e registra as decisões do dono tomadas aqui.

Você está autorizado a executar a **Fase 13** do `docs/13-ROADMAP.md`, e somente ela. O dono não vai acompanhar em tempo real. Trabalhe de forma autônoma até o fim.

## Autorização e economia de uso

São as mesmas regras das fases anteriores:
- Diante de uma dúvida técnica, escolha a opção mais segura e alinhada às ADRs, registre-a e siga, sem o diálogo de perguntas.
- Faça edições pontuais, com commit e push a cada parte estável.
- **Migrations:**
  - carimbo **maior que** `20261109090000`;
  - grants explícitos, inclusive para `service_role`;
  - o dono faz o `db push`.
- Relatórios e roadmap usam a data real.
- Nada contra a nuvem.
- **Segredos:** documente sempre `secrets set NOME=valor` com o nome explícito. **Nunca** use `--env-file` nas instruções ao dono. O CLI também lê o `supabase/.env` local, e isso já sobrescreveu `APP_ORIGINS` e `PURGE_TRASH_SECRET` no staging. Registre esse aviso no doc 19.

## Etapas (uma branch e um PR por etapa; merge squash só com CI verde)

### 13A — Configurações organizadas, Perfil de verdade e segurança da conta (`feat/configuracoes-perfil`)

**1. Configurações em seções**

Troque a tela única e longa por um menu de seções: lateral no desktop, lista que abre cada seção no mobile. Cada seção tem a própria rota, por exemplo `/configuracoes/conta`.

As seções são:
- **Conta:** e-mail e senha;
- **Perfil:** nome, @, bio, foto, título, moldura e vitrine;
- **Privacidade:** visibilidades;
- **Preferências:** fuso e lembrete de sessão;
- **Feed;**
- **Importar e conectar;**
- **Sincronização;**
- **Dados:** exportar e excluir conta.

Nada some: cada coisa que existe hoje vai para uma seção.

**2. "Perfil" no menu abre o perfil, não as configurações**

O item **Perfil** abre a **página do seu perfil** como ela é vista: cabeçalho, vitrine, medalhas, Zerados recentes e números principais. O dono vê tudo o que é dele, inclusive o que é privado, com selos de visibilidade nos itens.

Na página há um botão **"Editar perfil"** que leva a Configurações → Perfil, e o atalho "Ver como os outros veem" (o perfil público que já existe).

**3. Cabeçalho único do perfil com banner** (backlog do dono)

Junte foto (maior), nome, @, título, nível, barra de XP e "faltam N XP" num **bloco só**, com **banner de fundo**.

O banner é uma **nova categoria de recompensa** (`PROFILE_BANNER`), desbloqueada por nível como as molduras:
- arte própria em SVG/CSS na paleta do projeto, com 5 a 6 banners por faixa de nível;
- equipado por RPC (`equip_reward`), que valida o desbloqueio;
- visível no perfil público conforme `achievements_visibility`.

**4. Recorte da foto** (backlog do dono)

Ao trocar a foto, abre uma janela com **zoom**, **arrastar para enquadrar** e **prévia redonda**, como no WhatsApp.
- O recorte acontece no navegador, em canvas, e só a imagem final é enviada.
- Valem os mesmos tipos, limite e validação de hoje.
- Avalie uma biblioteca pequena e mantida de recorte ou faça com canvas próprio. Se usar biblioteca, ADR curta.
- Tem que funcionar com teclado e no celular (toque e pinça).

**5. Trocar senha exige a senha atual**
- O formulário pede **senha atual**, nova senha e confirmação.
- Use o fluxo do Supabase Auth com a senha atual. Documente no relatório que o dono deve ligar **"Require current password when updating"** em Authentication → Email.
- **Conta criada só com Google** (sem senha): o formulário mostra "Criar uma senha", com confirmação por código enviado ao e-mail (reautenticação do Supabase), em vez de pedir uma senha atual que não existe.
- Erros claros e testes.

**6. Sair com confirmação**

O botão **Sair** abre uma confirmação com três opções:
- **"Sair deste aparelho"**;
- **"Sair de todos os aparelhos"** (`signOut` com escopo global);
- **Cancelar**.

O aviso de pendências offline (Fase 10) continua valendo dentro dessa confirmação.

### 13B — Plataformas mais precisas (`feat/plataformas-detalhe`)

**Ao escolher onde joga** (adicionar jogo, plataformas do jogo, conclusão, compra):
- **PlayStation, Xbox e Nintendo** abrem a escolha da **geração/console**. As plataformas filhas já existem (doc 04: PS1–PS5, Vita, PSP, Xbox até o Series, NES até o Switch 2…). Escolher a família sem console continua permitido ("PlayStation (não sei qual)").
- **PC** pode detalhar a loja, como já acontece com Steam, Epic, GOG etc.
- **"Outra"** abre um campo para **dar nome** à plataforma, por exemplo "Mega Drive" ou "Emulador".

**Plataformas personalizadas** são do usuário, sem se misturar com as globais:
- tabela própria ou modelo equivalente, com RLS do dono e unicidade por usuário e nome normalizado;
- aparecem nas próximas escolhas dele;
- são contadas nas estatísticas como plataforma própria;
- ADR curta.

**Estatísticas por plataforma** passam a mostrar o console específico quando houver ("PS2: 12 zerados"). O agrupamento por família continua disponível.

**Testes:** pgTAP (RLS e unicidade das personalizadas), Vitest dos seletores e Playwright de adicionar um jogo como PS2 e criar a plataforma "Mega Drive".

### 13C — XP por tamanho da biblioteca (`feat/xp-marcos-biblioteca`)

**Decisão do dono** (doc 17 §0.1): importar a biblioteca deve dar progresso. A regra é por **marcos do tamanho da biblioteca**, nunca por jogo importado.

**Marcos:**
- ao alcançar N jogos na biblioteca, de qualquer origem e sem contar a lixeira, ganha XP **uma vez por marco**;
- as faixas crescem e o XP por faixa cresce **menos que proporcionalmente**, para não virar uma "escada" fácil;
- sugestão de ponto de partida: 10 jogos → 10 XP, 25 → 20, 50 → 30, 100 → 50, 200 → 75, 350 → 100, 500 → 125, 750 → 150 e 1000 → 200;
- defina os valores finais na **ADR-066**, emenda da ADR-028 e da ADR-050, com a simulação para uma biblioteca de 150 jogos e para uma de 500.

**Regras do marco:**
- concedido por `grant_xp` no servidor, idempotente por marco;
- regra própria em `xp_rules` (ex.: `LIBRARY_MILESTONE`);
- **não é revogado** se a biblioteca diminuir depois, mesma lógica das medalhas; registre isso.
- O XP **por jogo** continua igual: o manual dá XP com o teto diário, e o importado não dá XP por item. Isso evita farm por reimportação.
- O cliente nunca escolhe o valor.

**Retroativo:** quem já tem biblioteca grande, como o dono com 137 jogos importados, recebe os marcos já alcançados. Use `rebuild_xp` ou uma migration que avalie os marcos de todos, de forma idempotente.

**Atualize:**
- o **CLAUDE.md**, nas regras críticas, de "Integrações … nunca geram XP" para "Integrações nunca geram XP por item importado; marcos de tamanho da biblioteca, de qualquer origem, podem gerar XP (ADR-066)";
- o doc 11;
- a lista de motivos legíveis do histórico de XP ("Sua biblioteca chegou a 100 jogos").

**Testes:** pgTAP para marco único, idempotência, importação grande, ausência de XP por item importado, não revogação, retroativo e cliente sem escrita.

### 13D — Tempo da Steam nas estatísticas e na página do jogo (`feat/tempo-fontes-estatisticas`)

**Problema:** o dono importou a Steam (ex.: Just Cause 3 com 48 h), mas as **Estatísticas → Tempo** de "este ano" não mostram esses jogos, porque só contam sessões com data.

**Limite técnico:**
- a Steam Web API só dá o **total acumulado** (`playtime_forever`), o tempo das **últimas 2 semanas** e a **última vez jogado** (`rtime_last_played`);
- **não existe histórico de sessões** da Steam;
- não invente distribuição por dia ou por ano (doc 18: data do fato e precisão).

**O que fazer:**

**1. Guardar dados de cada sincronização:**
- grave `last_played_at` (de `rtime_last_played`) e `playtime_2weeks`;
- cada sincronização grava o snapshot do total;
- a **diferença entre dois snapshots** é tempo jogado **naquele intervalo**. Daqui para frente, isso gera horas por período com precisão de intervalo. Registre a regra no doc 18, com regra numerada nova.

**2. Duas leituras na aba Tempo**, com um seletor claro:
- **"Tempo registrado"**: hoje, sessões e intervalos com data;
- **"Total por jogo (lojas + sessões)"**: o total que o jogo tem, somando as fontes conforme a ADR-016.

No filtro "este ano", o modo **Total** mostra os jogos **jogados no ano** (última vez jogado no ano, sessão no ano ou intervalo de snapshot no ano), cada um com o **total acumulado** e o rótulo "total acumulado; última vez jogado em 12/2026". Nunca chame isso de "horas jogadas em 2026".

O modo "toda a vida" do Total é a soma por jogo.

**3. Rankings e listas clicáveis:** todo jogo citado em Estatísticas, Resumo do ano, Zerados e Feed **abre a página do jogo**. Faça uma varredura.

**4. Página do jogo:** o "Atualizado em 17 de dez" hoje confunde.
- Mostre "**Steam:** 48 h · sincronizado em 17/12/2026 · **última vez jogado:** dd/mm/aaaa";
- e o **tempo real** (sessões) separado.

**5. Conclusões:**
- nada vira conclusão sozinho;
- ao registrar uma conclusão de um jogo que tem tempo de loja, o formulário **sugere** "Usar 48 h (total da Steam) como duração?", e o dono aceita ou edita.

**6. Sincronização da Steam:**
- deixe claro na tela que **jogos comprados depois** só aparecem após sincronizar;
- adicione a opção, **desligada por padrão**, "Sincronizar a Steam ao abrir o app (no máximo 1x por dia)". Ela é disparada pelo próprio usuário ao abrir o app, o que respeita "a pedido do usuário" dos termos; registre na ADR-064;
- jogos novos da sincronização vão para a revisão, com "Procurar no IGDB" automático para os que têm appid.

**Testes:** pgTAP e Vitest das duas leituras, sem distribuição inventada; intervalo entre snapshots; última vez jogado; rótulos; links clicáveis.

### 13E — Importação guiada para iniciantes (`feat/importacao-guiada`)

**Objetivo do dono:** um amigo leigo precisa conseguir trazer a biblioteca sem se perder.

**1. Onboarding:**
- depois de criar a conta, uma etapa **"Traga sua biblioteca"** (pulável) com a Steam em destaque: cole o link do perfil → **um clique** → conecta, procura no IGDB e mostra "Encontramos 137 jogos. Entrar todos como 'Na fila'?" → pronto;
- só o que for duvidoso (sugestões e sem par) fica para revisar depois, com um aviso na Biblioteca "7 jogos esperando sua revisão".

**2. Assistente em passos** na tela Importar e conectar: (1) escolher a fonte → (2) conectar/enviar → (3) procurando… → (4) revisar só o que precisa → (5) pronto. Ele substitui a página longa atual, mantendo o modo detalhado para quem quiser.

**3. Página "Como importar sua biblioteca"**, ligada no onboarding, em Importar e na ajuda, com passo a passo e imagens próprias (prints do app):
- Steam;
- Playnite (GOG, Epic, Amazon e outras), com o script;
- planilha de zerados;
- jogos de fora, como console antigo ou jogo sem loja.

**4. Ajuda contextual:** um "?" curto nos pontos que hoje exigem leitura longa.

**5. Playwright:** conta nova → onboarding → Steam simulada em um clique → Biblioteca preenchida.

### 13F — Varredura de UX e relatório (`docs/relatorio-fase-13`)

**Varredura:**
- passe pelo app inteiro como um usuário novo e como o dono;
- liste no relatório os atritos encontrados (passos demais, textos longos, botões duplicados, estados vazios pobres, links que deveriam existir);
- **corrija os pequenos**;
- registre os grandes no backlog do roadmap.

**Roadmap:** a renumeração (Valor da biblioteca = Fase 14, Mobile = Fase 15) e o backlog (extensão do Playnite, personalização visual, telas largas) já foram registrados. Só acrescente o que a varredura encontrar.

**Relatório `docs/relatorios/FASE-13.md`:**
- prints em desktop e mobile;
- migrations para o `db push`;
- Edge Functions para deploy, com o comando;
- o que o dono precisa ligar no painel ("Require current password when updating");
- decisões.

Marque a Fase 13 no roadmap com a data real, abra o PR e faça o merge.

Depois **pare**.
