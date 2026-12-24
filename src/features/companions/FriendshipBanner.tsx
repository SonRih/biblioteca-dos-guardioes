import type { CSSProperties } from 'react';

import { PARTNERSHIP_TIERS, partnershipLevel } from '../../domain/companions/partnership';

/**
 * Banner da amizade (pedido do dono, 23/12): o fundo do herói em destaque evolui com o nível de
 * parceria — de uma luz discreta (Conhecido) até a aurora dourada (Irmão de jornada). Arte em CSS,
 * provisória até as artes geradas (docs/design/prompts-arte.md, "Banner da amizade por nível").
 */
const ART: CSSProperties[] = [
  // Sem nível ainda.
  { background: 'linear-gradient(120deg, #18181c 0%, #232328 60%, #18181c 100%)' },
  // Conhecido: a luz da tela no sofá.
  {
    background:
      'radial-gradient(ellipse 45% 90% at 85% 60%, rgb(240 166 58 / 0.28), transparent 70%), linear-gradient(120deg, #141417, #1c1c21)',
  },
  // Companheiro: fogueira.
  {
    background:
      'radial-gradient(ellipse 30% 70% at 82% 100%, rgb(255 150 50 / 0.55), transparent 70%), radial-gradient(ellipse 60% 90% at 80% 110%, rgb(197 138 92 / 0.3), transparent 75%), linear-gradient(180deg, #0f0f14, #19140f)',
  },
  // Parceiro de batalha: brasas e bronze.
  {
    background:
      'radial-gradient(circle at 70% 30%, rgb(255 190 110 / 0.35) 0 1px, transparent 2px) 0 0 / 38px 38px, radial-gradient(ellipse 70% 100% at 80% 100%, rgb(197 138 92 / 0.5), transparent 70%), linear-gradient(160deg, #1a120c, #0d0d10 70%)',
  },
  // Aliado lendário: céu prata e ouro.
  {
    background:
      'radial-gradient(ellipse 60% 120% at 85% 0%, rgb(233 196 106 / 0.45), transparent 70%), radial-gradient(ellipse 50% 100% at 60% 0%, rgb(201 204 211 / 0.3), transparent 70%), linear-gradient(180deg, #14161c, #0c0c0e)',
  },
  // Irmão de jornada: aurora dourada e estrelas.
  {
    background:
      'radial-gradient(circle, rgb(255 255 255 / 0.5) 0 1px, transparent 1.5px) 0 0 / 46px 46px, radial-gradient(ellipse 80% 100% at 70% 0%, rgb(233 196 106 / 0.55), transparent 65%), radial-gradient(ellipse 50% 90% at 95% 10%, rgb(134 199 154 / 0.35), transparent 70%), linear-gradient(180deg, #0b0d14, #0c0c0e)',
  },
];

function friendshipTierIndex(games: number): number {
  const tier = partnershipLevel(games).tier;
  return tier ? PARTNERSHIP_TIERS.findIndex((item) => item.label === tier.label) + 1 : 0;
}

export function FriendshipBanner({ games }: { games: number }) {
  const index = friendshipTierIndex(games);
  return (
    <div
      aria-hidden="true"
      data-amizade={index}
      className="pointer-events-none absolute inset-0"
      style={ART[index] ?? ART[0]}
    >
      <div className="absolute inset-0 bg-gradient-to-r from-background/85 via-background/40 to-transparent" />
    </div>
  );
}
