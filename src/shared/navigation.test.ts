import { describe, expect, it } from 'vitest';

import { safeRedirectPath } from './navigation';

describe('safeRedirectPath', () => {
  it('aceita caminhos internos', () => {
    expect(safeRedirectPath('/biblioteca?status=PLAYING')).toBe('/biblioteca?status=PLAYING');
  });

  it.each([
    ['https://malicioso.example'],
    ['//malicioso.example'],
    ['/\\malicioso.example'],
    ['javascript:alert(1)'],
    [''],
    [null],
    [undefined],
  ])('rejeita %s', (value) => {
    expect(safeRedirectPath(value)).toBe('/');
  });
});
