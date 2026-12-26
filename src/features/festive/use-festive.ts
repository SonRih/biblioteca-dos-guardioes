import { festiveTheme, type FestiveTheme } from '../../domain/festive/theme';
import { useEffectsPrefs } from '../../shared/fx/prefs';
import { useUserClock } from '../journey/use-journey';
import { useLab } from '../lab/use-lab';
import { useWardrobe } from '../progress/use-progress';

/** A festa que enfeita as telas agora; nulo fora de época ou com os enfeites desligados. */
export function useFestiveTheme(): FestiveTheme | null {
  const { today } = useUserClock();
  // Na conta de testes, vale a data simulada.
  const day = useLab().data?.today ?? today;
  const events = useWardrobe().data?.events;
  const { decor } = useEffectsPrefs();
  return decor ? festiveTheme(day, events) : null;
}
