import { z } from 'zod';

/** Lista vinda do servidor em que o que esta versão do app não entende fica de fora, sem derrubar o resto. */
export const known = <T extends z.ZodType>(item: T) =>
  z
    .array(item.nullable().catch(null))
    .transform((rows) => rows.filter((row): row is NonNullable<typeof row> => row !== null));
