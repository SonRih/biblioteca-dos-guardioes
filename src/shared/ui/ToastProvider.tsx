import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { cn } from '../cn';
import { ToastContext, type ToastApi, type ToastInput, type ToastTone } from './toast-context';

interface ToastItem extends Required<Omit<ToastInput, 'description'>> {
  id: number;
  description?: string | undefined;
}

const DURATION_MS = 6000;

const TONES: Record<ToastTone, string> = {
  success: 'border-success/50',
  error: 'border-danger/60',
  info: 'border-accent/50',
};

/**
 * Avisos efêmeros. Ficam numa região aria-live (erros como "assertive"), não
 * roubam o foco e podem ser fechados pelo teclado.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
    const timer = timers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timers.current.delete(id);
    }
  }, []);

  const api = useMemo<ToastApi>(
    () => ({
      show(input) {
        const id = nextId.current++;
        setToasts((current) => [
          ...current,
          { id, title: input.title, description: input.description, tone: input.tone ?? 'info' },
        ]);
        timers.current.set(
          id,
          setTimeout(() => {
            dismiss(id);
          }, DURATION_MS),
        );
      },
    }),
    [dismiss],
  );

  useEffect(() => {
    const pending = timers.current;
    return () => {
      pending.forEach((timer) => {
        clearTimeout(timer);
      });
    };
  }, []);

  const renderGroup = (tone: 'assertive' | 'polite') => (
    <div aria-live={tone} className="flex flex-col gap-2">
      {toasts
        .filter((toast) => (toast.tone === 'error') === (tone === 'assertive'))
        .map((toast) => (
          <div
            key={toast.id}
            role={toast.tone === 'error' ? 'alert' : 'status'}
            className={cn(
              'flex items-start gap-3 rounded-lg border bg-surface-raised p-4 shadow-xl shadow-black/40',
              TONES[toast.tone],
            )}
          >
            <div className="flex-1">
              <p className="font-medium">{toast.title}</p>
              {toast.description && <p className="mt-1 text-sm text-muted">{toast.description}</p>}
            </div>
            <button
              type="button"
              onClick={() => {
                dismiss(toast.id);
              }}
              className="rounded px-1 text-muted hover:text-text"
              aria-label="Fechar aviso"
            >
              ×
            </button>
          </div>
        ))}
    </div>
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex flex-col gap-2 sm:left-auto sm:w-96 [&>*]:pointer-events-auto">
        {renderGroup('assertive')}
        {renderGroup('polite')}
      </div>
    </ToastContext.Provider>
  );
}
