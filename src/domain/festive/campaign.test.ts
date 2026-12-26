import { describe, expect, it } from 'vitest';

import { campaignOf } from './campaign';

describe('campanhas do ano (ADR-108)', () => {
  it('cada uma vale o próprio mês, do primeiro ao último dia', () => {
    expect(campaignOf('2027-08-31')).toBeNull();
    expect(campaignOf('2027-09-01')).toBe('setembro-amarelo');
    expect(campaignOf('2027-09-30')).toBe('setembro-amarelo');
    expect(campaignOf('2027-10-01')).toBe('outubro-rosa');
    expect(campaignOf('2031-11-30')).toBe('novembro-azul');
    expect(campaignOf('2027-12-01')).toBeNull();
  });
});
