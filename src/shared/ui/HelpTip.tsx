import { useId, useState, type ReactNode } from 'react';

interface HelpTipProps {
  /** O que o "?" explica, em poucas palavras (nome acessível do botão). */
  label: string;
  children: ReactNode;
}

/**
 * "?" curto ao lado de um ponto que hoje exige leitura longa (Fase 13E). Abre uma dica logo
 * abaixo, sem sair da tela; o botão tem nome acessível e a dica fica ligada a ele.
 */
export function HelpTip({ label, children }: HelpTipProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <span className="inline-flex flex-col items-start gap-1 align-middle">
      <button
        type="button"
        aria-label={`Ajuda: ${label}`}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => {
          setOpen((value) => !value);
        }}
        className="inline-flex size-5 items-center justify-center rounded-full border border-border-strong text-xs text-muted hover:text-text"
      >
        ?
      </button>
      {open && (
        <span
          id={id}
          role="note"
          className="max-w-prose rounded-lg border border-border bg-surface p-3 text-sm text-muted"
        >
          {children}
        </span>
      )}
    </span>
  );
}
