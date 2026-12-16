import { FunctionsFetchError, FunctionsHttpError } from '@supabase/supabase-js';
import { z } from 'zod';

import {
  CatalogFailure,
  EXTERNAL_SOURCES,
  HEALTH_SOURCES,
  GAME_KINDS,
  type CatalogErrorCode,
} from '../../domain/catalog/types';
import type { CatalogPort } from '../../domain/ports/catalog-port';
import type { AppSupabaseClient } from './client';

/** Respostas das Edge Functions do catálogo, conferidas antes de chegar à UI. */
const candidateSchema = z.object({
  source: z.enum(EXTERNAL_SOURCES),
  externalId: z.string().min(1),
  title: z.string().min(1),
  firstRelease: z.object({
    date: z.string().nullable(),
    precision: z.enum(['DAY', 'MONTH', 'YEAR', 'UNKNOWN']),
  }),
  coverUrl: z.url({ protocol: /^https$/ }).nullable(),
  kind: z.enum(GAME_KINDS),
  editionTitle: z.string().nullable(),
  parent: z.object({ externalId: z.string(), title: z.string() }).nullable(),
  platforms: z.array(z.string()),
  genres: z.array(z.string()),
  trackingHint: z.enum(['STORY', 'OPEN_ENDED']).nullable(),
  catalogGameId: z.string().nullable(),
  userGameId: z.string().nullable(),
});

const unavailableSchema = z.object({
  status: z.literal('unavailable'),
  reason: z.enum(['unconfigured', 'unstable']),
});

const searchSchema = z.discriminatedUnion('status', [
  z.object({
    status: z.literal('ok'),
    results: z.array(candidateSchema.extend({ children: z.array(candidateSchema) })),
  }),
  unavailableSchema,
]);

const importSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('ok'), gameId: z.string(), userGameId: z.string().nullable() }),
  unavailableSchema,
]);

const healthSchema = z.object({
  connections: z.array(
    z.object({
      source: z.enum(HEALTH_SOURCES),
      status: z.enum(['available', 'unconfigured', 'unstable']),
    }),
  ),
});

const FUNCTION_ERRORS: Partial<Record<string, CatalogErrorCode>> = {
  rate_limited: 'rate_limited',
  not_found: 'not_found',
};

async function toCatalogFailure(error: unknown): Promise<CatalogFailure> {
  if (error instanceof FunctionsHttpError) {
    try {
      const body = (await (error.context as Response).json()) as { error?: unknown };
      const code = typeof body.error === 'string' ? FUNCTION_ERRORS[body.error] : undefined;
      return new CatalogFailure(code ?? 'unknown');
    } catch {
      return new CatalogFailure('unknown');
    }
  }
  if (error instanceof FunctionsFetchError || error instanceof TypeError) {
    return new CatalogFailure('network');
  }
  return new CatalogFailure('unknown');
}

async function invoke<T>(
  client: AppSupabaseClient,
  name: string,
  body: unknown,
  schema: z.ZodType<T>,
): Promise<T> {
  let response: { data: unknown; error: unknown };
  try {
    response = await client.functions.invoke(name, { method: 'POST', body: body as object });
  } catch (error) {
    throw await toCatalogFailure(error);
  }
  if (response.error) {
    throw await toCatalogFailure(response.error);
  }
  const parsed = schema.safeParse(response.data);
  if (!parsed.success) {
    throw new CatalogFailure('unknown');
  }
  return parsed.data;
}

export function createSupabaseCatalogAdapter(client: AppSupabaseClient): CatalogPort {
  return {
    async searchExternal(query, options = {}) {
      const result = await invoke(
        client,
        'catalog-search',
        {
          query,
          ...(options.year === undefined ? {} : { year: options.year }),
          ...(options.link ? { link: true } : {}),
        },
        searchSchema,
      );
      return result;
    },

    async importExternal(source, externalId) {
      return invoke(client, 'catalog-import', { source, externalId }, importSchema);
    },

    async connectionsHealth() {
      const result = await invoke(client, 'connections-health', {}, healthSchema);
      return result.connections;
    },
  };
}
