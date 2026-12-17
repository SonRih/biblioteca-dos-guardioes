import type { PublicProfileState, SectionState } from '../../domain/profile/types';
import { audienceOf } from './use-profile-state';

/**
 * Por que uma seção do perfil está sem jogos, dito com clareza a quem olha (Fase 13.1B):
 * - seção fechada: "A biblioteca de Fulano é privada";
 * - seção aberta, mas tudo restrito: "Fulano ainda não compartilhou jogos com amigos";
 * - vazio de verdade: "Fulano ainda não tem jogos aqui".
 * Nunca revela quantos itens o dono tem; só se há algo que este leitor não vê.
 */
export function sectionMessage(
  name: string,
  what: { closed: string; empty: string; unit: string },
  section: SectionState,
  state: PublicProfileState,
): string {
  if (!section.open) {
    return what.closed.replace('{nome}', name);
  }
  if (section.hasHidden) {
    return `${name} ainda não compartilhou ${what.unit} ${audienceOf(state)}.`;
  }
  return what.empty.replace('{nome}', name);
}
