/** O endereço de cada foto que vem com o app. Arquivos à parte (nunca embutidos no código): cada tela baixa só as dela. */
export const FILES = import.meta.glob<string>('./fotos/**/*.webp', {
  eager: true,
  query: '?url&no-inline',
  import: 'default',
});
