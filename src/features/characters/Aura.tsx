import { Particles } from '../../shared/fx/Effects';
import { AURA_STYLES, type AuraKind } from './aura-styles';

/** Quanto da luz e das partículas aparece em cada raridade. */
const GRADES = {
  rara: { light: 0.32, amount: 0 },
  epica: { light: 0.6, amount: 0.45 },
  lendaria: { light: 1, amount: 1 },
} as const;

/**
 * O efeito em volta do personagem (ADR-095 e ADR-097): um clarão atrás, luz no chão e as partículas,
 * atrás ou na frente, sumindo nas bordas. A rara de coleção leva só um clarão leve na cor da coleção; a
 * épica, também poucas partículas; a lendária, tudo (ADR-116).
 */
export function Aura({
  kind,
  grade = 'lendaria',
}: {
  kind: AuraKind;
  grade?: keyof typeof GRADES;
}) {
  const { glow, floor, strength: full = 1, particles: all } = AURA_STYLES[kind];
  const { light, amount } = GRADES[grade];
  const strength = full * light;
  const particles =
    amount === 0 ? [] : all.map((item) => ({ ...item, amount: item.amount * amount }));
  const layer = (behind: boolean) => {
    const shown = particles.filter((item) => (item.behind ?? false) === behind);
    return (
      shown.length > 0 && (
        <span
          className={`pointer-events-none absolute -inset-x-[16%] -inset-y-[6%] [mask-image:radial-gradient(closest-side,black_66%,transparent)]${behind ? ' -z-10' : ''}`}
        >
          {shown.map((item) => (
            <Particles key={item.kind} kind={item.kind} amount={item.amount} size={item.size} />
          ))}
        </span>
      )
    );
  };
  return (
    <>
      <span
        className="pointer-events-none absolute inset-x-[2%] top-[4%] -z-10 aspect-square rounded-full"
        style={{
          opacity: strength,
          background: `radial-gradient(closest-side, rgb(${glow} / 0.62), rgb(${glow} / 0.24) 58%, transparent)`,
        }}
      />
      <span
        className="pointer-events-none absolute inset-x-[4%] bottom-[-4%] -z-10 h-[17%] rounded-[50%]"
        style={{
          opacity: strength,
          background: `radial-gradient(closest-side, rgb(${floor} / 0.95), rgb(${glow} / 0.5) 52%, transparent)`,
        }}
      />
      {layer(true)}
      {layer(false)}
    </>
  );
}
