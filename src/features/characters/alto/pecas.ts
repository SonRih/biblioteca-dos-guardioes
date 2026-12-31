import {
  BufferAttribute,
  type BufferGeometry,
  Mesh,
  type MeshStandardMaterial,
  type Texture,
} from 'three';

import type { BoneData } from './corpo';
import type { ClipLibrary, Weapon } from './clipes';
import type { BodyName } from './corpos';
import { loader } from './figura';
import type { MarkName } from './marcas';
import { unpack } from './pacote';
import type { HandSheet } from './papeis';
import type { Face } from './rosto';
import type { Cap } from './touca';

/** Os arquivos das peças montáveis (ADR-122): o que cada um diz de si e como ele é aberto. */

export type Three = [number, number, number];
/** O que uma peça sabe de si, como `scripts/arte/atelie/grava.py` escreve. */
export interface PieceSheet {
  /** Os ossos que a malha usa, na ordem dos índices dela. */
  ossos: string[];
  /**
   * Ossos que só ela tem: mechas, nós de pano e o que voa em volta da pessoa. `p` é o nome do pai; `ritmo`, para o que
   * voa: voltas por segundo em torno da pessoa, quanto sobe e desce, voltas em torno de si e de onde começa.
   */
  proprios?: { n: string; p: string; at: Three; ritmo?: Rhythm }[];
  correntes?: { ossos: string[]; ponta: Three; pai: string; tipo?: 'fita' }[];
  panos?: {
    nome: string;
    tipo: 'capa' | 'saia';
    linhas: number;
    colunas: number;
    fechada: boolean;
    ossos: string[];
    pai: string;
    rigidez: number;
    arrasto: number;
    peso: number;
    raio: number;
  }[];
  zonas?: Record<string, { nome: string; cor: string }>;
  /** Por parte: quais pontos do corpo ficam escondidos. */
  cobre?: Record<string, string>;
  /** Cabeça inteira: rosto e cabelo de quem veste não aparecem. */
  cobre_rosto?: boolean;
  /** Canhão no lugar da mão. */
  cobre_mao?: 'L' | 'R';
  armas?: Partial<Record<string, Weapon>>;
  /** O que ela é na mão, e onde ficam o fio da lâmina e a boca do cano. */
  mao?: HandSheet & { fio?: [Three, Three]; boca?: { de: Three; ate: Three } };
  /** Asas: os ossos de cada uma, da raiz à ponta. */
  asas?: { ossos: string[]; lado: 1 | -1 }[];
  /** Chapéu, faixa ou fone: até onde o cabelo cabe. */
  touca?: Cap;
  /** Calça e calçado: de onde até onde vai, para um entrar no outro. */
  cano?: number;
  barra?: { altura: number; larga: boolean };
  /** Onde a calça fecha na cintura, e onde a parte de cima acaba: por dentro ou por fora dela. */
  cos?: number;
  aba?: { altura: number; dentro: boolean };
}
export type Rhythm = [turn: number, rise: number, spin: number, phase: number];
export interface BodySheet {
  ossos: BoneData[];
  colisores: { n: string; a: [string, Three][]; b: [string, Three][]; r: number }[];
  cabeca: Three;
  tam: number;
  alto: number;
  olho: number;
  queixo: number;
  cores: Record<string, string>;
  pontos: number;
}
export interface Worn {
  file: string;
  /** Só estas partes do arquivo; sem isto, todas. */
  parts?: readonly string[];
  /** A cor de cada zona; o que faltar fica como a peça chegou. */
  paints?: Partial<Record<string, string>>;
}
/** O que é do corpo e recebe cor escolhida. */
export type BodyPaint = 'pele' | 'olhos' | 'cabelo' | 'barba';
export interface Dress {
  body: BodyName;
  pieces: readonly Worn[];
  paints: Record<BodyPaint, string>;
  face: Omit<Face, 'soft'> & {
    mark: MarkName;
    markColor: string;
    /** Barba por fazer: é pintada, não tem fio solto. */
    stubble: boolean;
  };
}
export interface PieceSource {
  file: (name: string) => Promise<ArrayBuffer>;
  clips: () => Promise<ClipLibrary>;
  /** A pintura de fio que todo cabelo divide. */
  strand: () => Promise<Texture>;
}

export interface PieceMesh {
  name: string;
  geometry: BufferGeometry;
  material: MeshStandardMaterial;
  morphs?: Record<string, number>;
}
export interface Piece<S> {
  sheet: S;
  meshes: PieceMesh[];
}
const opened = new WeakMap<PieceSource, Map<string, Promise<Piece<unknown>>>>();

/** As posições viajam em números inteiros: aqui voltam à medida do corpo. */
function measure(geometry: BufferGeometry, scale: number) {
  const at = geometry.getAttribute('position');
  const spots = new Float32Array(at.count * 3);
  for (let i = 0; i < at.count; i += 1)
    for (let k = 0; k < 3; k += 1) spots[i * 3 + k] = at.getComponent(i, k) / scale;
  geometry.setAttribute('position', new BufferAttribute(spots, 3));
  // O tamanho que o leitor calculou era o dos números inteiros.
  geometry.boundingBox = null;
  geometry.boundingSphere = null;
}

/** Abre um arquivo uma vez só; trocar de cor ou de corpo não baixa nem lê de novo. */
export function openPiece<S>(source: PieceSource, name: string): Promise<Piece<S>> {
  let files = opened.get(source);
  if (!files) {
    files = new Map<string, Promise<Piece<unknown>>>();
    opened.set(source, files);
  }
  let piece = files.get(name);
  if (!piece) {
    piece = source.file(name).then(async (data) => {
      const { scene, parser } = await loader.parseAsync(unpack(data), '');
      const { extras } = parser.json as { extras: S & { escala?: number } };
      const meshes: PieceMesh[] = [];
      scene.traverse((item) => {
        if (!(item instanceof Mesh)) return;
        const { geometry, material, morphTargetDictionary } = item as Mesh;
        if (extras.escala) measure(geometry, extras.escala);
        meshes.push({
          name: item.name,
          geometry,
          material: material as MeshStandardMaterial,
          ...(morphTargetDictionary && { morphs: morphTargetDictionary }),
        });
      });
      return { sheet: extras, meshes };
    });
    const kept = files;
    piece.catch(() => kept.delete(name));
    files.set(name, piece);
  }
  return piece as Promise<Piece<S>>;
}
