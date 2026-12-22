import { describe, expect, it } from 'vitest';

import { igdbFixture } from '../../tests/fixtures/igdb.ts';
import { toCandidate } from '../igdb/mapper.ts';
import { igdbGamesSchema } from '../igdb/schemas.ts';
import { pickSuggestion } from '../import-link/pick.ts';
import {
  groupUnderParents,
  isBareCandidate,
  linkSuggestions,
  sameGameTitle,
  stripEdition,
  titleVariants,
  mergeHomonyms,
  normalizeTitle,
  preferRecognizable,
  rankCandidates,
  titleSimilarity,
  TYPO_MIN_SIMILARITY,
  typoSearchTerms,
  typoSimilarity,
} from './matching.ts';
import type { MetadataCandidate } from './types.ts';

function search(name: string): MetadataCandidate[] {
  return igdbGamesSchema.parse(igdbFixture(`search-${name}`)).map(toCandidate);
}

const ids = (candidates: Pick<MetadataCandidate, 'externalId'>[]) =>
  candidates.map((candidate) => candidate.externalId);

describe('normalizeTitle (igual a private.normalize_title)', () => {
  it.each([
    ['Pokémon Stadium 2', 'pokemon stadium 2'],
    ['Batman: Arkham Origins', 'batman arkham origins'],
    ['Marvel’s Spider-Man', 'marvels spider man'],
    ["Assassin's Creed® II", 'assassins creed ii'],
    ['skate.', 'skate'],
    ['SOS OPS!', 'sos ops'],
    ['  The   Crew:  Motorfest ', 'the crew motorfest'],
    ['Ōkami HD', 'okami hd'],
    ['Warhammer: Vermintide 2', 'warhammer vermintide 2'],
  ])('%s → %s', (title, expected) => {
    expect(normalizeTitle(title)).toBe(expected);
  });
});

describe('titleSimilarity', () => {
  it('é 1 só com o título normalizado idêntico (acento e pontuação não contam)', () => {
    expect(titleSimilarity('pokemon stadium 2', 'Pokémon Stadium 2')).toBe(1);
    expect(titleSimilarity('Batman Arkham Origins', 'Batman: Arkham Origins')).toBe(1);
    expect(titleSimilarity('The Crew', 'The Crew 2')).toBeLessThan(1);
  });

  it('palavras a mais afastam: "The Crew" × "The Crew Motorfest"', () => {
    expect(titleSimilarity('The Crew', 'The Crew: Motorfest')).toBeLessThan(0.9);
    expect(titleSimilarity('The Crew Motorfest', 'The Crew')).toBeLessThan(0.9);
    expect(titleSimilarity('The Crew', 'The Crew')).toBeGreaterThan(
      titleSimilarity('The Crew', 'The Crew: Motorfest'),
    );
  });

  it('a última palavra vale como prefixo (o usuário ainda digita)', () => {
    expect(titleSimilarity('just cause 3', 'Just Cause 3')).toBe(1);
    expect(titleSimilarity('hollow kni', 'Hollow Knight')).toBeGreaterThan(0.8);
    expect(titleSimilarity('kni hollow', 'Hollow Knight')).toBeLessThan(0.8);
  });

  it('termo ou título vazio não casa', () => {
    expect(titleSimilarity('', 'Hades')).toBe(0);
    expect(titleSimilarity('!!!', 'Hades')).toBe(0);
  });
});

