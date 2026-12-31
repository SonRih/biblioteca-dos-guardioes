import type { PrizeType } from '../../domain/wardrobe/wardrobe';
import type { ParticleName } from '../../shared/fx/particles';
import type { MusicName } from '../../shared/fx/sound';
import cena from './arte/cena-natal.webp';
import cenaLuz1 from './arte/cena-natal-luz-1.webp';
import cenaLuz2 from './arte/cena-natal-luz-2.webp';
import cenaBrinquedos from './arte/cena-brinquedos.webp';
import corpoBrinquedos from './arte/caixa-brinquedos-corpo.webp';
import tampaBrinquedos from './arte/caixa-brinquedos-tampa.webp';
import corpo from './arte/caixa-natal-corpo.webp';
import tampa from './arte/caixa-natal-tampa.webp';
import cenaChegada from './arte/cena-chegada.webp';
import corpoChegada from './arte/caixa-chegada-corpo.webp';
import tampaChegada from './arte/caixa-chegada-tampa.webp';

/** Tudo o que muda de um presente para o outro (ADR-095). Cada edição tem a sua arte e o seu texto. */
export interface GiftArt {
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
  /** Quando o último dia tem nome ("Dia de Reis"). */
  lastDay: string | null;
  /** O nome do presente para o leitor de tela. */
  title: string;
  particles: ParticleName;
  music: MusicName;
  /** O que cada item faz, dito quando ele sai da caixa. Sem texto aqui, vale o geral. */
  uses: Partial<Record<PrizeType, string>>;
  /** O cartão-postal, nos presentes que trazem um. */
  card: CardArt | null;
}
interface CardArt {
  title: string;
  /** O ano da festa, que não é o do dia em que a pessoa abriu. */
  year: string;
  /** Quando não há retrato guardado (para quem só espia). */
  blank: string;
  ink: string;
  faint: string;
  stamp: string;
}

const GIFTS: Record<string, GiftArt> = {
  BOAS_VINDAS: {
    scene: cenaChegada,
    lights: [],
    box: { body: corpoChegada, lid: tampaChegada },
    colors: ['#f0a63a', '#ffd88a', '#3f74e8', '#f4ecd8', '#e8762c'],
    banner: 'banner-chegada',
    greeting: 'Boas-vindas',
    intro: 'Os Guardiões vieram receber você. Este presente é seu, sem missão e sem prazo.',
    farewell: 'A jornada fica melhor com companhia. Os próximos chegam nas datas especiais.',
    lastDay: null,
    title: 'Seu presente de boas-vindas',
    particles: 'fagulha',
    music: 'alegria',
    uses: {
      CHARACTER_PET: 'Seu primeiro mascote. Cresce com o XP que você ganha com ele ao lado.',
      CHARACTER_SKIN: 'Casaca azul, capa de âmbar e o estandarte da casa na mão.',
    },
    card: null,
  },
  NATAL_2026: {
    scene: cena,
    lights: [cenaLuz1, cenaLuz2],
    box: { body: corpo, lid: tampa },
    colors: ['#d8261c', '#f0bc4e', '#2f9a60', '#f4f7fb', '#3f7fd0'],
    banner: 'banner-natal',
    greeting: 'Feliz Natal',
    intro: 'Este presente é seu. Sem missão e sem condição: é só abrir.',
    farewell: 'Edição única de 2026. No Natal que vem, o presente é outro.',
    lastDay: null,
    title: 'Seu presente de Natal',
    particles: 'neve',
    music: 'natal',
    uses: {
      AVATAR_BORDER: 'As lâmpadas piscam em volta da sua foto.',
      PROFILE_BANNER: 'A vila acende e a neve cai no topo do seu perfil.',
      ROOM_DECOR: 'Vai para a sala de vocês, no Salão, com as luzes acesas.',
      CHARACTER_AURA: 'Neva em volta do seu personagem, com qualquer roupa.',
      CHARACTER_STAND: 'Uma vila inteira na neve, com as janelas acesas, debaixo dos seus pés.',
      CHARACTER_PET: 'Cachecol, guizos e luzes na galhada. Adulta, leva você nas costas.',
      CHARACTER_SKIN: 'Casaco de pisca-pisca e gorro com galhada dourada.',
    },
    card: {
      title: 'Cartão de Natal de 2026',
      year: '2026',
      blank: 'Boas festas, e tempo para jogar tudo.',
      ink: '#17352b',
      faint: '#4c6459',
      stamp: '#b3261b',
    },
  },
  DIA_DAS_CRIANCAS_2027: {
    scene: cenaBrinquedos,
    lights: [],
    box: { body: corpoBrinquedos, lid: tampaBrinquedos },
    colors: ['#ef4a3c', '#ffc02e', '#37b36a', '#2f8fe8', '#a86be0'],
    banner: 'banner-brinquedos',
    greeting: 'Feliz Dia das Crianças',
    intro: 'Um presente para quem você era quando ligou o primeiro jogo. É só abrir.',
    farewell: 'Edição única de 2027. No ano que vem, a brincadeira é outra.',
    lastDay: null,
    title: 'Seu presente de Dia das Crianças',
    particles: 'aviao',
    music: 'estrelinha',
    uses: {
      AVATAR_BORDER: 'Papelão, blocos e uma coroa em volta da sua foto.',
      PROFILE_BANNER: 'Um castelo de blocos no topo do seu perfil.',
      ROOM_DECOR: 'Varal de brinquedos e blocos na sala de vocês, no Salão.',
      CHARACTER_AURA: 'Aviões de papel voam em volta do seu personagem, com qualquer roupa.',
      CHARACTER_SKIN: 'Armadura de papelão, capa de lençol e espada de lápis.',
    },
    card: {
      title: 'Cartão do Dia das Crianças de 2027',
      year: '2027',
      blank: 'Que nunca falte tempo para brincar.',
      ink: '#1d2f52',
      faint: '#566582',
      stamp: '#2f6fd8',
    },
  },
};

/** Pela edição (`event.key`). Presente que esta versão do app não conhece espera a próxima atualização. */
export const giftArt = (edition: string | undefined): GiftArt | null =>
  GIFTS[edition ?? ''] ?? null;

/** Cada cartão usa a cena do presente de onde veio, mesmo depois que ele fecha. */
const KEEPSAKES: Record<string, string> = {
  'cartao-natal': 'NATAL_2026',
  'cartao-criancas': 'DIA_DAS_CRIANCAS_2027',
};

export function keepsakeArt(assetRef: string): (GiftArt & { card: CardArt }) | null {
  const art = giftArt(KEEPSAKES[assetRef]);
  return art?.card ? { ...art, card: art.card } : null;
}
