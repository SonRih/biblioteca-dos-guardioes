import { describe, expect, it } from 'vitest';

import type { CompletionRowResult } from '../../domain/integrations/types';

import {
  guessMapping,
  mapRows,
  parseCsv,
  parseDuration,
  parseKind,
  parseMode,
  parsePartners,
  summarizeCompletions,
  ZERADOS_TEMPLATE_CSV,
  parsePartialDate,
  platformSlug,
  ZERADOS_MAX_ROWS,
} from '../../domain/integrations/zerados';
import csv from '../testing/fixtures/zerados-ficticio.csv?raw';

const TODAY = new Date('2026-12-16T12:00:00Z');

describe('parseCsv', () => {
  it('lê o arquivo fictício com ponto e vírgula, aspas e aspas escapadas', () => {
    const table = parseCsv(csv);
    expect(table.fatal).toBeNull();
    expect(table.headers).toEqual([
      'Jogo',
      'Zerado em',
      'Plataforma',
      'Modo',
      'Nota',
      'Observação',
    ]);
    expect(table.rows).toHaveLength(10);
    expect(table.rows[0]?.[5]).toBe('Final bom; chorei no fim');
    expect(table.rows[4]?.[5]).toBe('Com os amigos "de sempre"');
  });

  it('detecta vírgula e tab, e aceita BOM e CRLF', () => {
    expect(parseCsv('\uFEFFjogo,data\r\nHades,2024\r\n').rows).toEqual([['Hades', '2024']]);
    expect(parseCsv('jogo\tdata\nHades\t2024').rows).toEqual([['Hades', '2024']]);
  });

  it('rejeita arquivo vazio, aspas abertas e excesso de linhas ou bytes', () => {
    expect(parseCsv('jogo;data').fatal).toMatch(/Não encontrei/);
    expect(parseCsv('jogo;data\n"Hades;2024').fatal).toMatch(/aspas/);
    expect(parseCsv('jogo\n' + 'x\n'.repeat(ZERADOS_MAX_ROWS + 1)).fatal).toMatch(/linhas demais/);
    expect(parseCsv('jogo\nx', 3 * 1024 * 1024).fatal).toMatch(/grande demais/);
  });
});

describe('parsePartialDate', () => {
  it.each([
    ['2024-05-01', '2024-05-01', 'DAY'],
    ['15/03/2023', '2023-03-15', 'DAY'],
    ['05/2022', '2022-05-01', 'MONTH'],
    ['2022-05', '2022-05-01', 'MONTH'],
    ['mai/2021', '2021-05-01', 'MONTH'],
    ['maio de 2021', '2021-05-01', 'MONTH'],
    ['2019', '2019-01-01', 'YEAR'],
    ['', null, 'UNKNOWN'],
  ])('%s', (input, date, precision) => {
    expect(parsePartialDate(input, TODAY)).toEqual({ date, precision });
  });

  it('rejeita datas impossíveis, futuras ou ilegíveis', () => {
    for (const bad of ['31/02/2020', '2030', '13/2020', 'ontem', '2026-12-20', '1960']) {
      expect(parsePartialDate(bad, TODAY)).toBeNull();
    }
  });
});

