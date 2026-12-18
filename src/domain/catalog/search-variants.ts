/**
 * Busca ampla (Fase 14.1B): quando o título como foi digitado não acha nada, tenta variações
 * simples e previsíveis. Sem fuzzy nem adivinhação: cada variação é uma regra explícita, na ordem
 * da mais fiel para a mais solta. A primeira é sempre o que a pessoa escreveu.
 */

const MARKS = /[™®©℠]/g;
const POSSESSIVE_PREFIX = /^\S+['’]s\s+(?=\S)/u;
const POSSESSIVE = /['’]s\b/giu;

function collapse(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

function stripAccents(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '');
}

/** Tira marcas, acentos e pontuação (mantém o hífen de "Spider-Man"). */
function clean(text: string): string {
  const withoutMarks = stripAccents(text.replace(MARKS, ' '));
  const withoutPossessive = withoutMarks.replace(POSSESSIVE, '');
  return collapse(
    withoutPossessive.replace(/[^\p{L}\p{N}-]+/gu, ' ').replace(/(^|\s)-+|-+(\s|$)/g, ' '),
  );
}

export const MAX_SEARCH_VARIANTS = 4;

export function searchVariants(term: string): string[] {
  const original = collapse(term);
  const variants: string[] = [original];
  const cleaned = clean(original);
  variants.push(cleaned);
  // "Marvel's Spider-Man: Miles Morales" → "Spider-Man Miles Morales".
  const withoutOwner = original.replace(MARKS, ' ').replace(POSSESSIVE_PREFIX, '');
  if (withoutOwner !== original.replace(MARKS, ' ')) {
    variants.push(clean(withoutOwner));
  }
  // Último recurso: só o título principal, sem o subtítulo.
  const main = original.split(/\s*[:–—]\s+|\s+-\s+/u)[0] ?? '';
  const mainCleaned = clean(main.replace(POSSESSIVE_PREFIX, ''));
  if (mainCleaned.length >= 3) {
    variants.push(mainCleaned);
  }
  const unique: string[] = [];
  for (const variant of variants) {
    if (
      variant.length >= 2 &&
      !unique.some((seen) => seen.toLowerCase() === variant.toLowerCase())
    ) {
      unique.push(variant);
    }
  }
  return unique.slice(0, MAX_SEARCH_VARIANTS);
}
