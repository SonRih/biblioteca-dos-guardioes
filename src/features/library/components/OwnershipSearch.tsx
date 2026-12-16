import { useId, useMemo, useState } from 'react';
import { Link } from 'react-router';

import {
  findOwnedByTitle,
  ownedPlatformNames,
  type LibraryItem,
} from '../../../domain/library/library';
import { Input } from '../../../shared/ui/Input';

/**
 * "Tenho esse jogo?" (Fase 11C): busca rápida na biblioteca que mostra em quais
 * lojas/plataformas cada resultado está. Sem resultado, oferece adicionar ou
 * pôr na wishlist. Lê só a biblioteca já carregada do próprio usuário.
 */
export function OwnershipSearch({
  items,
  platformNames,
}: {
  items: LibraryItem[];
  platformNames: ReadonlyMap<string, string>;
}) {
  const inputId = useId();
  const [term, setTerm] = useState('');
  const matches = useMemo(() => findOwnedByTitle(items, term), [items, term]);
  const searching = term.trim().length >= 2;
  const encoded = encodeURIComponent(term.trim());

  return (
    <section
      aria-label="Tenho esse jogo?"
      className="flex flex-col gap-2 rounded-xl border border-border p-4"
    >
      <label htmlFor={inputId} className="text-sm font-medium">
        Tenho esse jogo?
      </label>
      <Input
        id={inputId}
        type="search"
        autoComplete="off"
        placeholder="Digite o título e veja em quais lojas ele está"
        value={term}
        onChange={(event) => {
          setTerm(event.target.value);
        }}
      />
      {searching && (
        <div aria-live="polite">
          {matches.length > 0 ? (
            <ul aria-label="Onde está" className="flex flex-col divide-y divide-border">
              {matches.slice(0, 8).map((item) => {
                const stores = ownedPlatformNames(item, platformNames);
                return (
                  <li key={item.userGameId} className="flex flex-wrap items-center gap-2 py-2">
                    <Link
                      to={`/biblioteca/jogo/${item.userGameId}`}
                      className="font-medium hover:underline"
                    >
                      {item.title}
                    </Link>
                    {stores.length > 0 ? (
                      stores.map((store) => (
                        <span
                          key={store}
                          className="rounded-full border border-border-strong px-2 py-0.5 text-xs"
                        >
                          {store}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-muted">Loja não informada</span>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <span className="font-medium">Você não tem “{term.trim()}”.</span>
              <Link to="/biblioteca/adicionar" className="text-accent hover:underline">
                Adicionar à biblioteca
              </Link>
              <Link to={`/wishlist/adicionar?q=${encoded}`} className="text-accent hover:underline">
                Pôr na wishlist
              </Link>
            </p>
          )}
        </div>
      )}
    </section>
  );
}
