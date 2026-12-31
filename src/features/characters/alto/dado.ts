/** O que veio do modelo tem de estar lá: se faltar, o arquivo está errado, e o desenho 2D entra no lugar. */
export function given<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error('modelo do personagem incompleto');
  return value;
}
