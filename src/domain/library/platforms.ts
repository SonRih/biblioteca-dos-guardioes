import type { Platform } from './types';

/**
 * Escolha de plataforma (Fase 13B, ADR-067). O catálogo tem famílias (PlayStation, Xbox,
 * Nintendo, PC, Outra) e, dentro delas, o console ou a loja específicos; o usuário ainda pode ter
 * as próprias plataformas ("Mega Drive"). Tudo aqui é puro: a UI só renderiza os grupos.
 */

export interface PlatformGroup {
  key: string;
  label: string;
  /** A própria família, quando dá para escolhê-la sem detalhar ("PlayStation (não sei qual)"). */
  family: Platform | null;
  /** Consoles, lojas ou plataformas do usuário, na ordem de exibição. */
  options: Platform[];
}

const FAMILY_SLUGS_ORDER = ['pc', 'playstation', 'xbox', 'nintendo'] as const;
/** Lojas de PC que são raízes no catálogo, mas aparecem dentro do grupo PC. */
const isPcStore = (platform: Platform) => platform.kind === 'PC_STORE' && !platform.parentId;

const byName = (a: Platform, b: Platform) => a.name.localeCompare(b.name, 'pt-BR');

/** Nome da família no grupo: "Outra" no catálogo vira "Outra (dar um nome)" na tela. */
export const OTHER_SLUG = 'other';

export function isCustomPlatform(platform: Platform): boolean {
  return platform.custom;
}

/** Texto do item que escolhe só a família: "PlayStation (não sei qual)". */
export function familyUnknownLabel(family: Platform): string {
  return `${family.name} (não sei qual)`;
}

/**
 * Grupos para a escolha: PC (com as lojas e os sistemas), PlayStation, Xbox, Nintendo, as
 * plataformas do usuário e, por fim, "Outra". A ordem dos consoles é a do catálogo
 * (`platforms` já vem ordenada por família e `sort_order`).
 */
export function groupPlatforms(platforms: readonly Platform[]): PlatformGroup[] {
  const bySlug = new Map(platforms.map((platform) => [platform.slug, platform]));
  const children = (family: Platform) => platforms.filter((item) => item.parentId === family.id);

  const groups: PlatformGroup[] = [];
  for (const slug of FAMILY_SLUGS_ORDER) {
    const family = bySlug.get(slug) ?? null;
    if (!family && slug !== 'pc') {
      continue;
    }
    // As lojas de PC são raízes no catálogo, mas moram no grupo PC (que existe mesmo sem a raiz).
    const options =
      slug === 'pc'
        ? [...platforms.filter(isPcStore).sort(byName), ...(family ? children(family) : [])]
        : family
          ? children(family)
          : [];
    if (options.length === 0 && !family) {
      continue;
    }
    groups.push({ key: slug, label: family?.name ?? 'PC', family, options });
  }

  const mine = platforms.filter(isCustomPlatform).sort(byName);
  if (mine.length > 0) {
    groups.push({ key: 'custom', label: 'Minhas plataformas', family: null, options: mine });
  }
  return groups;
}

/** A plataforma "Outra" do catálogo, que abre o campo de nome. */
export function otherPlatform(platforms: readonly Platform[]): Platform | null {
  return platforms.find((platform) => platform.slug === OTHER_SLUG) ?? null;
}

/** Família de uma plataforma (a raiz; as personalizadas e as famílias são a si mesmas). */
export function familyIdOf(platform: Platform): string {
  return platform.parentId ?? platform.id;
}

/** Mapa id → família, para filtrar "PlayStation" e achar o PS2 dentro. */
export function familyIndex(platforms: readonly Platform[]): Map<string, string> {
  return new Map(platforms.map((platform) => [platform.id, familyIdOf(platform)]));
}

/** O jogo tem a plataforma `filterId`, ou algum console/loja dentro dela? */
export function matchesPlatformFilter(
  platformIds: readonly string[],
  filterId: string,
  families: ReadonlyMap<string, string>,
): boolean {
  return platformIds.some((id) => id === filterId || families.get(id) === filterId);
}

/**
 * Opções de filtro por plataforma: as famílias (como antes), as plataformas do usuário e,
 * dentro de cada família, o console específico que de fato aparece em `used`.
 */
export function platformFilterOptions(
  platforms: readonly Platform[],
  used: ReadonlySet<string>,
): { id: string; label: string; indent: boolean }[] {
  const options: { id: string; label: string; indent: boolean }[] = [];
  const roots = platforms.filter((platform) => !platform.parentId);
  for (const root of roots.sort(byName)) {
    options.push({ id: root.id, label: root.name, indent: false });
    for (const child of platforms.filter((item) => item.parentId === root.id)) {
      if (used.has(child.id)) {
        options.push({ id: child.id, label: child.name, indent: true });
      }
    }
  }
  return options;
}