describe('mapRows', () => {
  const table = parseCsv(csv);
  const mapping = guessMapping(table.headers);

  it('sugere o mapeamento pelos nomes das colunas', () => {
    expect(mapping).toEqual({ title: 0, date: 1, platform: 2, mode: 3, rating: 4, note: 5 });
  });

  it('separa linhas válidas das com problema, com a precisão de cada data', () => {
    const { rows, problems } = mapRows(table.rows, mapping, TODAY);
    expect(problems.map((item) => item.line)).toEqual([7, 8, 9]);
    expect(rows).toHaveLength(7);
    expect(rows[0]).toMatchObject({
      title: 'Farol de Vidro',
      precision: 'DAY',
      platform: 'steam',
      rating: 9,
    });
    expect(rows[1]).toMatchObject({
      precision: 'MONTH',
      platform: 'playstation',
      mode: 'COOP_LOCAL',
      rating: 8.5,
    });
    expect(rows[2]).toMatchObject({ precision: 'YEAR', platform: 'pc' });
    expect(rows[3]).toMatchObject({ precision: 'UNKNOWN', date: null, platform: 'nintendo' });
    expect(rows[4]).toMatchObject({ mode: 'COOP_ONLINE', rating: 10, platform: 'xbox' });
  });

  it('funciona só com a coluna do jogo', () => {
    const { rows } = mapRows([['Hades'], ['Celeste']], { title: 0 }, TODAY);
    expect(rows.map((row) => row.precision)).toEqual(['UNKNOWN', 'UNKNOWN']);
  });
});

describe('platformSlug e parseMode', () => {
  it('normaliza plataformas e modos', () => {
    expect(platformSlug('PS4')).toBe('playstation');
    expect(platformSlug('Loja Qualquer')).toBe('other');
    expect(platformSlug('')).toBeNull();
    expect(parseMode('Co-op')).toBe('COOP_LOCAL');
    expect(parseMode('online')).toBe('COOP_ONLINE');
    expect(parseMode('')).toBe('SOLO');
  });
});

describe('parseDuration (tempo para zerar)', () => {
  it.each([
    ['6h20', 22800],
    ['6:20', 22800],
    ['10h00m', 36000],
    ['30h', 108000],
    ['1h49', 6540],
    ['0h20', 1200],
    ['45min', 2700],
    ['8,5', 30600],
    ['8.5', 30600],
    ['1:30:15', 5415],
    ['', null],
    ['0', null],
  ])('%s', (input, seconds) => {
    expect(parseDuration(input)).toBe(seconds);
  });

  it('rejeita o ilegível, minutos acima de 59 e mais de 1000 h', () => {
    for (const bad of ['muito', '6h75', '6:99', '1001h', 'h20']) {
      expect(parseDuration(bad)).toBeUndefined();
    }
  });
});

describe('parseKind e parsePartners', () => {
  it('reconhece o tipo da conclusão', () => {
    expect(parseKind('100%')).toBe('FULL');
    expect(parseKind('Completo')).toBe('FULL');
    expect(parseKind('História')).toBe('MAIN');
    expect(parseKind('campanha')).toBe('MAIN');
    expect(parseKind('Extras')).toBe('MAIN_PLUS_EXTRAS');
    expect(parseKind('desafio')).toBe('CHALLENGE');
    expect(parseKind('Speedrun')).toBe('OTHER');
    expect(parseKind('')).toBe('MAIN');
  });

  it('separa parceiros por vírgula, "e", + e &, sem repetir', () => {
    expect(parsePartners('Ana, Beto e Carla')).toEqual(['Ana', 'Beto', 'Carla']);
    expect(parsePartners('Leo + Rafa & ana; ANA')).toEqual(['Leo', 'Rafa', 'ana']);
    expect(parsePartners('')).toEqual([]);
  });
});

