import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

import { cn } from '../cn';

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
  /** Tela inteira, sem moldura: o título fica só para leitores de tela. */
  stage?: boolean;
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Diálogo modal acessível: role="dialog" + aria-modal, nomeado pelo título,
 * foco no primeiro controle, Tab preso dentro, Esc fecha, foco volta a quem abriu.
 */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  className,
  stage = false,
}: DialogProps) {
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) {
      return undefined;
    }
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const focusables = () =>
      Array.from(panel.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);
    (focusables()[0] ?? panel.current)?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab') {
        return;
      }
      const items = focusables();
      const first = items[0];
      const last = items[items.length - 1];
      if (!first || !last) {
        return;
      }
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      opener?.focus();
    };
  }, [open]);

  if (!open) {
    return null;
  }

  return createPortal(
    <div
      className={cn(
        'fade-in fixed inset-0 z-40 flex items-end justify-center sm:items-center',
        stage ? 'bg-[#07070c]' : 'bg-black/70 p-4',
      )}
    >
      <div
        aria-hidden="true"
        className="absolute inset-0"
        onClick={() => {
          onClose();
        }}
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        aria-describedby={description ? `${id}-desc` : undefined}
        tabIndex={-1}
        className={cn(
          stage && 'relative h-dvh w-full overflow-y-auto',
          !stage &&
            'pop-in relative max-h-[90dvh] w-full overflow-y-auto rounded-xl border border-border-strong bg-surface p-6 shadow-2xl shadow-black/60',
          // Largura padrão só quando quem abre não escolheu outra (duas max-w juntas: vence a do CSS).
          !stage && !className?.includes('max-w-') && 'max-w-md',
          className,
        )}
      >
        <div
          className={
            stage ? 'absolute top-4 right-4 z-10' : 'mb-4 flex items-start justify-between gap-4'
          }
        >
          <div>
            <h2 id={`${id}-title`} className={stage ? 'sr-only' : 'font-display text-xl'}>
              {title}
            </h2>
            {description && (
              <p id={`${id}-desc`} className="mt-1 text-sm text-muted">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className={cn(
              'rounded px-2 text-xl leading-none text-muted hover:text-text',
              stage && 'grid size-11 place-items-center bg-black/40 text-2xl',
            )}
            aria-label="Fechar"
          >
            ×
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}
