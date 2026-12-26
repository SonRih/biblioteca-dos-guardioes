import { Link } from 'react-router';

import { useLab } from './use-lab';

/** Faixa fina no topo da conta de testes: impossível confundir com a conta de verdade. */
export function LabBadge() {
  const lab = useLab().data;
  if (!lab) return null;
  return (
    <aside
      aria-label="Conta de testes"
      className="border-b border-[#29f0d0]/40 bg-[#0d2a2a] text-sm text-[#a9fff0]"
    >
      <div className="mx-auto w-full px-4 sm:px-6 lg:w-[84%] lg:px-0 flex flex-wrap items-center justify-between gap-x-4 py-1.5">
        <span>
          Conta de testes
          {lab.today && `, eventos em ${lab.today.split('-').reverse().join('/')}`}
        </span>
        <Link to="/laboratorio" className="py-1 font-medium underline underline-offset-4">
          Laboratório
        </Link>
      </div>
    </aside>
  );
}
