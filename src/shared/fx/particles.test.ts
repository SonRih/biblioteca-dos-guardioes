import { describe, expect, it, vi } from 'vitest';

import { pacer } from './particles';

const run = (pace: (elapsed: number) => void, frames: number, elapsed: number) => {
  for (let frame = 0; frame < frames; frame += 1) pace(elapsed);
};

describe('Ritmo das partículas', () => {
  it('não mexe em quem roda liso, nem por causa de uma troca de aba', () => {
    const ease = vi.fn();
    const pace = pacer(ease);
    run(pace, 200, 16);
    pace(5000);
    run(pace, 200, 16);
    expect(ease).not.toHaveBeenCalled();
  });

  it('alivia aos poucos o aparelho lento, no máximo três vezes', () => {
    const ease = vi.fn();
    const pace = pacer(ease);
    run(pace, 45, 40);
    expect(ease).toHaveBeenCalledTimes(1);
    run(pace, 450, 40);
    expect(ease).toHaveBeenCalledTimes(3);
  });
});
