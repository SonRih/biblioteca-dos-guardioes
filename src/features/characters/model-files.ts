/**
 * O modelo 3D de cada peça (`scripts/arte/modelo.py`): glTF binário comprimido com gzip. Como as
 * imagens, cada personagem baixa só as próprias peças, e só quando alguém pede para girar.
 */
export const MODELS = import.meta.glob<string>('./modelos/*.bin', {
  eager: true,
  query: '?url&no-inline',
  import: 'default',
});
