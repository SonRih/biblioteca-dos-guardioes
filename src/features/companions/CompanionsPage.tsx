import { useState } from 'react';
import { Link } from 'react-router';

import { companionKey, companionLabel } from '../../domain/companions/types';
import { formatLocalDate } from '../../shared/format';
import { Button } from '../../shared/ui/Button';
import { EmptyState } from '../../shared/ui/EmptyState';
import { Input } from '../../shared/ui/Input';
import { QueryBlock } from '../stats/parts';
import { CompanionAvatar } from './CompanionAvatar';
import { HeroDialog } from './HeroDialog';
import { useCompanions } from './use-companions';

/**
 * Salão dos Heróis (Fase 14.2A, ADR-071): quem joga com você, cadastrado uma vez. Cada companheiro
 * mostra quantos jogos você zerou com ele e abre a lista. Privado: só você vê.
 */
export function CompanionsPage() {
  const list = useCompanions();
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);
  return (
    <section aria-labelledby="titulo-salao" className="flex flex-col gap-5">
      <header className="flex flex-col gap-2">
        <h1 id="titulo-salao" className="font-display text-3xl">
          Salão dos Heróis
        </h1>
        <p className="text-muted">
          Quem joga com você, mesmo quem não usa o app. Cadastre uma vez e escolha ao registrar uma
          conclusão. Só você vê esta lista.
        </p>
      </header>
      <div>
        <Button
          onClick={() => {
            setCreating(true);
          }}
        >
          Novo herói
        </Button>
      </div>
      <HeroDialog
        open={creating}
        companion={null}
        onClose={() => {
          setCreating(false);
        }}
      />
      <QueryBlock query={list} label="os companheiros">
        {(companions) => {
          const key = companionKey(search);
          const shown = companions.filter(
            (item) =>
              key === '' ||
              companionKey(item.name).includes(key) ||
              companionKey(item.nickname ?? '').includes(key),
          );
          if (companions.length === 0) {
            return (
              <EmptyState
                title="Nenhum companheiro ainda"
                description="Cadastre quem joga com você em “Novo herói”, ou registre uma conclusão com um nome em “Com quem”: ele aparece aqui."
              />
            );
          }
          return (
            <div className="flex flex-col gap-3">
              {companions.length > 6 && (
                <label className="flex max-w-xs flex-col gap-1 text-sm">
                  <span className="text-muted">Buscar companheiro</span>
                  <Input
                    type="search"
                    value={search}
                    onChange={(event) => {
                      setSearch(event.target.value);
                    }}
                  />
                </label>
              )}
              <ul aria-label="Companheiros" className="grid gap-3 sm:grid-cols-2">
                {shown.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-start gap-3 rounded-xl border border-border bg-surface p-4"
                  >
                    <CompanionAvatar companion={item} size="md" />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">
                        <Link
                          to={`/companheiros/${item.id}`}
                          className="hover:text-accent hover:underline"
                        >
                          {companionLabel(item)}
                        </Link>
                        {item.linkedUsername && (
                          <span className="ml-2 rounded-full border border-border-strong px-2 py-0.5 text-xs font-normal text-muted">
                            no app · @{item.linkedUsername}
                          </span>
                        )}
                      </p>
                      <p className="text-sm text-muted">
                        {item.completionsCount === 0
                          ? 'Ainda sem conclusões juntos'
                          : `${String(item.completionsCount)} ${item.completionsCount === 1 ? 'conclusão' : 'conclusões'} · ${String(item.gamesCount)} ${item.gamesCount === 1 ? 'jogo' : 'jogos'}`}
                        {item.lastCompletedOn &&
                          ` · último em ${formatLocalDate(item.lastCompletedOn)}`}
                      </p>
                      {item.note && <p className="mt-1 text-sm">{item.note}</p>}
                    </div>
                  </li>
                ))}
              </ul>
              {shown.length === 0 && <p className="text-muted">Ninguém com esse nome.</p>}
            </div>
          );
        }}
      </QueryBlock>
    </section>
  );
}