describe('planilha completa (tempo, tipo, parceiros, meio ponto)', () => {
  const table = parseCsv(ZERADOS_TEMPLATE_CSV);
  const mapping = guessMapping(table.headers);

  it('reconhece as colunas novas pelo cabeçalho', () => {
    expect(mapping).toMatchObject({
      title: 0,
      date: 1,
      platform: 2,
      mode: 3,
      rating: 4,
      duration: 5,
      kind: 6,
      partners: 7,
      note: 8,
    });
  });

  it('mapeia nota com vírgula ou ponto em passos de 0,5', () => {
    const { rows } = mapRows(table.rows, mapping, TODAY);
    expect(rows.map((row) => row.rating)).toEqual([9, 8.5, 7.5]);
    const dot = mapRows(
      [
        ['X', '7.3'],
        ['Y', '10'],
        ['Z', '1,5'],
      ],
      { title: 0, rating: 1 },
      TODAY,
    );
    expect(dot.rows.map((row) => row.rating)).toEqual([7.5, 10, 1.5]);
    expect(mapRows([['X', '0,5']], { title: 0, rating: 1 }, TODAY).problems).toHaveLength(1);
  });

  it('traz tempo, tipo e parceiros na linha', () => {
    const { rows } = mapRows(table.rows, mapping, TODAY);
    expect(rows[1]).toMatchObject({
      durationSeconds: 22800,
      kind: 'FULL',
      partners: ['Ana', 'Beto'],
    });
    expect(rows[2]).toMatchObject({
      durationSeconds: 108000,
      kind: 'MAIN_PLUS_EXTRAS',
      partners: [],
    });
  });

  it('tempo ilegível vira problema da linha', () => {
    const { rows, problems } = mapRows([['X', 'quase tudo']], { title: 0, duration: 1 }, TODAY);
    expect(rows).toHaveLength(0);
    expect(problems[0]?.reason).toMatch(/tempo/);
  });
});

describe('resumo da importação', () => {
  it('conta jogos novos, os que viraram Concluído, nota, tempo e parceiros', () => {
    const base: Pick<
      CompletionRowResult,
      | 'gameId'
      | 'gameTitle'
      | 'gameStatus'
      | 'gameRatingWillSet'
      | 'statusPending'
      | 'fills'
      | 'newPartners'
    > = {
      gameId: null,
      gameTitle: null,
      gameStatus: null,
      gameRatingWillSet: false,
      statusPending: false,
      fills: [],
      newPartners: [],
    };
    const results: CompletionRowResult[] = [
      {
        ...base,
        line: 2,
        title: 'A',
        status: 'IMPORTED',
        inLibrary: false,
        newGame: true,
        markedCompleted: false,
      },
      {
        ...base,
        line: 3,
        title: 'B',
        status: 'UPDATED',
        inLibrary: true,
        newGame: false,
        markedCompleted: true,
      },
    ];
    const rows = new Map(
      mapRows(
        [
          ['A', '9', '6h', 'Ana'],
          ['B', '', '', ''],
        ],
        { title: 0, rating: 1, duration: 2, partners: 3 },
        TODAY,
      ).rows.map((row, index) => [index + 2, row]),
    );
    expect(summarizeCompletions(results, rows)).toBe(
      '2 conclusões: 1 jogo novo, 1 que já estava na biblioteca agora está Concluído, 1 com nota, 1 com tempo, 1 com parceiros.',
    );
  });
});

describe('modo sugerido pelos companheiros (14.2A)', () => {
  const map = (rows: string[][]) =>
    mapRows(rows, { title: 0, date: 1, mode: 2, partners: 3 }, new Date('2026-12-17T12:00:00Z'));

  it('com companheiros e modo vazio ou solo, sugere co-op online', () => {
    const { rows } = map([
      ['Brick by Brick', '26/01/2026', '', 'Gih; SonecaDC'],
      ['Alan Wake', '31/01/2026', 'solo', 'Leo'],
    ]);
    expect(rows[0]).toMatchObject({ mode: 'COOP_ONLINE', modeSuggested: true });
    expect(rows[1]).toMatchObject({ mode: 'COOP_ONLINE', modeSuggested: true });
  });

  it('modo declarado na planilha não é trocado; sem companheiros continua solo', () => {
    const { rows } = map([
      ['Lego Marvel', '10/02/2026', 'co-op local', 'Gih'],
      ['Hades', '11/02/2026', '', ''],
    ]);
    expect(rows[0]).toMatchObject({ mode: 'COOP_LOCAL' });
    expect(rows[0]?.modeSuggested).toBeUndefined();
    expect(rows[1]).toMatchObject({ mode: 'SOLO' });
  });
});
