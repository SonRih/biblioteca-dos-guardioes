import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Respostas reais do IGDB gravadas por `scripts/record-igdb-fixtures.mjs`
 * (sem credenciais). Caminho a partir da raiz do projeto (onde o Vitest roda).
 */
export function igdbFixture(name: string): unknown {
  return JSON.parse(
    readFileSync(
      join(process.cwd(), 'supabase/functions/tests/fixtures/igdb', `${name}.json`),
      'utf8',
    ),
  ) as unknown;
}
