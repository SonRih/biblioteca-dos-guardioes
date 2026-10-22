/**
 * Teto "redondo" (1, 2, 2,5 ou 5 × 10ⁿ) e ticks do eixo, a partir de 0.
 * `integer`: contagens; o passo é inteiro e no mínimo 1 (nada de 0,25 jogo).
 */
export function niceTicks(max: number, count = 4, integer = false): number[] {
  if (!Number.isFinite(max) || max <= 0) {
    return [0, 1];
  }
  const rough = max / count;
  const power = 10 ** Math.floor(Math.log10(rough));
  const factors = [1, 2, 2.5, 5, 10].filter(
    (factor) => !integer || Number.isInteger(factor * power),
  );
  const found = (factors.find((factor) => factor * power >= rough) ?? 10) * power;
  const step = integer ? Math.max(1, Math.round(found)) : found;
  const top = Math.ceil(max / step) * step;
  return Array.from({ length: Math.round(top / step) + 1 }, (_, index) => index * step);
}

/** Mostra 1 a cada k rótulos para não colidirem (largura mínima por rótulo). */
export function labelStride(count: number, width: number, minLabelWidth = 44): number {
  return Math.max(1, Math.ceil(count / Math.max(1, Math.floor(width / minLabelWidth))));
}

/** Nível 0–4 pela posição do valor entre os dias ativos (quartis). */
export function heatLevels(values: number[]): (value: number) => number {
  const sorted = values.filter((value) => value > 0).sort((a, b) => a - b);
  const quantile = (q: number) =>
    sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] ?? 0;
  const cuts = [quantile(0.25), quantile(0.5), quantile(0.75)];
  return (value) => (value <= 0 ? 0 : 1 + cuts.filter((cut) => value > cut).length);
}
