import { useState } from 'react';

import {
  MAX_VERSIONS,
  type CharacterLook,
  type CharacterVersion,
} from '../../domain/characters/look';
import { Button } from '../../shared/ui/Button';
import { Dialog } from '../../shared/ui/Dialog';
import { FormError } from '../../shared/ui/FormError';
import { Input } from '../../shared/ui/Input';
import { Choice } from './Choice';

export interface Saved {
  items: CharacterVersion[];
  busy: boolean;
  error: string | null;
  /** `null` no id guarda um visual novo; com id, troca a aparência do que já existe. */
  onSave: (id: string | null, name: string, look: CharacterLook, done?: () => void) => void;
  onRemove: (id: string) => void;
}

/** Visuais guardados (ADR-096): casual, festa, guerreiro… um toque e o personagem troca. */
export function SavedLooks({
  saved,
  look,
  blocked,
  onUse,
}: {
  saved: Saved;
  look: CharacterLook;
  /** Há uma skin que ainda não é da pessoa: dá para ver, não para guardar. */
  blocked: boolean;
  onUse: (look: CharacterLook) => void;
}) {
  const [name, setName] = useState('');
  const [removing, setRemoving] = useState<CharacterVersion | null>(null);
  const full = saved.items.length >= MAX_VERSIONS;
  return (
    <section aria-label="Meus visuais" className="flex flex-col gap-5">
      <div>
        <h2 className="font-display text-lg">Meus visuais</h2>
        <p className="text-sm text-muted">
          Guarde até oito e troque com um toque. Para sair com ele no app, use Salvar no alto.
        </p>
      </div>
      <FormError message={saved.error} />
      {full ? (
        <p className="text-sm text-muted">
          Os oito lugares estão ocupados. Atualize ou apague um para guardar outro.
        </p>
      ) : (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            const clean = name.trim();
            if (!clean) return;
            saved.onSave(null, clean, look, () => {
              setName('');
            });
          }}
        >
          <label className="flex min-w-40 flex-1 flex-col gap-1 text-sm">
            <span className="text-muted">Nome do visual</span>
            <Input
              value={name}
              maxLength={24}
              placeholder="Casual, festa, guerreiro…"
              onChange={(event) => {
                setName(event.target.value);
              }}
            />
          </label>
          <Button type="submit" loading={saved.busy} disabled={blocked || name.trim() === ''}>
            Guardar este
          </Button>
        </form>
      )}
      {saved.items.length > 0 && (
        <ul
          aria-label="Visuais guardados"
          className="grid grid-cols-[repeat(auto-fill,minmax(8rem,1fr))] gap-3"
        >
          {saved.items.map((item) => {
            const same = JSON.stringify(item.look) === JSON.stringify(look);
            return (
              <li key={item.id} className="flex flex-col gap-1">
                <Choice
                  label={item.name}
                  look={item.look}
                  zoom="corpo"
                  selected={same}
                  onSelect={() => {
                    onUse(item.look);
                  }}
                />
                <div className="flex justify-between">
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Atualizar ${item.name} com o visual atual`}
                    disabled={same || blocked || saved.busy}
                    onClick={() => {
                      saved.onSave(item.id, item.name, look);
                    }}
                  >
                    Atualizar
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Apagar ${item.name}`}
                    disabled={saved.busy}
                    onClick={() => {
                      setRemoving(item);
                    }}
                  >
                    Apagar
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <Dialog
        open={removing !== null}
        title={`Apagar ${removing?.name ?? ''}?`}
        description="Só o visual guardado some; o personagem que você está usando continua igual."
        onClose={() => {
          setRemoving(null);
        }}
      >
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            variant="ghost"
            onClick={() => {
              setRemoving(null);
            }}
          >
            Manter
          </Button>
          <Button
            onClick={() => {
              if (removing) saved.onRemove(removing.id);
              setRemoving(null);
            }}
          >
            Apagar
          </Button>
        </div>
      </Dialog>
    </section>
  );
}
