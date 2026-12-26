/**
 * O endereço de cada peça desenhada. Arquivos à parte (nunca embutidos no código): cada personagem
 * baixa só as próprias peças.
 */
export const FILES = import.meta.glob<string>('./arte/*/*.webp', {
  eager: true,
  query: '?no-inline',
  import: 'default',
});
