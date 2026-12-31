import type { FigureName } from '../../../domain/characters/catalog';
import { loadPacked } from '../packed';
import type { ClipLibrary } from './clipes';
import { given } from './dado';
import type { FigureSource } from './figura';
import type { Sheet } from './montagem';

/**
 * Os modelos de acabamento alto (`scripts/arte/alta`), comprimidos com gzip como as outras peças. Cada um só desce quando
 * alguém o vê girar; os movimentos descem uma vez, para todos.
 */
const FILES = import.meta.glob<string>('./modelos/*.{bin,json}', {
  eager: true,
  query: '?url&no-inline',
  import: 'default',
});
const url = (file: string) => given(FILES[`./modelos/${file}`]);
const text = async (file: string) => new TextDecoder().decode(await loadPacked(url(file)));

const sheets = new Map<FigureName, Promise<Sheet>>();
let clips: Promise<ClipLibrary> | null = null;

export const FIGURE_FILES: FigureSource = {
  sheet(figure) {
    let sheet = sheets.get(figure);
    if (!sheet) {
      sheet = fetch(url(`${figure}.json`)).then((response) => {
        if (!response.ok) throw new Error('ficha do personagem não carregou');
        return response.json() as Promise<Sheet>;
      });
      sheet.catch(() => sheets.delete(figure));
      sheets.set(figure, sheet);
    }
    return sheet;
  },
  model: (figure) => loadPacked(url(`${figure}.bin`)),
  clips() {
    clips ??= text('movimentos.bin').then((data) => JSON.parse(data) as ClipLibrary);
    clips.catch(() => {
      clips = null;
    });
    return clips;
  },
};
