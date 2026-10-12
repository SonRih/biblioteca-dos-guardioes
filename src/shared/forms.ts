import { useCallback, useState } from 'react';
import { z } from 'zod';

export type FieldErrors<T> = Partial<Record<keyof T & string, string>>;

/**
 * Estado mínimo de formulário validado por Zod: valores, primeiro erro de cada
 * campo e validação no envio. Erro de um campo some quando ele é editado.
 */
export function useZodForm<T extends Record<string, string>>(
  schema: z.ZodType<unknown, T>,
  initial: T,
) {
  const [values, setValues] = useState<T>(initial);
  const [errors, setErrors] = useState<FieldErrors<T>>({});

  const setField = useCallback((name: keyof T & string, value: string) => {
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => {
      if (!(name in current)) {
        return current;
      }
      return Object.fromEntries(
        Object.entries(current).filter(([key]) => key !== name),
      ) as FieldErrors<T>;
    });
  }, []);

  /** Valida tudo; devolve true quando válido. */
  const validate = useCallback((): boolean => {
    const result = schema.safeParse(values);
    if (result.success) {
      setErrors({});
      return true;
    }
    const fieldErrors: FieldErrors<T> = {};
    for (const issue of result.error.issues) {
      const key = issue.path[0];
      if (typeof key === 'string' && !(key in fieldErrors)) {
        fieldErrors[key as keyof T & string] = issue.message;
      }
    }
    setErrors(fieldErrors);
    return false;
  }, [schema, values]);

  return { values, errors, setField, validate };
}
