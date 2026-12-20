import { z } from 'zod';

/** Limites de duração de sessão do banco (CHECK 1–86400 s, doc 06 §5.7). */
export const SESSION_MAX_SECONDS = 24 * 3600;
export const SESSION_NOTE_MAX = 1000;
export const COMPLETION_NOTES_MAX = 5000;
/** Dificuldade da conclusão: texto curto (14.3A, ADR-075). */
export const DIFFICULTY_MAX = 40;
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

export const MOMENT_TITLE_MAX = 120;
export const MOMENT_BODY_MAX = 5000;

/** Momento: título ou texto (pelo menos um), limites do banco. */
export const momentTextSchema = z
  .object({
    title: z
      .string()
      .trim()
      .max(MOMENT_TITLE_MAX, `O título pode ter até ${String(MOMENT_TITLE_MAX)} caracteres.`),
    body: z
      .string()
      .trim()
      .max(MOMENT_BODY_MAX, `O texto pode ter até ${String(MOMENT_BODY_MAX)} caracteres.`),
  })
  .refine((value) => value.title !== '' || value.body !== '', {
    path: ['title'],
    message: 'Escreva um título ou um texto.',
  })
  .transform((value) => ({ title: value.title || null, body: value.body || null }));

export const ACHIEVEMENT_NAME_MAX = 200;
export const ACHIEVEMENT_DESCRIPTION_MAX = 1000;
export const ICON_URL_MAX = 2048;

/** Ícone por URL: só https, sem espaços, aspas ou sinais de tag (mesmo CHECK do banco). */
export const iconUrlSchema = z
  .string()
  .trim()
  .max(ICON_URL_MAX, 'Endereço longo demais.')
  .refine(
    (value) => value === '' || /^https:\/\/[^\s<>"]+$/.test(value),
    'Use um endereço que comece com https://.',
  )
  .transform((value) => value || null);

export const achievementTextSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Dê um nome à conquista.')
    .max(ACHIEVEMENT_NAME_MAX, `O nome pode ter até ${String(ACHIEVEMENT_NAME_MAX)} caracteres.`),
  description: z
    .string()
    .trim()
    .max(
      ACHIEVEMENT_DESCRIPTION_MAX,
      `A descrição pode ter até ${String(ACHIEVEMENT_DESCRIPTION_MAX)} caracteres.`,
    )
    .transform((value) => value || null),
  iconUrl: iconUrlSchema,
});
