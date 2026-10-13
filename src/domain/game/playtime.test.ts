import { describe, expect, it } from 'vitest';

import { hasDoubleCountRisk, parseDuration, playtimeTotal, toggleSource } from './playtime';
import type { PlaytimeEntry } from './types';

const entry = (overrides: Partial<PlaytimeEntry>): PlaytimeEntry => ({
  source: 'STEAM',
  totalSeconds: 3600,
  asOf: null,
  included: true,
  autoExcluded: false,
  ...overrides,
});

describe('tempo de jogo (ADR-016)', () => {
  it('soma só as fontes incluídas', () => {
    expect(
      playtimeTotal([
        entry({ source: 'STEAM', totalSeconds: 72000 }),
        entry({ source: 'EPIC', totalSeconds: 36000 }),
        entry({ source: 'PLAYNITE', totalSeconds: 90000, included: false, autoExcluded: true }),
      ]),
    ).toBe(108000);
  });

  it('lojas diferentes somadas não são dupla contagem', () => {
    expect(hasDoubleCountRisk([entry({ source: 'STEAM' }), entry({ source: 'EPIC' })])).toBe(false);
  });

  it('integração junto do total manual ou de sessões é possível dupla contagem', () => {
    expect(hasDoubleCountRisk([entry({ source: 'MANUAL' }), entry({ source: 'STEAM' })])).toBe(
      true,
    );
    expect(hasDoubleCountRisk([entry({ source: 'SESSIONS' }), entry({ source: 'GOG' })])).toBe(
      true,
    );
    expect(
      hasDoubleCountRisk([
        entry({ source: 'MANUAL' }),
        entry({ source: 'STEAM', included: false }),
      ]),
    ).toBe(false);
  });

  it('desmarcar exclui; marcar agregadora automática força', () => {
    expect(toggleSource(entry({ source: 'EPIC' }), [], [])).toEqual({
      excluded: ['EPIC'],
      forced: [],
    });
    expect(toggleSource(entry({ source: 'EPIC', included: false }), ['EPIC'], [])).toEqual({
      excluded: [],
      forced: [],
    });
    expect(
      toggleSource(entry({ source: 'PLAYNITE', included: false, autoExcluded: true }), [], []),
    ).toEqual({ excluded: [], forced: ['PLAYNITE'] });
    expect(toggleSource(entry({ source: 'PLAYNITE', included: true }), [], ['PLAYNITE'])).toEqual({
      excluded: ['PLAYNITE'],
      forced: [],
    });
  });

  it('converte horas e minutos', () => {
    expect(parseDuration('30', '')).toBe(108000);
    expect(parseDuration('1', '30')).toBe(5400);
    expect(parseDuration('', '')).toBe(0);
    expect(parseDuration('1,5', '')).toBeNull();
    expect(parseDuration('1', '60')).toBeNull();
    expect(parseDuration('-1', '')).toBeNull();
  });
});
