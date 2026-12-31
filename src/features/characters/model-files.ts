/**
 * Os mascotes em 3D (`scripts/arte/mascotes.py`): glTF binário comprimido com gzip, baixado só por quem tem um.
 */
export const MODELS = import.meta.glob<string>('./modelos/*.bin', {
  eager: true,
  query: '?url&no-inline',
  import: 'default',
});
