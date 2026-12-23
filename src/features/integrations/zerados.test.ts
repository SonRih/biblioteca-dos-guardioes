import { describe, expect, it } from 'vitest';

import type { CompletionRowResult } from '../../domain/integrations/types';

import {
  booleanColumns,
  boxValue,
  cleanTitle,
  extractFeat,
  knownPlatformSlug,
  previewSummary,
  titleKey,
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
import realCsv from '../testing/fixtures/zerados-planilha-real-ficticia.csv?raw';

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
      platform: 'ps5',
      mode: 'COOP_LOCAL',
      rating: 8.5,
    });
    expect(rows[2]).toMatchObject({ precision: 'YEAR', platform: 'pc' });
    expect(rows[3]).toMatchObject({ precision: 'UNKNOWN', date: null, platform: 'switch' });
    expect(rows[4]).toMatchObject({ mode: 'COOP_ONLINE', rating: 10, platform: 'xbox-series' });
  });

  it('funciona só com a coluna do jogo', () => {
    const { rows } = mapRows([['Hades'], ['Celeste']], { title: 0 }, TODAY);
    expect(rows.map((row) => row.precision)).toEqual(['UNKNOWN', 'UNKNOWN']);
  });
});

describe('platformSlug e parseMode', () => {
  it('normaliza plataformas e modos', () => {
    expect(platformSlug('PS4')).toBe('ps4');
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

  it('11 ou "10+" é o jogo especial (ADR-085); acima disso continua problema', () => {
    const special = mapRows(
      [
        ['Mafia', '11'],
        ['Cyberpunk', '10 +'],
        ['Demais', '12'],
      ],
      { title: 0, rating: 1 },
      TODAY,
    );
    expect(special.rows.map((row) => row.rating)).toEqual([11, 11]);
    expect(special.problems).toHaveLength(1);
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

describe('planilha real (14.3A): fixture fictícia no formato do Google Planilhas', () => {
  const table = parseCsv(realCsv);
  const mapping = guessMapping(table.headers, table.rows);
  const mapped = mapRows(table.rows, mapping, TODAY, { headers: table.headers });
  const byLine = new Map(mapped.rows.map((row) => [row.line, row]));
  const row = (line: number) => {
    const found = byLine.get(line);
    if (!found) throw new Error(`linha ${String(line)} não mapeada`);
    return found;
  };

  it('detecta as colunas, inclusive as caixas de seleção, sem mapear caixa como companheiro', () => {
    expect(table.headers).toHaveLength(15);
    expect([...booleanColumns(table.rows)].sort((a, b) => a - b)).toEqual([10, 11, 12, 13, 14]);
    expect(mapping).toEqual({
      title: 1,
      releaseYear: 2,
      difficulty: 4,
      platform: 5,
      date: 6,
      duration: 7,
      rating: 8,
      kind: 9,
      fullBox: 13,
      coopBox: 14,
    });
    expect(mapping.partners).toBeUndefined();
    expect(mapping.note).toBeUndefined();
  });

  it('nenhuma linha recusada por data e nenhum companheiro "TRUE"', () => {
    expect(mapped.problems).toEqual([]);
    expect(mapped.rows).toHaveLength(41);
    const names = mapped.rows.flatMap((item) => item.partners);
    expect(names.some((name) => /^(true|false)$/i.test(name))).toBe(false);
  });

  it('datas dd/mm/aa viram 20aa', () => {
    expect(row(2)).toMatchObject({ date: '2020-03-14', precision: 'DAY' });
    expect(row(42)).toMatchObject({ date: '2026-12-16', precision: 'DAY' });
  });

  it('título sem 🔁 ou ✓ no fim; o original fica na linha', () => {
    expect(row(9)).toMatchObject({ title: 'Resident Evil 5', originalTitle: 'Resident Evil 5 🔁' });
    expect(row(21)).toMatchObject({ title: 'Cuphead', originalTitle: 'Cuphead ✓' });
    expect(row(2).originalTitle).toBeUndefined();
  });

  it('ano de lançamento, dificuldade e tempo para zerar', () => {
    expect(row(3)).toMatchObject({
      releaseYear: 2009,
      difficulty: 'Normal',
      durationSeconds: 14 * 3600 + 600,
    });
    expect(row(6)).toMatchObject({ durationSeconds: 2400 });
    expect(row(14)).toMatchObject({ durationSeconds: 63 * 3600 + 1800, rating: 8 });
  });

  it('console específico; sem par vira "Outra" com o nome para criar a personalizada', () => {
    expect(row(2).platform).toBe('snes');
    expect(row(3).platform).toBe('xbox-360');
    expect(row(4).platform).toBe('ps2');
    expect(row(7).platform).toBe('ds');
    expect(row(8).platform).toBe('pc');
    expect(row(12).platform).toBe('xbox-one');
    expect(row(13).platform).toBe('xbox-series');
    expect(row(18).platform).toBe('ps4');
    expect(row(32).platform).toBe('wii-u');
    expect(row(42).platform).toBe('switch-2');
    expect(row(5)).toMatchObject({ platform: 'other', platformName: 'GBA' });
    expect(row(6)).toMatchObject({ platform: 'other', platformName: 'Arcade' });
  });

  it('tipo sem falsos 100%: verbos são História; platina, 🏆 e a caixa de 100% são 100%', () => {
    expect(row(2).kind).toBe('MAIN'); // Termine o modo história
    expect(row(7).kind).toBe('MAIN'); // Complete o Modo Carreira
    expect(row(5).kind).toBe('MAIN'); // Derrote a Elite Four
    expect(row(8).kind).toBe('FULL'); // [Platina 🏆]
    expect(row(10).kind).toBe('MAIN_PLUS_EXTRAS'); // [+ Lado B]
    expect(row(15).kind).toBe('FULL'); // caixa 100% marcada
    expect(row(34).kind).toBe('FULL'); // "Completo"
  });

  it('[feat. …] e ft. viram companheiros; a caixa co-op vira co-op online sugerido', () => {
    expect(row(3)).toMatchObject({
      partners: ['Caio Fictício'],
      mode: 'COOP_ONLINE',
      modeSuggested: true,
    });
    expect(row(9).partners).toEqual(['Caio Fictício', 'Bia Imaginária']);
    expect(row(11).partners).toEqual(['Caio Fictício', 'Dani Inventada']);
    expect(row(17).partners).toEqual(['Edu Fictício']);
    // Co-op marcado sem nomes: modo sugerido, sem companheiro inventado.
    expect(row(36)).toMatchObject({ partners: [], mode: 'COOP_ONLINE', modeSuggested: true });
    expect(row(2)).toMatchObject({ partners: [], mode: 'SOLO' });
  });

  it('replays: o mesmo jogo em 3 linhas vira um grupo com 3 conclusões; a linha repetida é marcada', () => {
    const re5 = [row(3), row(9), row(18)];
    expect(new Set(re5.map((item) => item.groupKey)).size).toBe(1);
    expect(re5.map((item) => [item.replayIndex, item.replayCount])).toEqual([
      [1, 3],
      [2, 3],
      [3, 3],
    ]);
    expect(row(41)).toMatchObject({ repeatOf: 7, replayIndex: 0 });
    expect(row(7).repeatOf).toBeUndefined();
  });

  it('colunas extras vão para a observação só quando o dono pede', () => {
    expect(row(14).note).toBeNull();
    const withExtras = mapRows(table.rows, mapping, TODAY, {
      headers: table.headers,
      extras: [3, 10],
    });
    const green = withExtras.rows.find((item) => item.line === 14);
    expect(green?.note).toBe('Publisher: Creepy Jar');
    const re5 = withExtras.rows.find((item) => item.line === 3);
    expect(re5?.note).toBe('Publisher: Capcom\nReview: sim');
  });
});

describe('regras da 14.3A, uma a uma', () => {
  it('ano com 2 dígitos: dd/mm/aa e mm/aa; futuro continua recusado', () => {
    expect(parsePartialDate('16/12/26', TODAY)).toEqual({ date: '2026-12-16', precision: 'DAY' });
    expect(parsePartialDate('01/02/99', TODAY)).toEqual({ date: '1999-02-01', precision: 'DAY' });
    expect(parsePartialDate('05/24', TODAY)).toEqual({ date: '2024-05-01', precision: 'MONTH' });
    expect(parsePartialDate('mai/21', TODAY)).toEqual({ date: '2021-05-01', precision: 'MONTH' });
    expect(parsePartialDate('17/12/26', TODAY)).toBeNull();
    expect(parsePartialDate('01/01/27', TODAY)).toEqual(null);
  });

  it('caixas: TRUE/FALSE, VERDADEIRO/FALSO, sim/não, x e ✓', () => {
    expect(boxValue('TRUE')).toBe(true);
    expect(boxValue('verdadeiro')).toBe(true);
    expect(boxValue('Sim')).toBe(true);
    expect(boxValue('x')).toBe(true);
    expect(boxValue('✓')).toBe(true);
    expect(boxValue('FALSO')).toBe(false);
    expect(boxValue('não')).toBe(false);
    expect(boxValue('Ana')).toBeNull();
    expect(
      booleanColumns([
        ['Ana', 'TRUE'],
        ['Beto', 'FALSE'],
        ['', 'x'],
      ]),
    ).toEqual(new Set([1]));
  });

  it('coluna co-op de caixas nunca vira "Com quem", mesmo mapeada à mão', () => {
    const { rows } = mapRows(
      [
        ['Hades', 'TRUE'],
        ['Celeste', 'FALSE'],
      ],
      { title: 0, partners: 1 },
      TODAY,
    );
    expect(rows.map((item) => item.partners)).toEqual([[], []]);
    expect(parsePartners('TRUE')).toEqual([]);
  });

  it('"Ano de lançamento" não vira data; "Ano" sozinho continua sendo a data', () => {
    expect(guessMapping(['Jogo', 'Ano de lançamento', 'Data'])).toMatchObject({
      title: 0,
      releaseYear: 1,
      date: 2,
    });
    expect(guessMapping(['Jogo', 'Ano'])).toEqual({ title: 0, date: 1 });
    expect(guessMapping(['Game', 'Release', 'Difficulty'])).toEqual({
      title: 0,
      releaseYear: 1,
      difficulty: 2,
    });
  });

  it('tipo pelas frases reais', () => {
    expect(parseKind('Termine o modo história [feat. Ana, Beto]')).toBe('MAIN');
    expect(parseKind('Complete o Modo Carreira')).toBe('MAIN');
    expect(parseKind('Completar o jogo')).toBe('MAIN');
    expect(parseKind('Conclua a campanha')).toBe('MAIN');
    expect(parseKind('[Platina 🏆]')).toBe('FULL');
    expect(parseKind('Platinado')).toBe('FULL');
    expect(parseKind('Completa')).toBe('FULL');
    expect(parseKind('100%')).toBe('FULL');
    expect(parseKind('Termine [+ DLC]')).toBe('MAIN_PLUS_EXTRAS');
    expect(parseKind('História + extras')).toBe('MAIN_PLUS_EXTRAS');
  });

  it('feat. em colchetes, parênteses ou no fim; o trecho sai do texto', () => {
    expect(extractFeat('Termine o modo história [feat. Ana, Beto]')).toEqual({
      text: 'Termine o modo história',
      names: ['Ana', 'Beto'],
      coop: false,
    });
    expect(extractFeat('Termine (feat. Ana e Beto)').names).toEqual(['Ana', 'Beto']);
    expect(extractFeat('Termine ft. Leo').names).toEqual(['Leo']);
    expect(extractFeat('Termine [co-op]')).toEqual({ text: 'Termine', names: [], coop: true });
  });

  it('feat. soma com a coluna "Com quem", sem repetir', () => {
    const { rows } = mapRows(
      [['Hades', 'Ana', 'Termine [feat. ana, Beto]']],
      { title: 0, partners: 1, kind: 2 },
      TODAY,
    );
    expect(rows[0]?.partners).toEqual(['Ana', 'Beto']);
  });

  it('apelidos de console', () => {
    expect(knownPlatformSlug('X360')).toBe('xbox-360');
    expect(knownPlatformSlug('PS2')).toBe('ps2');
    expect(knownPlatformSlug('DSi')).toBe('ds');
    expect(knownPlatformSlug('Xbox One')).toBe('xbox-one');
    expect(knownPlatformSlug('Series X')).toBe('xbox-series');
    expect(knownPlatformSlug('Xbox Series X|S')).toBe('xbox-series');
    expect(knownPlatformSlug('Super Nintendo')).toBe('snes');
    expect(knownPlatformSlug('PlayStation')).toBe('playstation');
    expect(knownPlatformSlug('GBA')).toBeNull();
    expect(platformSlug('GBA')).toBe('other');
  });

  it('título: emoji e símbolos soltos nas pontas saem; os de dentro ficam', () => {
    expect(cleanTitle('Green Hell 🔁')).toBe('Green Hell');
    expect(cleanTitle('★ Celeste ✓')).toBe('Celeste');
    expect(cleanTitle('Overcooked! 2')).toBe('Overcooked! 2');
    expect(cleanTitle('Q*bert')).toBe('Q*bert');
    expect(titleKey('Halo 5: Guardians')).toBe('halo 5 guardians');
    expect(titleKey('Pokémon Emerald')).toBe('pokemon emerald');
  });

  it('dificuldade acima de 40 caracteres vira problema da linha', () => {
    const { problems } = mapRows([['Hades', 'x'.repeat(41)]], { title: 0, difficulty: 1 }, TODAY);
    expect(problems[0]?.reason).toMatch(/dificuldade/);
  });

  it('resumo da prévia por situação', () => {
    expect(previewSummary({ ready: 280, suggestion: 12, problem: 8 })).toBe(
      '280 prontas · 12 sugestões para conferir · 8 com problema',
    );
    expect(previewSummary({ ready: 1 })).toBe('1 pronta');
  });
});
