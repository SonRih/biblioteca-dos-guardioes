import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';

/**
 * Arquivo fictício do Playnite para a Fase 12.1, com nomes e ids únicos por execução: o IGDB
 * simulado reconhece "<nome> <sufixo>" (variantes, supabase/functions/tests/fake-igdb.ts), então o
 * catálogo compartilhado nunca já contém os jogos da vez. 30 jogos: 12 da Steam, 6 do GOG (todos
 * com id de loja), 6 da Epic e 6 sem loja.
 */
export const IGDB_FIXTURE = 'src/features/testing/fixtures/playnite-igdb-ficticio.json';

interface PlayniteGame {
  id: string;
  name: string;
  source: string | null;
  gameId: string | null;
}

export function uniqueIgdbFixture() {
  const suffix = 1 + Math.floor(Math.random() * 998);
  const pad = String(suffix).padStart(3, '0');
  const games = (JSON.parse(readFileSync(IGDB_FIXTURE, 'utf8')) as PlayniteGame[]).map((game) => ({
    ...game,
    id: randomUUID(),
    name: `${game.name} ${String(suffix)}`,
    gameId:
      game.source === 'Steam' || game.source === 'GOG'
        ? `${String(game.gameId)}${pad}`
        : game.gameId && `${game.gameId}-${pad}`,
  }));
  return {
    suffix,
    file: {
      name: 'playnite-igdb.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(games)),
    },
    /** Nome como aparece na tela. */
    name: (base: string) => `${base} ${String(suffix)}`,
  };
}
