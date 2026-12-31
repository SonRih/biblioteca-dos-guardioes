import { FlowLayer, Particles } from '../../shared/fx/Effects';
import { AURA_STYLES, type AuraGrade, type AuraKind } from './aura-styles';

/** Quanto aparece em cada raridade. */
const GRADES: Record<AuraGrade, { light: number; amount: number; flows: boolean }> = {
  rara: { light: 0.22, amount: 0, flows: false },
  epica: { light: 0.42, amount: 0.45, flows: false },
  lendaria: { light: 0.6, amount: 1, flows: true },
};

/** A caixa do efeito: mais larga que a pessoa, com o chão dele no chão dela. */
const BOX = '-left-[14%] -top-[9%] h-[110%] w-[128%]';

/**
 * O efeito em volta do personagem (ADR-095, ADR-097 e ADR-119): um clarão atrás, luz no chão, o corpo do
 * efeito atrás e na frente da pessoa, e o que voa solto. A rara de coleção leva só um clarão leve; a épica,
 * também poucas partículas; a lendária, tudo (ADR-116).
 */
export function Aura({ kind, grade }: { kind: AuraKind; grade: AuraGrade }) {
  const { glow, floor, flows, particles } = AURA_STYLES[kind];
  const { light, amount, flows: whole } = GRADES[grade];
  const layers = (behind: boolean) =>
    whole &&
    flows
      .filter((flow) => flow.behind === behind)
      .map((flow) => (
        <FlowLayer key={flow.kind} flow={flow} className={behind ? `${BOX} -z-10` : BOX} />
      ));
  return (
    <>
      <span
        className="pointer-events-none absolute inset-x-[2%] top-[8%] -z-10 aspect-square rounded-full"
        style={{
          opacity: light,
          background: `radial-gradient(closest-side, rgb(${glow} / 0.55), rgb(${glow} / 0.2) 56%, transparent)`,
        }}
      />
      <span
        className="pointer-events-none absolute inset-x-[10%] bottom-[-1%] -z-10 h-[11%] rounded-[50%]"
        style={{
          opacity: light,
          background: `radial-gradient(closest-side, rgb(${floor} / 0.8), rgb(${glow} / 0.4) 52%, transparent)`,
        }}
      />
      {layers(true)}
      {layers(false)}
      {amount > 0 && particles.length > 0 && (
        <span className="pointer-events-none absolute -inset-x-[12%] -inset-y-[4%] [mask-image:radial-gradient(closest-side,black_66%,transparent)]">
          {particles.map((item) => (
            <Particles
              key={item.kind}
              kind={item.kind}
              amount={item.amount * amount}
              size={item.size}
            />
          ))}
        </span>
      )}
    </>
  );
}