describe('Resident Evil 4 (2005) × Resident Evil 4 (2023, remake)', () => {
  const candidates = search('resident-evil-4');

  it('na busca, original, remake e remaster ficam no topo, cada um como jogo próprio', () => {
    const top = rankCandidates('Resident Evil 4', candidates).slice(0, 3);
    expect(top.map(({ item }) => [item.externalId, item.kind, item.firstRelease.date])).toEqual([
      ['974', 'MAIN', '2005-01-11'],
      ['132181', 'REMAKE', '2023-03-24'],
      ['20065', 'REMASTER', '2011-09-08'],
    ]);
  });

  it('o ano informado desempata o vínculo', () => {
    expect(ids(linkSuggestions('Resident Evil 4', candidates, 2005))).toEqual(['974']);
    expect(ids(linkSuggestions('Resident Evil 4', candidates, 2023))).toEqual(['132181']);
  });

  it('sem ano, oferece as opções (original primeiro) e o usuário escolhe', () => {
    expect(ids(linkSuggestions('Resident Evil 4', candidates))).toEqual(['974', '132181', '20065']);
  });

  it('ano que não bate com nenhum: sugere mesmo assim, o mais próximo primeiro (o dono confere)', () => {
    expect(ids(linkSuggestions('Resident Evil 4', candidates, 1999))).toEqual([
      '974',
      '20065',
      '132181',
    ]);
  });

  it('edições ficam sob o jogo certo: Gold/Deluxe sob o remake; edição HD sob o original', () => {
    const groups = groupUnderParents(candidates);
    const remake = groups.find((group) => group.externalId === '132181');
    const original = groups.find((group) => group.externalId === '974');
    expect(ids(remake?.children ?? [])).toEqual(
      expect.arrayContaining(['284920', '222557', '266717', '242726']),
    );
    expect(ids(original?.children ?? [])).toEqual(
      expect.arrayContaining(['145191', '24211', '21533', '41861']),
    );
    expect(groups.some((group) => group.externalId === '284920')).toBe(false);
  });
});

describe('The Crew Motorfest × The Crew', () => {
  const crew = search('the-crew');
  const motorfest = search('the-crew-motorfest');

  it('"The Crew" vem antes de jogos que só contêm "crew"', () => {
    const top = rankCandidates('The Crew', crew)[0];
    expect(top?.item.title).toBe('The Crew');
  });

  it('o vínculo de "The Crew Motorfest" é o Motorfest, nunca The Crew', () => {
    expect(ids(linkSuggestions('The Crew Motorfest', motorfest))).toEqual(['234256']);
    expect(linkSuggestions('The Crew Motorfest', crew)).toEqual([]);
    expect(linkSuggestions('The Crew', motorfest)).toEqual([]);
  });

  it('temporadas, passes e edições do Motorfest ficam agrupados sob o jogo', () => {
    const groups = groupUnderParents(
      rankCandidates('The Crew Motorfest', motorfest).map((r) => r.item),
    );
    expect(groups[0]?.externalId).toBe('234256');
    expect(groups).toHaveLength(1);
    expect(groups[0]?.children.length).toBe(motorfest.length - 1);
  });
});

describe('Batman: Arkham Origins × Batman: Arkham Origins Blackgate', () => {
  const candidates = search('batman-arkham-origins');

  it('cada um sugere só a si mesmo (o port mobile homônimo não conta)', () => {
    expect(ids(linkSuggestions('Batman: Arkham Origins', candidates))).toEqual(['2003']);
    expect(ids(linkSuggestions('Batman Arkham Origins', candidates, 2013))).toEqual(['2003']);
    expect(ids(linkSuggestions('Batman: Arkham Origins Blackgate', candidates))).toEqual(['7689']);
  });

  it('Blackgate é jogo próprio na busca, com a Deluxe sob ele; DLCs e o port sob Origins', () => {
    const groups = groupUnderParents(
      rankCandidates('Batman: Arkham Origins', candidates).map((r) => r.item),
    );
    expect(ids(groups)).toEqual(['2003', '7689']);
    expect(ids(groups[0]?.children ?? []).sort()).toEqual(
      ['10028', '43020', '75529', '75531', '83899'].sort(),
    );
    expect(ids(groups[1]?.children ?? [])).toEqual(['21066']);
  });
});

