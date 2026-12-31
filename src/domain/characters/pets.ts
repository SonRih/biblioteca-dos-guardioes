/**
 * Os mascotes (ADR-123). Cada um cresce com o uso: nasce filhote no nível 1 e fica adulto no 30. Os maiores carregam gente.
 * O nome em `value` é estável: é o que fica guardado e o arquivo dele em `features/characters/alto/criaturas`.
 */

/** O que um mascote veste. */
export const GEARS = ['coleira', 'sela', 'armadura'] as const;
export type Gear = (typeof GEARS)[number];
export const GEAR_LABELS: Record<Gear, string> = {
  coleira: 'Coleira',
  sela: 'Sela',
  armadura: 'Armadura',
};
/** O nível do mascote que abre cada traje; montar pede o mesmo que a sela. */
export const GEAR_LEVELS: Record<Gear, number> = { coleira: 10, sela: 20, armadura: 30 };
export const RIDE_LEVEL = GEAR_LEVELS.sela;

export const PET_TOP = 30;
/** As fases, do filhote ao adulto. */
export const PET_STAGES = [
  { from: 1, label: 'Filhote' },
  { from: 10, label: 'Crescido' },
  { from: 20, label: 'Jovem' },
  { from: PET_TOP, label: 'Adulto' },
] as const;
export const petStage = (level: number) =>
  PET_STAGES.findLast(({ from }) => level >= from) ?? PET_STAGES[0];
/** De 0, recém-chegado, a 1, adulto: cresce um pouco a cada nível. */
export const petAge = (level: number) =>
  (Math.min(Math.max(level, 1), PET_TOP) - 1) / (PET_TOP - 1);

interface PetKind {
  value: string;
  label: string;
  /** Uma linha sobre o jeito dele. */
  motto: string;
  /** A altura das costas, filhote e adulto; quem está em pé ao lado mede 3,2. */
  size: readonly [young: number, adult: number];
  /** Carrega gente quando cresce. */
  mount: boolean;
  /** Se veste coleira e armadura. */
  dresses: boolean;
  /** Bate asas e sai do chão. */
  flies: boolean;
}
const walks = { mount: false, dresses: true, flies: false } as const;
const carries = { ...walks, mount: true } as const;
const soars = { ...walks, flies: true } as const;

