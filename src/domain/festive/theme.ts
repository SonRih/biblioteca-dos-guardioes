/**
 * Enfeites das telas por festa (ADR-103). O Natal é o elaborado e tem data própria, de 1º de dezembro ao
 * Dia de Reis; as outras seguem a festa aberta no servidor e são discretas.
 */
export type FestiveTheme =
  'natal' | 'carnaval' | 'cabra' | 'pascoa' | 'arraial' | 'folclore' | 'brinquedos' | 'halloween';

/** A festa mais curta vence, como na sala do Salão. */
const SERIES: readonly (readonly [series: string, theme: FestiveTheme])[] = [
  ['CARNAVAL', 'carnaval'],
  ['PASCOA', 'pascoa'],
  ['FESTA_JUNINA', 'arraial'],
  ['FOLCLORE', 'folclore'],
  ['DIA_DAS_CRIANCAS', 'brinquedos'],
  ['HALLOWEEN', 'halloween'],
  ['ANO_DA_CABRA', 'cabra'],
];

export function festiveTheme(
  /** AAAA-MM-DD no fuso da pessoa. */
  today: string,
  events: readonly { series: string; open: boolean }[] = [],
): FestiveTheme | null {
  const day = today.slice(5);
  if (day >= '12-01' || day <= '01-06') return 'natal';
  return (
    SERIES.find(([series]) => events.some((event) => event.open && event.series === series))?.[1] ??
    null
  );
}
