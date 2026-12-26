import { festiveTheme, type FestiveTheme } from '../../domain/festive/theme';
import { useEffectsPrefs } from '../../shared/fx/prefs';
import { useUserClock } from '../journey/use-journey';
import { useLab } from '../lab/use-lab';
import { useWardrobe } from '../progress/use-progress';

/** Hoje no fuso da pessoa; na conta de testes, a data simulada. */
export function useToday(): string {
  const { today } = useUserClock();
  return useLab().data?.today ?? today;
}

/** A festa que enfeita as telas agora; nulo fora de época ou com os enfeites desligados. */
export function useFestiveTheme(): FestiveTheme | null {
  const day = useToday();
  const events = useWardrobe().data?.events;
  const { decor } = useEffectsPrefs();
  return decor ? festiveTheme(day, events) : null;
}