export const PETS = [
  {
    value: 'gato',
    label: 'Gato Pirata',
    motto: 'Dorme na rede e acorda no leme',
    size: [0.58, 1],
    ...walks,
  },
  {
    value: 'lobo',
    label: 'Lobo das Nuvens',
    motto: 'Quando uiva, a neblina desce',
    size: [0.6, 1.5],
    ...carries,
  },
  {
    value: 'coelho',
    label: 'Coelho da Neve',
    motto: 'Some no branco e volta de nariz gelado',
    size: [0.56, 0.84],
    ...walks,
  },
  {
    value: 'coruja',
    label: 'Coruja Mecânica',
    motto: 'Dá corda em si mesma toda noite',
    size: [0.56, 0.84],
    ...soars,
  },
  {
    value: 'robo',
    label: 'Robô Flutuante',
    motto: 'Já calculou a rota. Duas vezes',
    size: [0.56, 0.8],
    mount: false,
    dresses: false,
    flies: false,
  },
  {
    value: 'morcego',
    label: 'Morcego do Crepúsculo',
    motto: 'Entende o mundo de cabeça para baixo',
    size: [0.55, 0.74],
    ...soars,
  },
  {
    value: 'caranguejo',
    label: 'Caranguejo-lanterna',
    motto: 'Anda de lado e ilumina o caminho',
    size: [0.58, 0.98],
    mount: false,
    dresses: false,
    flies: false,
  },
  {
    value: 'raposa',
    label: 'Raposa de Brasa',
    motto: 'Três caudas e nenhuma queimadura',
    size: [0.56, 0.98],
    ...walks,
  },
  {
    value: 'capivara',
    label: 'Capivara da Tangerina',
    motto: 'Nada tira a paz dela, nem carregar você',
    size: [0.6, 1.7],
    ...carries,
  },
  {
    value: 'jabuti',
    label: 'Jabuti do Jardim',
    motto: 'Leva a primavera nas costas',
    size: [0.62, 1.2],
    ...walks,
  },
  {
    value: 'fenix',
    label: 'Fênix',
    motto: 'Renasce com o apetite de sempre',
    size: [0.56, 1.02],
    ...soars,
  },
  {
    value: 'corvo',
    label: 'Corvo do Eclipse',
    motto: 'Guarda o sol debaixo da asa',
    size: [0.54, 0.8],
    ...soars,
  },
  {
    value: 'raptor',
    label: 'Raptor Emplumado',
    motto: 'Pensa antes de correr. E corre muito',
    size: [0.6, 1.62],
    ...carries,
  },
  {
    value: 'sabre',
    label: 'Dente-de-sabre',
    motto: 'Chegou antes do gelo',
    size: [0.68, 1.68],
    ...carries,
  },
  {
    value: 'pantera',
    label: 'Pantera das Runas',
    motto: 'As marcas acendem quando ela caça',
    size: [0.64, 1.6],
    ...carries,
  },
  {
    value: 'urso',
    label: 'Urso do Gelo',
    motto: 'Abraça a nevasca',
    size: [0.7, 1.95],
    ...carries,
  },
  {
    value: 'onca',
    label: 'Onça-pintada',
    motto: 'A mata abre caminho para ela',
    size: [0.64, 1.58],
    ...carries,
  },
  {
    value: 'cervo',
    label: 'Cervo da Aurora',
    motto: 'A galhada guarda a luz do amanhecer',
    size: [0.72, 1.72],
    ...carries,
  },
  {
    value: 'mamute',
    label: 'Mamute Ancião',
    motto: 'Lembra de todos os invernos',
    size: [1, 2.35],
    ...carries,
  },
  {
    value: 'dragao',
    label: 'Dragão Esmeralda',
    motto: 'Um dia coube na palma da mão',
    size: [0.62, 1.82],
    ...carries,
    flies: true,
  },
  {
    value: 'pegaso',
    label: 'Cavalo Alado',
    motto: 'O chão é só o ponto de partida',
    size: [0.8, 1.92],
    ...carries,
    flies: true,
  },
  {
    value: 'caramelo',
    label: 'Vira-lata Caramelo',
    motto: 'Escolheu você primeiro',
    size: [0.6, 1.02],
    ...walks,
  },
  {
    value: 'rena',
    label: 'Rena do Norte',
    motto: 'Sabe o caminho de casa no escuro',
    size: [0.7, 1.8],
    ...carries,
  },
] as const satisfies readonly PetKind[];
export type PetName = (typeof PETS)[number]['value'];

const KINDS = Object.fromEntries(PETS.map((pet) => [pet.value, pet])) as Record<PetName, PetKind>;
/** O que se sabe de um mascote pelo nome. */
export const petKind = (name: PetName): PetKind => KINDS[name];

/** Quanto as costas dele medem neste nível. */
export function petSize(name: PetName, level: number): number {
  const [young, adult] = petKind(name).size;
  return young + (adult - young) * petAge(level);
}

/** Os trajes que servem neste mascote, na ordem em que abrem. */
export const gearsOf = (name: PetName): Gear[] => {
  const { mount, dresses } = petKind(name);
  return GEARS.filter((gear) => (gear === 'sela' ? mount : dresses));
};

/** O que cada fase abre: o traje dela e, para quem carrega gente, a montaria. */
export function stageOf(
  name: PetName,
  stage: number,
): { level: number; gear: Gear | null; ride: boolean } {
  const { from: level } = PET_STAGES[stage] ?? PET_STAGES[0];
  return {
    level,
    gear: gearsOf(name).findLast((gear) => GEAR_LEVELS[gear] <= level) ?? null,
    ride: petKind(name).mount && level >= RIDE_LEVEL,
  };
}
