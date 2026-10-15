import { describe, expect, it } from 'vitest';

import { CAPTURE_MAX_BYTES, captureExtension, captureFileError } from './captures';
import { achievementTextSchema, iconUrlSchema, momentTextSchema } from './schemas';

describe('arquivo de captura', () => {
  it('aceita JPEG, PNG e WebP até 10 MB', () => {
    expect(captureFileError({ type: 'image/jpeg', size: 1 })).toBeNull();
    expect(captureFileError({ type: 'image/webp', size: CAPTURE_MAX_BYTES })).toBeNull();
  });

  it('recusa outros tipos, vazio e acima de 10 MB', () => {
    expect(captureFileError({ type: 'image/gif', size: 10 })).toBe(
      'Use uma imagem JPEG, PNG ou WebP.',
    );
    expect(captureFileError({ type: 'image/svg+xml', size: 10 })).not.toBeNull();
    expect(captureFileError({ type: 'image/png', size: 0 })).toBe('O arquivo está vazio.');
    expect(captureFileError({ type: 'image/png', size: CAPTURE_MAX_BYTES + 1 })).toBe(
      'A imagem passa de 10 MB. Reduza e tente de novo.',
    );
  });

  it('extensão igual à do trigger do banco', () => {
    expect(captureExtension('image/jpeg')).toBe('jpg');
    expect(captureExtension('image/png')).toBe('png');
    expect(captureExtension('image/webp')).toBe('webp');
  });
});

describe('momento e conquista', () => {
  it('momento exige título ou texto; vazio vira nulo', () => {
    expect(momentTextSchema.safeParse({ title: ' ', body: '' }).success).toBe(false);
    expect(momentTextSchema.parse({ title: 'Diamante', body: ' ' })).toEqual({
      title: 'Diamante',
      body: null,
    });
  });

  it('ícone só por https, sem aspas nem sinais de tag', () => {
    expect(iconUrlSchema.parse('')).toBeNull();
    expect(iconUrlSchema.parse(' https://a.local/i.png ')).toBe('https://a.local/i.png');
    expect(iconUrlSchema.safeParse('http://a.local/i.png').success).toBe(false);
    expect(iconUrlSchema.safeParse('javascript:alert(1)').success).toBe(false);
    expect(iconUrlSchema.safeParse('https://a.local/"><script>').success).toBe(false);
  });

  it('conquista exige nome', () => {
    expect(
      achievementTextSchema.safeParse({ name: ' ', description: '', iconUrl: '' }).success,
    ).toBe(false);
    expect(achievementTextSchema.parse({ name: 'Platina', description: '', iconUrl: '' })).toEqual({
      name: 'Platina',
      description: null,
      iconUrl: null,
    });
  });
});
