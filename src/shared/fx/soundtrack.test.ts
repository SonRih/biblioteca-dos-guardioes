import { describe, expect, it } from 'vitest';

import { playSoundtrack, stopSoundtrack, THEMES } from './soundtrack';

describe('trilha da Retrospectiva (ADR-101)', () => {
  it.each(Object.entries(THEMES))(
    '%s: o ciclo cabe em quatro acordes e em oito colcheias',
    (_, theme) => {
      expect(theme.chords).toHaveLength(4);
      expect(theme.arp).toHaveLength(8);
      for (const chord of theme.chords) {
        expect(chord).toHaveLength(5);
        expect([...chord].sort((a, b) => a - b)).toEqual(chord);
      }
      for (const [when] of theme.melody) expect(when).toBeLessThan(32);
    },
  );

  it('com o som desligado ou sem áudio no aparelho, não faz nada', () => {
    playSoundtrack('epico');
    stopSoundtrack();
  });
});
