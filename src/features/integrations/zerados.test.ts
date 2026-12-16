import { describe, expect, it } from 'vitest';

import {
  guessMapping,
  mapRows,
  parseCsv,
  parseMode,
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
      rating: 9,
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
