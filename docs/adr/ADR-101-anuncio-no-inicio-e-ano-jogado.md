# ADR-101 — Festas no Início, anúncio de uma semana e o tempo do ano

- **Status:** APROVADA (dono, 26/12/2026: bloco no Início, anúncio "apenas uma semana antes", Páscoa e Festa
  Junina, cartão junto das cartas e tempo até zerar na Retrospectiva)
- **Emendas:** ADR-094 e ADR-100 (prazo do anúncio e calendário), ADR-090 (fundos e trilha da Retrospectiva),
  ADR-093 (cartões no álbum), ADR-095 (som)

## Decisão

1. **Uma semana.** Festa de missões aparece sete dias antes de começar (`private.event_notice()`); antes disso,
   nem ela nem a skin dela aparecem em tela nenhuma. Presente continua aparecendo só no dia. O prazo é do
   servidor: a data simulada do Laboratório vale para ele.
2. **Início mostra o que há para ganhar.** Bloco de festa com a arte, as missões e o avanço, enquanto o baú
   não foi aberto; e "Skins para conquistar", com as três mais perto (prontas primeiro). Cada um leva direto ao
   cartão certo no Guarda-roupa.
3. **O calendário inteiro fica só no Laboratório**, com atalhos para o anúncio e o primeiro dia de cada festa.
4. **Páscoa** (skin Guardião da Toca, Banner Jardim dos Ovos, Salão da Páscoa) e **Festa Junina** (Festeiro do
   Arraial, Banner Noite de São João, Salão do Arraial), com as mesmas missões leves. A Páscoa é a do coelho e
   dos ovos, sem símbolo religioso. O arraial tem lanternas penduradas, nunca balão solto.
5. **Tempo do ano** (`year_games`, `year_genres`, `year_seconds` em `year_recap`): em cada jogo, o maior entre o
   tempo medido no ano (sessões e integrações datadas) e a soma do tempo até zerar das conclusões do ano.
   Somar os dois contaria as mesmas horas duas vezes. Um jogo começado antes e zerado no ano entra com o
   tempo inteiro da conclusão. O estilo do ano segue usando só `top_games` e `top_genres`, tempo medido.
6. **Trilha da Retrospectiva** composta para o app e tocada pelo navegador (`soundtrack.ts`), sem arquivo de
   áudio, em cinco climas. Desligada até a pessoa ligar. **A trilha do jogo tem dono**: não é hospedada nem
   tocada aqui; um botão abre a busca dela no YouTube, em outra aba, e a nossa cala.
7. **Fundos da Retrospectiva**: cenas próprias em 3D (`scripts/arte/fundos.py`) e, nas cenas de um jogo, a arte
   larga que ele já tem na biblioteca.
8. **Cartões de festa ficam no álbum**, com o selo Edição única, também para quem ainda não zerou nada.
