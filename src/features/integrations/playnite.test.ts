import { describe, expect, it } from 'vitest';

import ficticio from '../testing/fixtures/playnite-ficticio.json?raw';
import malformado from '../testing/fixtures/playnite-malformado.json?raw';
import {
  PLAYNITE_MAX_ROWS,
  parsePlaynite,
  storeFromSource,
} from '../../domain/integrations/playnite';

const FIXTURES: Record<string, string> = {
  'playnite-ficticio.json': ficticio,
  'playnite-malformado.json': malformado,
};
const fixture = (name: string) => FIXTURES[name] ?? '';

describe('parsePlaynite', () => {
  it('lê o arquivo fictício completo', () => {
    const result = parsePlaynite(fixture('playnite-ficticio.json'));
    expect(result.fatal).toBeNull();
    expect(result.entries).toHaveLength(31);
    expect(result.skipped).toHaveLength(0);
    const stores = new Set(result.entries.map((entry) => entry.store));
    expect(stores).toEqual(new Set(['steam', 'epic', 'gog', 'other']));
  });

  it('liga por referência exata só Steam e GOG com id numérico', () => {
    const { entries } = parsePlaynite(fixture('playnite-ficticio.json'));
    const steam = entries.find((entry) => entry.store === 'steam');
    expect(steam?.refSource).toBe('STEAM');
    expect(steam?.refId).toMatch(/^[0-9]+$/);
    const epic = entries.find((entry) => entry.store === 'epic');
    expect(epic?.refSource).toBeNull();
  });

  it('o mesmo jogo em duas lojas vira duas entradas', () => {
    const { entries } = parsePlaynite(fixture('playnite-ficticio.json'));
    const stores = entries.filter((entry) => entry.title === 'Torre de Cobre').map((e) => e.store);
    expect(stores.sort()).toEqual(['epic', 'steam']);
  });

  it('"Concluído" e favorito são só dicas', () => {
    const { entries } = parsePlaynite(fixture('playnite-ficticio.json'));
    expect(entries.some((entry) => entry.completedHint)).toBe(true);
    expect(entries.some((entry) => entry.favoriteHint)).toBe(true);
  });

  it('descarta linhas malformadas sem derrubar o resto', () => {
    const result = parsePlaynite(fixture('playnite-malformado.json'));
    expect(result.fatal).toBeNull();
    expect(result.entries).toHaveLength(3);
    expect(result.skipped.map((item) => item.line)).toEqual([4, 5, 6, 7, 8, 9]);
    expect(result.skipped.at(-1)?.reason).toContain('repetido');
  });

  it('rejeita arquivo que não é JSON, vazio ou grande demais', () => {
    expect(parsePlaynite('isto não é json').fatal).toMatch(/Não consegui ler/);
    expect(parsePlaynite('[]').fatal).toMatch(/não tem jogos/);
    expect(parsePlaynite('[]', 9 * 1024 * 1024).fatal).toMatch(/grande demais/);
    const many = JSON.stringify(
      Array.from({ length: PLAYNITE_MAX_ROWS + 1 }, (_, i) => ({ id: String(i), name: 'x' })),
    );
    expect(parsePlaynite(many).fatal).toMatch(/jogos demais/);
  });

  it('aceita um objeto só (PowerShell com um jogo) e BOM', () => {
    const one = '\uFEFF' + JSON.stringify({ id: 'a', name: 'Jogo', playtime: 60 });
    expect(parsePlaynite(one).entries).toHaveLength(1);
  });

  it('trata texto de jogo como texto puro (sem interpretar HTML) e ignora data absurda', () => {
    const { entries } = parsePlaynite(
      JSON.stringify([
        { id: 'a', name: '<img src=x onerror=alert(1)>', lastActivity: '1800-01-01' },
      ]),
    );
    expect(entries[0]?.title).toBe('<img src=x onerror=alert(1)>');
    expect(entries[0]?.lastPlayedAt).toBeNull();
  });
});

describe('storeFromSource', () => {
  it('reconhece por plugin e por nome', () => {
    expect(storeFromSource('cb91dfc9-b977-43bf-8e70-55f46e410fab', null)).toBe('steam');
    expect(storeFromSource(null, 'Epic Games')).toBe('epic');
    expect(storeFromSource(null, 'Origin')).toBe('ea');
    expect(storeFromSource(null, 'Loja do tio')).toBe('other');
    expect(storeFromSource(null, null)).toBe('other');
  });
});
