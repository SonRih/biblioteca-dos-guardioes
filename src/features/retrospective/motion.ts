import { useEffect, useState, type CSSProperties } from 'react';

/** Sem `matchMedia` (testes) ou com movimento reduzido, tudo já aparece no estado final. */
export function motionAllowed(): boolean {
  return (
    typeof window.matchMedia === 'function' &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/** Conta de zero até o valor ao entrar na cena. */
export function useCountUp(value: number, duration = 1400): number {
  const [progress, setProgress] = useState(() => (motionAllowed() ? 0 : 1));
  useEffect(() => {
    if (!motionAllowed()) {
      return undefined;
    }
    const start = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const elapsed = Math.min(1, Math.max(0, now - start) / duration);
      setProgress(1 - (1 - elapsed) ** 4);
      if (elapsed < 1) {
        frame = requestAnimationFrame(tick);
      }
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [duration]);
  return value * progress;
}

/** Variáveis CSS das animações `retro-*` (atraso em ms e outras). */
export function vars(values: Record<`--${string}`, string | number>): CSSProperties {
  return values;
}

/** Tamanho do letreiro conforme o comprimento: nome curto ocupa a tela, nome longo não estoura. */
export function posterSize(text: string, widthVw: number, maxRem: number): CSSProperties {
  const longest = Math.max(...text.split(/\s+/).map((word) => word.length), text.length / 2.2);
  return {
    fontSize: `clamp(2.25rem, min(${(widthVw / (longest * 0.68)).toFixed(2)}vw, 20vh), ${String(maxRem)}rem)`,
  };
}
