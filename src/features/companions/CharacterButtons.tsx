import { useState } from 'react';

import type { Companion } from '../../domain/companions/types';
import { Button } from '../../shared/ui/Button';
import { useAccount } from '../account/account-queries';
import { CharacterDialog } from '../characters/CharacterDialog';
import { CharacterFigure } from '../characters/CharacterFigure';
import { heroLook } from './figures';
import {
  companionErrorMessage,
  useCompanionActions,
  useCompanions,
  useMyLook,
} from './use-companions';

/** Abre o criador para o herói. */
export function HeroCharacterButton({ hero }: { hero: Companion }) {
  const list = useCompanions();
  const { setLook } = useCompanionActions();
  const [open, setOpen] = useState(false);
  const close = () => {
    setLook.reset();
    setOpen(false);
  };
  return (
    <>
      <Button
        size="sm"
        variant="secondary"
        onClick={() => {
          setOpen(true);
        }}
      >
        Personalizar {hero.name}
      </Button>
      <CharacterDialog
        open={open}
        title={`Personagem de ${hero.name}`}
        initial={heroLook(hero, list.data ?? [])}
        canReset={hero.look !== null}
        saving={setLook.isPending}
        error={setLook.isError ? companionErrorMessage(setLook.error) : null}
        onClose={close}
        onSave={(look) => {
          setLook.mutate({ companionId: hero.id, look }, { onSuccess: close });
        }}
      />
    </>
  );
}

/** O personagem do próprio jogador: um retrato pequeno que abre o criador. */
export function MyCharacterButton() {
  const look = useMyLook();
  const saved = useAccount().data?.settings.look ?? null;
  const { setLook } = useCompanionActions();
  const [open, setOpen] = useState(false);
  const close = () => {
    setLook.reset();
    setOpen(false);
  };
  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
        }}
        className="group flex items-center gap-3 rounded-2xl border border-accent/40 bg-accent/10 pr-4 text-left hover:border-accent"
      >
        <span className="relative block size-16 overflow-hidden rounded-l-2xl">
          <CharacterFigure
            look={look}
            scale={0.5}
            className="absolute -top-[26%] left-1/2 w-[155%] max-w-none -translate-x-1/2"
          />
        </span>
        <span className="flex flex-col">
          <span className="font-display">Meu personagem</span>
          <span className="text-sm text-accent group-hover:underline">Personalizar</span>
        </span>
      </button>
      <CharacterDialog
        open={open}
        title="Meu personagem"
        initial={look}
        canReset={saved !== null}
        saving={setLook.isPending}
        error={setLook.isError ? companionErrorMessage(setLook.error) : null}
        onClose={close}
        onSave={(next) => {
          setLook.mutate({ companionId: null, look: next }, { onSuccess: close });
        }}
      />
    </>
  );
}
