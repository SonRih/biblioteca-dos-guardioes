import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { cn } from '../cn';
import { ToastContext, type ToastApi, type ToastInput, type ToastTone } from './toast-context';

interface ToastItem {
  id: number;
  title: string;
  tone: ToastTone;
  description?: string | undefined;
  action?: ToastInput['action'];
}

const DURATION_MS = 6000;
/** Avisos com ação (ex.: "Desfazer") ficam mais tempo para dar tempo de usar. */
const DURATION_WITH_ACTION_MS = 10000;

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
        const item: ToastItem = {
          id,
          title: input.title,
          description: input.description,
          tone: input.tone ?? 'info',
          action: input.action,
        };
        setToasts((current) => [...current, item]);
        timers.current.set(
          id,
          setTimeout(
            () => {
              dismiss(id);
            },
            input.action ? DURATION_WITH_ACTION_MS : DURATION_MS,
          ),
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
              {toast.action && (
                <button
                  type="button"
                  className="mt-2 text-sm font-medium text-accent underline-offset-4 hover:underline"
                  onClick={() => {
                    const action = toast.action;
                    dismiss(toast.id);
                    void action?.onAction();
                  }}
                >
                  {toast.action.label}
                </button>
              )}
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
      <div className="pointer-events-none fixed inset-x-4 bottom-[calc(1rem+var(--dock))] z-50 flex flex-col gap-2 sm:left-auto sm:w-96 [&>*]:pointer-events-auto">
        {renderGroup('assertive')}
        {renderGroup('polite')}
      </div>
    </ToastContext.Provider>
  );
}
