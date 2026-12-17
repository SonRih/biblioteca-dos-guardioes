/** Texto de fonte externa: sem caracteres de controle, aparado e limitado. */
export function cleanText(value: string, max: number): string {
  let out = '';
  for (const char of value) {
    const code = char.codePointAt(0) ?? 0;
    out += code < 32 || code === 127 ? ' ' : char;
  }
  return out.trim().slice(0, max);
}
