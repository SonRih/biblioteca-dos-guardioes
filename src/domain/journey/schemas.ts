import { z } from 'zod';

/** Limites de duração de sessão do banco (CHECK 1–86400 s, doc 06 §5.7). */
export const SESSION_MAX_SECONDS = 24 * 3600;
export const SESSION_NOTE_MAX = 1000;
export const COMPLETION_NOTES_MAX = 5000;
export const PARTICIPANT_NAME_MAX = 80;
export const PARTICIPANTS_MAX = 20;

const wholeNumber = (label: string, max: number) =>
  z
    .string()
    .trim()
    .refine((value) => value === '' || /^\d{1,5}$/.test(value), `${label}: use só números.`)
    .refine((value) => value === '' || Number(value) <= max, `${label}: no máximo ${String(max)}.`);

/** Horas e minutos do formulário → segundos (vazio conta como zero). */
export function durationFromParts(hours: string, minutes: string): number {
  return (Number(hours.trim() || '0') * 60 + Number(minutes.trim() || '0')) * 60;
}

/** Segundos → horas e minutos para editar. */
export function partsFromDuration(seconds: number | null): { hours: string; minutes: string } {
  if (!seconds) {
    return { hours: '', minutes: '' };
  }
  const totalMinutes = Math.round(seconds / 60);
  return {
    hours: String(Math.floor(totalMinutes / 60)),
    minutes: String(totalMinutes % 60),
  };
}

export const sessionFormSchema = z
  .object({
    localDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Escolha o dia da sessão.'),
    hours: wholeNumber('Horas', 24),
    minutes: wholeNumber('Minutos', 59),
    platformId: z.string(),
    note: z
      .string()
      .trim()
      .max(SESSION_NOTE_MAX, `A nota pode ter até ${String(SESSION_NOTE_MAX)} caracteres.`),
  })
  .superRefine((data, context) => {
    const seconds = durationFromParts(data.hours, data.minutes);
    if (seconds < 60) {
      context.addIssue({
        code: 'custom',
        path: ['hours'],
        message: 'Informe quanto tempo jogou (pelo menos 1 minuto).',
      });
    } else if (seconds > SESSION_MAX_SECONDS) {
      context.addIssue({
        code: 'custom',
        path: ['hours'],
        message: 'Uma sessão vai até 24 horas. Se jogou mais, registre em dias separados.',
      });
    }
  });

export type SessionFormValues = z.input<typeof sessionFormSchema>;

/** Duração opcional da conclusão (horas e minutos; vazio = não informada). */
export const optionalDurationSchema = z
  .object({ hours: wholeNumber('Horas', 99999), minutes: wholeNumber('Minutos', 59) })
  .transform(({ hours, minutes }) => {
    const seconds = durationFromParts(hours, minutes);
    return seconds > 0 ? seconds : null;
  });

/** Nome de participante ("com quem?"): texto livre, 1–80, sem quebras de linha. */
export const participantNameSchema = z
  .string()
  .trim()
  .min(1, 'Digite um nome.')
  .max(PARTICIPANT_NAME_MAX, `Nomes com até ${String(PARTICIPANT_NAME_MAX)} caracteres.`)
  // eslint-disable-next-line no-control-regex
  .refine((value) => !/[\u0000-\u001f\u007f]/.test(value), 'Use só texto, sem quebras de linha.');
