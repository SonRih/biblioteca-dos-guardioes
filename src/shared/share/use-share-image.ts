import { useState, type RefObject } from 'react';

import { useToast } from '../ui/toast-context';

const toBlob = (canvas: HTMLCanvasElement) =>
  new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, 'image/png');
  });

function canShareFiles(): boolean {
  return (
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [new File([''], 'cartao.png', { type: 'image/png' })] })
  );
}

/**
 * Baixar ou compartilhar o que está num canvas. A imagem nasce no aparelho e só sai dele quando a pessoa
 * pede; `shareable` diz se o navegador tem a janela de compartilhar do sistema.
 */
export function useShareImage(view: RefObject<HTMLCanvasElement | null>, name: string) {
  const toast = useToast();
  const [shareable] = useState(canShareFiles);
  const save = async (share: boolean) => {
    const failed = () => {
      toast.show({
        tone: 'error',
        title: 'Não foi possível gerar a imagem.',
        description: 'Tente de novo ou tire um print do cartão.',
      });
    };
    try {
      const blob = view.current ? await toBlob(view.current) : null;
      if (!blob) {
        failed();
        return;
      }
      if (share) {
        await navigator.share({ files: [new File([blob], name, { type: 'image/png' })] });
        return;
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = name;
      link.click();
      window.setTimeout(() => {
        URL.revokeObjectURL(url);
      }, 10_000);
    } catch (error) {
      // Fechar a janela de compartilhar não é erro.
      if (!(error instanceof DOMException && error.name === 'AbortError')) failed();
    }
  };
  return { shareable, save };
}
