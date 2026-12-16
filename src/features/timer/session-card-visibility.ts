import { useCallback, useEffect, useSyncExternalStore } from 'react';
import type { RefObject } from 'react';

/**
 * O cartão "Sessão atual" do Início está na tela? (Fase 11.1A) Estado de UI
 * apenas: o widget flutuante some enquanto o cartão está visível e aparece
 * quando ele sai da vista. Sem `IntersectionObserver` (testes, navegadores
 * muito antigos), considera o cartão visível: nada muda no comportamento.
 */
let visible = false;
const listeners = new Set<() => void>();

function setVisible(next: boolean) {
  if (visible !== next) {
    visible = next;
    listeners.forEach((listener) => {
      listener();
    });
  }
}

export function useSessionCardVisible(): boolean {
  return useSyncExternalStore(
    useCallback((listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    }, []),
    () => visible,
    () => false,
  );
}

/** Liga o elemento do cartão ao observador; ao sair da tela, o cartão deixa de contar como visível. */
export function useReportSessionCardVisibility(ref: RefObject<Element | null>, active: boolean) {
  useEffect(() => {
    const element = ref.current;
    if (!active || !element) {
      return;
    }
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return () => {
        setVisible(false);
      };
    }
    const observer = new IntersectionObserver((entries) => {
      const last = entries[entries.length - 1];
      if (last) {
        setVisible(last.isIntersecting);
      }
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      setVisible(false);
    };
  }, [ref, active]);
}