describe('DLCs e edições (GOTY, Deluxe) agrupadas sob o jogo principal', () => {
  it('Just Cause 3: edições e DLCs sob o jogo', () => {
    const candidates = search('just-cause-3');
    const groups = groupUnderParents(rankCandidates('Just Cause 3', candidates).map((r) => r.item));
    expect(ids(groups)).toEqual(['8187']);
    const kinds = new Set(groups[0]?.children.map((child) => child.kind));
    expect(kinds).toEqual(new Set(['EDITION', 'DLC']));
    // Coletânea com version_parent (XXL Edition) é edição do jogo.
    expect(groups[0]?.children.find((child) => child.externalId === '118703')?.kind).toBe(
      'EDITION',
    );
  });

  it('edição nunca é o vínculo: "Gold Edition" manual aponta para o jogo principal (14.5)', () => {
    const candidates = search('just-cause-3');
    expect(ids(linkSuggestions('Just Cause 3: Gold Edition', candidates))).toEqual(['8187']);
    expect(ids(linkSuggestions('Just Cause 3', candidates))).toEqual(['8187']);
  });

  it('pai ausente dos resultados: a edição aparece no primeiro nível', () => {
    const candidates = search('just-cause-3').filter(
      (candidate) => candidate.externalId !== '8187',
    );
    expect(groupUnderParents(candidates)).toHaveLength(candidates.length);
  });

  it('ciclo de pais (dado inconsistente) não some com ninguém', () => {
    const base = search('just-cause-3')[0];
    if (!base) {
      throw new Error('fixture vazia');
    }
    const a = {
      ...base,
      externalId: 'a',
      kind: 'DLC' as const,
      parent: { externalId: 'b', title: 'B' },
    };
    const b = {
      ...base,
      externalId: 'b',
      kind: 'DLC' as const,
      parent: { externalId: 'a', title: 'A' },
    };
    expect(ids(groupUnderParents([a, b])).sort()).toEqual(['a', 'b']);
  });
});

describe('títulos com acento e pontuação', () => {
  it('"pokemon stadium" encontra "Pokémon Stadium 2" no topo', () => {
    const top = rankCandidates('pokemon stadium', search('pokemon'))[0];
    expect(top?.item.title).toBe('Pokémon Stadium 2');
  });
});

describe('homônimos da fonte: os dois "Hollow Knight Silksong" (14.3B)', () => {
  const candidate = (
    externalId: string,
    over: Partial<MetadataCandidate> = {},
  ): MetadataCandidate => ({
    externalId,
    title: 'Hollow Knight Silksong',
    firstRelease: { date: null, precision: 'UNKNOWN' },
    coverUrl: null,
    kind: 'MAIN',
    editionTitle: null,
    parent: null,
    platformExternalIds: [],
    genreExternalIds: [],
    trackingHint: null,
    ...over,
  });
  const empty = candidate('2021');
  const real = candidate('2025', {
    title: 'Hollow Knight: Silksong',
    firstRelease: { date: '2025-09-04', precision: 'DAY' },
    coverUrl: 'https://images.igdb.com/silksong.jpg',
    platformExternalIds: [6, 130],
  });
  const other = candidate('14593', {
    title: 'Hollow Knight',
    firstRelease: { date: '2017-02-24', precision: 'DAY' },
    platformExternalIds: [6],
  });

  it('viram um resultado só: fica o completo e o vazio vai para "Edições e extras"', () => {
    const groups = mergeHomonyms(groupUnderParents([empty, real, other]));
    expect(ids(groups)).toEqual(['2025', '14593']);
    expect(ids(groups[0]?.children ?? [])).toEqual(['2021']);
  });

  it('entrada sem plataforma e sem data cai para o fim da lista', () => {
    const lonely = candidate('999', { title: 'Jogo Cancelado' });
    expect(ids(mergeHomonyms(groupUnderParents([lonely, other])))).toEqual(['14593', '999']);
  });

  it('dois jogos completos com o mesmo título continuam separados (original e remake)', () => {
    const remake = candidate('2023', {
      title: 'Hollow Knight: Silksong',
      firstRelease: { date: '2030-01-01', precision: 'YEAR' },
      platformExternalIds: [167],
      kind: 'REMAKE',
    });
    expect(ids(mergeHomonyms(groupUnderParents([real, remake])))).toEqual(['2025', '2023']);
  });

  it('no vínculo, havendo a opção reconhecível, a vazia sai', () => {
    expect(ids(preferRecognizable([empty, real]))).toEqual(['2025']);
    expect(ids(preferRecognizable([empty]))).toEqual(['2021']);
  });

  it('"Procurar no IGDB" das importações prefere o completo', () => {
    expect(pickSuggestion('Hollow Knight Silksong', null, [empty, real])?.id).toBe('2025');
    expect(isBareCandidate(empty)).toBe(true);
  });
});

