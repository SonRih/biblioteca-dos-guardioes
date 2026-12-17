import type { Visibility } from '../../domain/account/types';

export const VISIBILITY_LABELS: Record<Visibility, string> = {
  PRIVATE: 'Só eu',
  FRIENDS: 'Amigos',
  PUBLIC: 'Público',
};
