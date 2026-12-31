import { type Texture, TextureLoader } from 'three';

import type { ClosedSkin } from '../../../domain/characters/catalog';
import { loadPacked, openPacked } from '../packed';
import type { ClipLibrary } from './clipes';
import type { CreatureSource } from './criatura';
import { given } from './dado';
import type { FigureSource } from './figura';
import type { Sheet } from './montagem';
import type { PieceSource } from './pecas';
import strandArt from './pecas/fio.webp';

/**
 * Os modelos inteiros (`scripts/arte/alta`), as peças montáveis (`scripts/arte/atelie`) e os mascotes (`scripts/arte/criaturas`),
 * comprimidos com gzip. Cada arquivo só desce quando alguém o vê; os movimentos descem uma vez, para todos.
 */
const FILES = import.meta.glob<string>(
  ['./modelos/*.{bin,json}', './pecas/*.bin', './criaturas/*.bin'],
  { eager: true, query: '?url&no-inline', import: 'default' },
);
const url = (file: string) => given(FILES[`./modelos/${file}`]);
const text = async (file: string) => new TextDecoder().decode(await loadPacked(url(file)));

const sheets = new Map<ClosedSkin, Promise<Sheet>>();
let clips: Promise<ClipLibrary> | null = null;
let strand: Promise<Texture> | null = null;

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

export const PIECE_FILES: PieceSource = {
  // Sem guardar o arquivo: quem abre a peça já guarda o que saiu dele.
  file: (name) => openPacked(given(FILES[`./pecas/${name}.bin`])),
  clips: () => FIGURE_FILES.clips(),
  strand() {
    strand ??= new TextureLoader().loadAsync(strandArt).then((texture) => {
      texture.flipY = false;
      return texture;
    });
    strand.catch(() => {
      strand = null;
    });
    return strand;
  },
};

export const CREATURE_FILES: CreatureSource = (name) =>
  openPacked(given(FILES[`./criaturas/${name}.bin`]));
