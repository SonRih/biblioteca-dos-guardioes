import cena from './arte/cena-natal.webp';
import cenaLuz1 from './arte/cena-natal-luz-1.webp';
import cenaLuz2 from './arte/cena-natal-luz-2.webp';
import corpo from './arte/caixa-natal-corpo.webp';
import tampa from './arte/caixa-natal-tampa.webp';

/** Tudo o que muda de um presente para o outro (ADR-095). Cada edição tem a sua arte e o seu texto. */
export interface GiftArt {
  /** O ano da festa, que não é o do dia em que a pessoa abriu. */
  year: string;
  scene: string;
  /** Camadas da cena que piscam. */
  lights: readonly string[];
  box: { body: string; lid: string };
  /** Cores das fitas que voam na abertura. */
  colors: readonly string[];
  banner: string;
  greeting: string;
  /** Na chegada, antes de abrir. */
  intro: string;
  /** No fim. */
  farewell: string;
}

const GIFTS: Record<string, GiftArt> = {
  NATAL_2026: {
    year: '2026',
    scene: cena,
    lights: [cenaLuz1, cenaLuz2],
    box: { body: corpo, lid: tampa },
    colors: ['#d8261c', '#f0bc4e', '#2f9a60', '#f4f7fb', '#3f7fd0'],
    banner: 'banner-natal',
    greeting: 'Feliz Natal',
    intro: 'Este presente é seu. Sem missão e sem condição: é só abrir.',
    farewell: 'Edição única de 2026. No Natal que vem, o presente é outro.',
  },
};

/** Presente que esta versão do app não conhece ainda não aparece: espera a próxima atualização. */
export const giftArt = (series: string | undefined): GiftArt | null => GIFTS[series ?? ''] ?? null;

/** Cada cartão usa a cena do presente de onde veio, mesmo depois que ele fecha. */
const KEEPSAKES: Record<string, string> = { 'cartao-natal': 'NATAL_2026' };

export const keepsakeArt = (assetRef: string): GiftArt | null => giftArt(KEEPSAKES[assetRef]);
