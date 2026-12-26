# ADR-105 — Cada edição de festa traz uma skin nova

- **Status:** APROVADA (dono, 26/12/2026: "skin de eventos não volta mais, todo evento vem uma skin nova")
- **Emenda:** ADR-094 (baú de evento), ADR-100 (calendário) e ADR-101 (prêmios de Páscoa e Festa Junina)

## Decisão

1. **A skin é da edição, não da festa.** `rewards.event_edition` aponta para um evento com data. Passada a
   edição, ninguém mais ganha aquela skin; quem ganhou fica com ela para sempre.
2. **O banco garante:** skin de evento sem edição é recusada, e a edição precisa ser da mesma festa.
3. **Banner, moldura e sala continuam voltando** com a festa, para quem ainda não tem.
4. **A tela avisa** no próprio prêmio: "Só nesta edição, não volta". Sem contagem regressiva nem pressão.
5. **Já ganhou, não muda nada:** nenhuma linha de `user_rewards` é tocada.

## Consequências

- Toda edição pede arte nova antes do anúncio (uma semana antes de começar). Se faltar, a festa abre com o
  que volta todo ano, sem skin.
- Prontas: Ano da Cabra, Carnaval, Páscoa e Festa Junina de 2027. A cada ano, uma skin nova por festa.
