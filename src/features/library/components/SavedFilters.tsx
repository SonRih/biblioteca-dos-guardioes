import { useId, useState } from 'react';

import {
  filterQuery,
  parseSavedFilters,
  SAVED_FILTER_NAME_MAX,
  withFilter,
  type SavedFilter,
} from '../../../domain/library/saved-filters';
import { cn } from '../../../shared/cn';
import { Button } from '../../../shared/ui/Button';
import { Input } from '../../../shared/ui/Input';
import { useCurrentUserId } from '../../account/account-queries';

const storageKey = (userId: string) => `bdg.libraryFilters.${userId}`;

function read(userId: string): SavedFilter[] {
  try {
    return parseSavedFilters(localStorage.getItem(storageKey(userId)));
  } catch {
    return [];
  }
}

/**
 * Filtros salvos da Biblioteca (24/12): "RPG na fila" a um clique. Ficam neste aparelho, por
 * usuário, como a densidade do Zerados: são atalho de tela, não dado da jornada.
 */
export function SavedFilters({
  params,
  hasFilters,
  onApply,
}: {
  params: URLSearchParams;
  hasFilters: boolean;
  onApply: (query: string) => void;
}) {
  const userId = useCurrentUserId();
  const inputId = useId();
  const [saved, setSaved] = useState(() => read(userId));
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState('');
  const current = filterQuery(params);
  const known = saved.some((item) => item.query === current);

  const store = (next: SavedFilter[]) => {
    setSaved(next);
    try {
      localStorage.setItem(storageKey(userId), JSON.stringify(next));
    } catch {
      // Sem armazenamento: vale só até recarregar.
    }
  };

  if (saved.length === 0 && !hasFilters) {
    return null;
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      {saved.length > 0 && (
        <ul aria-label="Filtros salvos" className="flex flex-wrap gap-2">
          {saved.map((item) => (
            <li
              key={item.name}
              className={cn(
                'flex items-center rounded-full border text-sm',
                item.query === current ? 'border-accent bg-accent/15' : 'border-border-strong',
              )}
            >
              <button
                type="button"
                aria-pressed={item.query === current}
                className="rounded-l-full py-1 pl-3 pr-1 hover:text-accent"
                onClick={() => {
                  onApply(item.query);
                }}
              >
                {item.name}
              </button>
              <button
                type="button"
                aria-label={`Apagar o filtro ${item.name}`}
                className="rounded-r-full py-1 pl-1 pr-3 text-muted hover:text-danger"
                onClick={() => {
                  store(saved.filter((other) => other.name !== item.name));
                }}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      {hasFilters && !known && !naming && (
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            setNaming(true);
          }}
        >
          Salvar este filtro
        </Button>
      )}
      {naming && (
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (!name.trim()) return;
            store(withFilter(saved, { name: name.trim(), query: current }));
            setName('');
            setNaming(false);
          }}
        >
          <label htmlFor={inputId} className="text-sm text-muted">
            Nome do filtro
          </label>
          <Input
            id={inputId}
            autoFocus
            value={name}
            maxLength={SAVED_FILTER_NAME_MAX}
            placeholder="RPG na fila"
            className="h-9 w-48"
            onChange={(event) => {
              setName(event.target.value);
            }}
          />
          <Button size="sm" type="submit" disabled={!name.trim()}>
            Salvar
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setNaming(false);
            }}
          >
            Cancelar
          </Button>
        </form>
      )}
    </div>
  );
}
