import { z } from 'zod';

import type { StagedEntry } from './types';

/** Limites documentados (ADR-062): o arquivo é lido no navegador e descartado. */
export const PLAYNITE_MAX_BYTES = 8 * 1024 * 1024;
export const PLAYNITE_MAX_ROWS = 20000;
export const STAGE_BATCH_SIZE = 200;

/** Ids dos plugins oficiais de biblioteca do Playnite (fixos, documentados no código-fonte do Playnite). */
const PLUGIN_STORES: Record<string, string> = {
  'cb91dfc9-b977-43bf-8e70-55f46e410fab': 'steam',
  '00000002-dbd1-46c6-b5d0-b1ba559d10e4': 'epic',
  '03689811-3f33-4dfb-a121-2ee168fb9a5c': 'gog',
};

const SOURCE_STORES: [RegExp, string][] = [
  [/^steam$/i, 'steam'],
  [/^epic( games)?( store)?$/i, 'epic'],
  [/^gog( galaxy)?$/i, 'gog'],
  [/^(xbox|microsoft store|xbox game pass)/i, 'xbox'],
  [/^(playstation|ps (store|now|plus))/i, 'playstation'],
  [/^nintendo/i, 'nintendo'],
  [/^(ubisoft|uplay)/i, 'ubisoft'],
  [/^(ea( app| play| desktop)?|origin)$/i, 'ea'],
  [/^battle\.?net$/i, 'battlenet'],
  [/^itch(\.io)?$/i, 'itch'],
  [/^(amazon|prime)/i, 'amazon'],
  [/^humble/i, 'humble'],
];

const COMPLETED_STATUS = /^(completed|beaten|conclu[ií]do|zerado|finished)$/i;

const text = (max: number) => z.string().max(max);

/** Uma linha do arquivo. Campos extras são ignorados; nada daqui é HTML (texto puro). */
const rowSchema = z.object({
  id: text(100).min(1),
  name: text(300).min(1),
  source: text(100).nullish(),
  plugin: text(60).nullish(),
  gameId: z.union([text(120), z.number()]).nullish(),
  platforms: z.array(text(100)).max(30).nullish(),
  playtime: z.number().int().min(0).max(360_000_000).nullish(),
  lastActivity: text(40).nullish(),
  completion: text(100).nullish(),
  favorite: z.boolean().nullish(),
  year: z.number().int().min(1950).max(2100).nullish(),
});

const fileSchema = z.array(z.unknown());

export interface PlayniteParseResult {
  entries: StagedEntry[];
  /** Linhas descartadas, com o motivo em português (sem dados do arquivo além do número da linha). */
  skipped: { line: number; reason: string }[];
  /** Erro que impede a leitura do arquivo todo. */
  fatal: string | null;
}

export function storeFromSource(
  plugin: string | null | undefined,
  source: string | null | undefined,
) {
  const byPlugin = plugin ? PLUGIN_STORES[plugin.toLowerCase()] : undefined;
  if (byPlugin) return byPlugin;
  const name = (source ?? '').trim();
  for (const [pattern, store] of SOURCE_STORES) {
    if (pattern.test(name)) return store;
  }
  return 'other';
}

function parseInstant(value: string | null | undefined): string | null {
  if (!value) return null;
  const time = Date.parse(value);
  if (Number.isNaN(time)) return null;
  const year = new Date(time).getUTCFullYear();
  return year >= 1990 && time <= Date.now() + 86_400_000 ? new Date(time).toISOString() : null;
}

/**
 * Lê o JSON gerado pelo script oficial do Playnite (doc 08): valida cada linha com Zod,
 * descarta as malformadas sem derrubar o resto e devolve entradas para o servidor.
 * "Concluído" e favorito viram dicas (sugestões), nunca estado.
 */
export function parsePlaynite(raw: string, bytes = raw.length): PlayniteParseResult {
  const empty = (fatal: string): PlayniteParseResult => ({ entries: [], skipped: [], fatal });
  if (bytes > PLAYNITE_MAX_BYTES) {
    return empty('O arquivo é grande demais (limite de 8 MB). Gere de novo só com os jogos.');
  }
  let json: unknown;
  try {
    json = JSON.parse(raw.replace(/^\uFEFF/, ''));
  } catch {
    return empty(
      'Não consegui ler o arquivo. Ele precisa ser o JSON gerado pelo script do Playnite.',
    );
  }
  // PowerShell devolve um objeto (não lista) quando há um jogo só.
  const list = fileSchema.safeParse(Array.isArray(json) ? json : [json]);
  if (!list.success) return empty('O arquivo não parece ser uma lista de jogos do Playnite.');
  if (list.data.length === 0) return empty('O arquivo não tem jogos.');
  if (list.data.length > PLAYNITE_MAX_ROWS) {
    return empty(`O arquivo tem jogos demais (limite de ${String(PLAYNITE_MAX_ROWS)}).`);
  }

  const entries: StagedEntry[] = [];
  const skipped: PlayniteParseResult['skipped'] = [];
  const seen = new Set<string>();
  list.data.forEach((item, index) => {
    const line = index + 1;
    const parsed = rowSchema.safeParse(item);
    if (!parsed.success) {
      skipped.push({
        line,
        reason: 'linha inválida (faltam campos ou há valores fora do esperado)',
      });
      return;
    }
    const row = parsed.data;
    if (seen.has(row.id)) {
      skipped.push({ line, reason: 'jogo repetido no arquivo' });
      return;
    }
    seen.add(row.id);
    const store = storeFromSource(row.plugin, row.source);
    const gameId = row.gameId === null || row.gameId === undefined ? '' : String(row.gameId);
    const hasRef = /^[0-9]{1,15}$/.test(gameId);
    entries.push({
      id: row.id,
      title: row.name.trim(),
      store,
      platformHint: row.platforms?.[0] ?? null,
      refSource: hasRef && store === 'steam' ? 'STEAM' : hasRef && store === 'gog' ? 'GOG' : null,
      refId: hasRef && (store === 'steam' || store === 'gog') ? gameId : null,
      releaseYear: row.year ?? null,
      playtimeSeconds: row.playtime ?? 0,
      lastPlayedAt: parseInstant(row.lastActivity),
      completedHint: row.completion ? COMPLETED_STATUS.test(row.completion.trim()) : false,
      favoriteHint: row.favorite ?? false,
    });
  });
  if (entries.length === 0)
    return { entries, skipped, fatal: 'Nenhuma linha do arquivo era válida.' };
  return { entries, skipped, fatal: null };
}
