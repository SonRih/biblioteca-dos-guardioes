import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';

import {
  clampCrop,
  cropArea,
  CROP_ZOOM_MAX,
  CROP_ZOOM_MIN,
  displayScale,
  INITIAL_CROP,
  zoomTo,
  type CropArea,
  type CropState,
} from '../../domain/account/avatar-crop';
import { Button } from '../../shared/ui/Button';
import { Dialog } from '../../shared/ui/Dialog';

/** Lado da prévia, em px. */
const VIEW = 256;
/** Passo do teclado, em px da prévia. */
const KEY_STEP = 12;

interface AvatarCropDialogProps {
  /** Arquivo escolhido; `null` fecha a janela. */
  file: File | null;
  busy: boolean;
  onCancel: () => void;
  /** Recebe a região escolhida; quem chama recorta no canvas e envia só a imagem final. */
  onConfirm: (area: CropArea) => void;
}

/**
 * Janela de recorte da foto (Fase 13A): zoom, arrastar para enquadrar e prévia redonda, como
 * no WhatsApp. Funciona com mouse, toque (arrastar e pinça) e teclado (setas para mover,
 * `+`/`-` para o zoom); o controle deslizante também ajusta o zoom. Nada sobe daqui: o
 * recorte em si acontece no canvas de quem chama.
 */
export function AvatarCropDialog({ file, busy, onCancel, onConfirm }: AvatarCropDialogProps) {
  // Cada foto escolhida monta um recorte novo: zoom e posição recomeçam do centro.
  return file ? (
    <CropDialogBody
      key={`${file.name}-${String(file.size)}-${String(file.lastModified)}`}
      file={file}
      busy={busy}
      onCancel={onCancel}
      onConfirm={onConfirm}
    />
  ) : null;
}

function CropDialogBody({
  file,
  busy,
  onCancel,
  onConfirm,
}: AvatarCropDialogProps & { file: File }) {
  const [url] = useState(() => URL.createObjectURL(file));
  const [natural, setNatural] = useState<{ width: number; height: number } | null>(null);
  const [crop, setCrop] = useState<CropState>(INITIAL_CROP);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const lastDistance = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [url]);

  const update = (next: (current: CropState) => CropState) => {
    setCrop((current) => (natural ? clampCrop(next(current), natural, VIEW) : current));
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    lastDistance.current = null;
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const previous = pointers.current.get(event.pointerId);
    if (!previous || !natural) {
      return;
    }
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const active = [...pointers.current.values()];
    const [first, second] = active;
    if (first && second) {
      // Pinça: a razão entre as distâncias dos dedos vira zoom.
      const distance = Math.hypot(first.x - second.x, first.y - second.y);
      const before = lastDistance.current;
      lastDistance.current = distance;
      if (before && before > 0) {
        update((current) => zoomTo(current, current.zoom * (distance / before), natural, VIEW));
      }
      return;
    }
    const dx = event.clientX - previous.x;
    const dy = event.clientY - previous.y;
    update((current) => ({
      ...current,
      offsetX: current.offsetX + dx,
      offsetY: current.offsetY + dy,
    }));
  };

  const onPointerEnd = (event: PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId);
    lastDistance.current = null;
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!natural) {
      return;
    }
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-KEY_STEP, 0],
      ArrowRight: [KEY_STEP, 0],
      ArrowUp: [0, -KEY_STEP],
      ArrowDown: [0, KEY_STEP],
    };
    const move = moves[event.key];
    if (move) {
      event.preventDefault();
      update((current) => ({
        ...current,
        offsetX: current.offsetX + move[0],
        offsetY: current.offsetY + move[1],
      }));
    } else if (event.key === '+' || event.key === '=') {
      event.preventDefault();
      update((current) => zoomTo(current, current.zoom + 0.25, natural, VIEW));
    } else if (event.key === '-') {
      event.preventDefault();
      update((current) => zoomTo(current, current.zoom - 0.25, natural, VIEW));
    }
  };

  const scale = natural ? displayScale(natural, VIEW, crop.zoom) : 1;
  const width = natural ? natural.width * scale : VIEW;
  const height = natural ? natural.height * scale : VIEW;

  return (
    <Dialog
      open
      onClose={onCancel}
      title="Ajustar a foto"
      description="Arraste para enquadrar e use o zoom. A prévia redonda é como a foto aparece."
    >
      <div className="flex flex-col items-center gap-4">
        <div
          role="group"
          tabIndex={0}
          aria-label="Enquadramento da foto. Use as setas para mover e mais ou menos para o zoom."
          data-testid="crop-area"
          className="relative size-64 cursor-grab touch-none overflow-hidden rounded-full border-2 border-accent bg-surface-raised active:cursor-grabbing"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
          onKeyDown={onKeyDown}
        >
          {url && (
            <img
              src={url}
              alt=""
              draggable={false}
              className="pointer-events-none absolute max-w-none select-none"
              style={{
                width,
                height,
                left: VIEW / 2 + crop.offsetX - width / 2,
                top: VIEW / 2 + crop.offsetY - height / 2,
              }}
              onLoad={(event) => {
                const { naturalWidth, naturalHeight } = event.currentTarget;
                if (naturalWidth > 0 && naturalHeight > 0) {
                  setNatural({ width: naturalWidth, height: naturalHeight });
                }
              }}
            />
          )}
        </div>
        <label className="flex w-full max-w-64 flex-col gap-1 text-sm">
          Zoom
          <input
            type="range"
            min={CROP_ZOOM_MIN}
            max={CROP_ZOOM_MAX}
            step={0.05}
            value={crop.zoom}
            disabled={!natural}
            onChange={(event) => {
              const next = Number(event.target.value);
              update((current) => (natural ? zoomTo(current, next, natural, VIEW) : current));
            }}
          />
        </label>
        <div className="flex w-full justify-end gap-3">
          <Button variant="ghost" onClick={onCancel} disabled={busy}>
            Cancelar
          </Button>
          <Button
            loading={busy}
            disabled={!natural}
            onClick={() => {
              if (natural) {
                onConfirm(cropArea(crop, natural, VIEW));
              }
            }}
          >
            Usar esta foto
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
