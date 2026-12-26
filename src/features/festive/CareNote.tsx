import { useState } from 'react';

import { campaignOf } from '../../domain/festive/campaign';
import { Button } from '../../shared/ui/Button';
import { useToday } from './use-festive';

const KEY = 'bdg:acolhimento-fechado';
const LINK =
  'inline-flex h-11 items-center justify-center rounded-lg border border-[#e9c94f]/60 px-4 font-semibold hover:border-[#e9c94f]';

function closedYear(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

/**
 * Setembro Amarelo (ADR-108): uma mensagem de acolhimento e com quem falar, no Início, durante o mês.
 * Sem missão, prêmio, contagem ou enfeite. Quem fecha só volta a ver no ano seguinte. Contatos
 * conferidos no site do CVV em 26/12/2026.
 */
export function CareNote() {
  const today = useToday();
  const year = today.slice(0, 4);
  const [closed, setClosed] = useState(closedYear);
  if (campaignOf(today) !== 'setembro-amarelo' || closed === year) return null;
  return (
    <section
      aria-labelledby="titulo-acolhimento"
      className="flex flex-col gap-4 rounded-2xl border border-[#e9c94f]/50 bg-surface/90 p-5 sm:p-6"
    >
      <div className="flex max-w-3xl flex-col gap-2">
        <h2 id="titulo-acolhimento" className="font-display text-xl">
          Setembro Amarelo
        </h2>
        <p>
          Se os dias andam pesados, você não precisa passar por eles sem companhia. Conte para
          alguém em quem você confia. O CVV também escuta, de graça, a qualquer hora do dia ou da
          noite.
        </p>
        <p className="text-sm">Em uma emergência, ligue 192 (SAMU).</p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <a href="tel:188" className={LINK}>
          Ligar para o CVV: 188
        </a>
        <a href="https://cvv.org.br/chat" target="_blank" rel="noreferrer" className={LINK}>
          Conversar por chat
        </a>
        <Button
          variant="ghost"
          onClick={() => {
            try {
              localStorage.setItem(KEY, year);
            } catch {
              // Sem armazenamento, fecha só nesta visita.
            }
            setClosed(year);
          }}
        >
          Fechar
        </Button>
      </div>
    </section>
  );
}