describe('Fase 14.5: títulos que não casavam', () => {
  const make = (
    externalId: string,
    title: string,
    kind: MetadataCandidate['kind'],
    date: string | null,
  ): MetadataCandidate => {
    const [base] = search('just-cause-3');
    if (!base) throw new Error('fixture sem candidatos');
    return {
      ...base,
      externalId,
      title,
      kind,
      firstRelease: { date, precision: date ? 'DAY' : 'UNKNOWN' },
      platformExternalIds: [6],
    };
  };

  it('expansão independente com o mesmo título é o jogo (Miles Morales)', () => {
    const candidates = [
      make('1', "Marvel's Spider-Man: Miles Morales", 'EXPANSION', '2020-11-12'),
      make('2', "Marvel's Spider-Man", 'MAIN', '2018-09-07'),
    ];
    expect(ids(linkSuggestions("Marvel's Spider-Man Miles Morales", candidates, 2022))).toEqual([
      '1',
    ]);
    // Expansão comum (outro título) continua fora.
    expect(
      linkSuggestions('Blood and Wine', [
        make('3', 'The Witcher 3: Blood and Wine', 'EXPANSION', null),
      ]),
    ).toEqual([]);
  });

  it('a edição no fim do título não muda o jogo (Minecraft: Java Edition)', () => {
    expect(sameGameTitle('Minecraft', 'Minecraft: Java Edition')).toBe(true);
    expect(sameGameTitle('Minecraft', 'Minecraft Dungeons')).toBe(false);
    expect(sameGameTitle('Tomb Raider (2013)', 'Tomb Raider')).toBe(true);
    expect(
      sameGameTitle(
        'The Witcher 3: Wild Hunt - Game of the Year Edition',
        'The Witcher 3: Wild Hunt',
      ),
    ).toBe(true);
    expect(stripEdition('Rise of the Tomb Raider: 20 Year Celebration')).toBe(
      'Rise of the Tomb Raider: 20 Year Celebration',
    );
  });

  it('variações para buscar de novo: sem edição, sem selo da editora, número trocado', () => {
    expect(titleVariants("Marvel's Spider-Man Remastered")).toEqual(['Spider-Man Remastered']);
    expect(titleVariants("Tom Clancy's The Division 2 - Deluxe Edition")).toEqual([
      "Tom Clancy's The Division 2",
      'The Division 2',
      'tom clancys the division ii',
    ]);
    expect(titleVariants('Minecraft: Java Edition')).toEqual(['Minecraft']);
    // Nunca corta o subtítulo (seria outro jogo).
    expect(titleVariants("Marvel's Spider-Man: Miles Morales")).toEqual([
      'Spider-Man: Miles Morales',
    ]);
  });
});

describe('busca tolerante a erro de digitação (14.6E)', () => {
  it('troca de letras vizinhas quase não pesa', () => {
    expect(typoSimilarity('Hollow knigth', 'Hollow Knight')).toBeGreaterThan(0.9);
    expect(typoSimilarity('Hollow knigth', 'Hollow Knight: Silksong')).toBeGreaterThan(0.9);
  });

  it('título diferente não passa', () => {
    expect(typoSimilarity('Hollow knigth', 'Hollow Point')).toBeLessThan(TYPO_MIN_SIMILARITY);
    expect(typoSimilarity('Hollow knigth', 'Knights of Honor')).toBeLessThan(TYPO_MIN_SIMILARITY);
  });

  it('busca de socorro pelas palavras mais longas (4+ letras), no máximo 2', () => {
    expect(typoSearchTerms('Hollow knigth')).toEqual(['hollow', 'knigth']);
    expect(typoSearchTerms('The Legend of Zelda')).toEqual(['legend', 'zelda']);
    expect(typoSearchTerms('Silksnog')).toEqual([]);
  });
});
