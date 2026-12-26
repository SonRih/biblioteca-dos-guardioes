import { campaignOf } from '../../domain/festive/campaign';
import { todayIn } from '../../domain/journey/dates';
import azul from '../../shared/arte/laco-azul.webp';
import rosa from '../../shared/arte/laco-rosa.webp';
import { cn } from '../../shared/cn';
import { useEffectsPrefs } from '../../shared/fx/prefs';
import { useSessionState } from '../auth/session-context';
import { useToday } from './use-festive';

const RIBBONS = {
  'outubro-rosa': { art: rosa, name: 'Laço do Outubro Rosa' },
  'novembro-azul': { art: azul, name: 'Laço do Novembro Azul' },
} as const;

function RibbonOf({ today, small }: { today: string; small: boolean }) {
  const campaign = campaignOf(today);
  const { decor } = useEffectsPrefs();
  if (!decor || !campaign || campaign === 'setembro-amarelo') return null;
  const { art, name } = RIBBONS[campaign];
  return (
    <img
      src={art}
      // Na foto pequena do cabeçalho, é só enfeite.
      alt={small ? '' : name}
      className={cn(
        'pointer-events-none absolute z-10 max-w-none rotate-6 drop-shadow-[0_2px_4px_rgb(0_0_0/0.6)]',
        small ? '-bottom-1.5 -right-2 size-6' : '-bottom-[6%] -right-[8%] size-[42%]',
      )}
    />
  );
}

function MemberRibbon({ small }: { small: boolean }) {
  return <RibbonOf today={useToday()} small={small} />;
}

/**
 * O laço da campanha preso na foto de perfil, em outubro e novembro (ADR-108). A página pública também
 * mostra fotos: sem sessão, vale a data do aparelho.
 */
export function CampaignRibbon({ small }: { small: boolean }) {
  if (useSessionState().status === 'authenticated') return <MemberRibbon small={small} />;
  const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
  return <RibbonOf today={todayIn(timeZone)} small={small} />;
}
