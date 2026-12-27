import { useId, useState } from 'react';

import {
  familyUnknownLabel,
  groupPlatforms,
  otherPlatform,
  type PlatformGroup,
} from '../../../domain/library/platforms';
import type { Platform } from '../../../domain/library/types';
import { cn } from '../../../shared/cn';
import { Button } from '../../../shared/ui/Button';
import { useCreateCustomPlatform, usePlatforms } from '../library-queries';

interface PlatformPickerProps {
  label: string;
  selected: string[];
  onChange: (selected: string[]) => void;
}

function Chip({
  pressed,
  children,
  onClick,
}: {
  pressed: boolean;
  children: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        'rounded-full border px-3 py-1 text-sm transition-colors',
        pressed
          ? 'border-accent bg-accent/15 text-accent'
          : 'border-border-strong text-muted hover:text-text',
      )}
    >
      {children}
    </button>
  );
}

function GroupSection({
  group,
  selected,
  toggle,
}: {
  group: PlatformGroup;
  selected: string[];
  toggle: (id: string) => void;
}) {
  const contentId = useId();
  const chosen =
    group.options.filter((option) => selected.includes(option.id)).length +
    (group.family && selected.includes(group.family.id) ? 1 : 0);
  const [open, setOpen] = useState(chosen > 0 || group.key === 'pc' || group.key === 'custom');
  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={contentId}
        onClick={() => {
          setOpen((value) => !value);
        }}
        className="flex w-fit items-center gap-2 text-sm text-muted hover:text-text"
      >
        <span aria-hidden="true">{open ? '▾' : '▸'}</span>
        <span>{group.label}</span>
        {chosen > 0 && <span className="text-accent">({String(chosen)})</span>}
      </button>
      <div id={contentId} hidden={!open} className="flex flex-wrap gap-2">
        {group.family && (
          <Chip
            pressed={selected.includes(group.family.id)}
            onClick={() => {
              if (group.family) {
                toggle(group.family.id);
              }
            }}
          >
            {familyUnknownLabel(group.family)}
          </Chip>
        )}
        {group.options.map((option) => (
          <Chip
            key={option.id}
            pressed={selected.includes(option.id)}
            onClick={() => {
              toggle(option.id);
            }}
          >
            {option.name}
          </Chip>
        ))}
      </div>
    </div>
  );
}

/**
 * Escolha de plataformas (Fase 13B, ADR-067): PC (lojas e sistemas), PlayStation, Xbox e Nintendo
 * por console, "não sei qual" para só a família, as plataformas do próprio usuário e "Outra
 * plataforma" com nome livre, que cria e já seleciona.
 */
export function PlatformPicker({ label, selected, onChange }: PlatformPickerProps) {
  const labelId = useId();
  const platforms = usePlatforms();
  const create = useCreateCustomPlatform();
  const [name, setName] = useState('');

  const all: Platform[] = platforms.data ?? [];
  const groups = groupPlatforms(all);
  const other = otherPlatform(all);
  const grouped = new Set(
    groups.flatMap((group) => [
      ...(group.family ? [group.family.id] : []),
      ...group.options.map((o) => o.id),
    ]),
  );
  // Marcada antes desta tela (ex.: a raiz "Outra" ou uma loja sem grupo): continua visível.
  const orphans = all.filter(
    (platform) => selected.includes(platform.id) && !grouped.has(platform.id),
  );

  const toggle = (id: string) => {
    onChange(selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id]);
  };

  const createAndSelect = () => {
    const clean = name.trim();
    if (clean === '' || create.isPending) {
      return;
    }
    create.mutate(clean, {
      onSuccess: (id) => {
        if (!selected.includes(id)) {
          onChange([...selected, id]);
        }
        setName('');
      },
    });
  };

  return (
    <div className="flex flex-col gap-3">
      <p id={labelId} className="text-sm font-medium">
        {label}
      </p>
      <div role="group" aria-labelledby={labelId} className="flex flex-col gap-3">
        {groups.map((group) => (
          <GroupSection key={group.key} group={group} selected={selected} toggle={toggle} />
        ))}
        {orphans.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {orphans.map((platform) => (
              <Chip
                key={platform.id}
                pressed
                onClick={() => {
                  toggle(platform.id);
                }}
              >
                {platform.name}
              </Chip>
            ))}
          </div>
        )}
      </div>
      {other && (
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${labelId}-nova`} className="text-sm text-muted">
            Outra plataforma
          </label>
          <div className="flex flex-wrap gap-2">
            <input
              id={`${labelId}-nova`}
              value={name}
              maxLength={80}
              placeholder="Ex.: Mega Drive"
              onChange={(event) => {
                setName(event.target.value);
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  createAndSelect();
                }
              }}
              className="min-h-10 min-w-40 flex-1 rounded-md border border-border-strong bg-surface px-3 text-sm"
            />
            <Button
              type="button"
              variant="secondary"
              disabled={name.trim() === '' || create.isPending}
              onClick={createAndSelect}
            >
              Adicionar plataforma
            </Button>
          </div>
          <p className="text-xs text-muted">
            Fica só na sua conta e passa a aparecer nas suas escolhas.
          </p>
        </div>
      )}
    </div>
  );
}
