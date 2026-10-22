import type { Visibility } from '../../domain/account/types';

/** Visibilidade da lista, na linguagem das configurações. */
export const VISIBILITY_TEXT: Record<Visibility, string> = {
  PRIVATE: 'Só eu',
  FRIENDS: 'Amigos',
  PUBLIC: 'Público',
};
