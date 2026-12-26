import { z } from 'zod';

/**
 * Calendário de festas (ADR-100). As datas vêm do banco, que calcula a Páscoa e o que depende dela.
 * `ready` diz se a festa já tem prêmios; sem eles, está em preparação.
 */
export const festivalsSchema = z
  .array(
    z.object({
      key: z.string(),
      series: z.string(),
      name: z.string(),
      starts_on: z.string(),
      ends_on: z.string(),
      open: z.boolean(),
      ready: z.boolean(),
    }),
  )
  .transform((rows) =>
    rows.map(({ starts_on, ends_on, ...row }) => ({
      ...row,
      startsOn: starts_on,
      endsOn: ends_on,
    })),
  );
export type Festival = z.infer<typeof festivalsSchema>[number];
