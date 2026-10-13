import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

describe('index.html', () => {
  const html = readFileSync('index.html', 'utf8');

  it.each([
    ['<html lang="pt-BR">'],
    ['name="theme-color" content="#0c0c0e"'],
    ['name="description"'],
    ['rel="icon" type="image/svg+xml" href="/favicon.svg"'],
    ['property="og:title"'],
    ['property="og:description"'],
    ['property="og:locale" content="pt_BR"'],
  ])('contém %s', (snippet) => {
    expect(html).toContain(snippet);
  });
});
