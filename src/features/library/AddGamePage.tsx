import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';

import { addExistingGame, addManualGame, newAddGameKeys } from '../../application/library/add-game';
import {
  manualGameFormSchema,
  toPartialDate,
  type ManualGameFormValues,
} from '../../domain/library/schemas';
import {
  isLibraryFailure,
  type AddToLibraryInput,
  type GameSearchResult,
  type PartialDate,
} from '../../domain/library/types';
import { useZodForm } from '../../shared/forms';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { CoverImage } from '../../shared/ui/CoverImage';
import { TextField } from '../../shared/ui/Field';
import { FormError } from '../../shared/ui/FormError';
import { Input } from '../../shared/ui/Input';
import { Spinner } from '../../shared/ui/Spinner';
import { useToast } from '../../shared/ui/toast-context';
import { useAccount } from '../account/account-queries';
import { useDependencies } from '../core/dependencies-context';
import { ChipGroup } from './components/ChipGroup';
import { LibraryFields, type LibraryFieldsValue } from './components/LibraryFields';
import { RELATION_LABELS } from './labels';
import { useGameSearch, useGenres } from './library-queries';

const YEAR = /^\d{4}$/;

function yearOf(release: PartialDate): string {
  return release.date && release.precision !== 'UNKNOWN' ? release.date.slice(0, 4) : '';
}

function libraryErrorMessage(error: unknown): string {
  if (isLibraryFailure(error)) {
    switch (error.code) {
      case 'already_in_library':
        return 'Esse jogo já está na sua biblioteca.';
      case 'invalid_input':
        return 'Algum dado não foi aceito. Confira os campos.';
      case 'not_found':
        return 'Não encontramos esse jogo. Busque de novo.';
      case 'network':
        return 'Não foi possível falar com o servidor. Verifique sua conexão.';
      default:
        break;
    }
  }
  return 'Algo deu errado. Tente de novo em instantes.';
}

/** Converte os campos da biblioteca para a entrada da RPC; valida o ano da conclusão. */
function toLibraryInput(
  fields: LibraryFieldsValue,
): { ok: true; input: Omit<AddToLibraryInput, 'gameId'> } | { ok: false; error: string } {
  const year = fields.completionYear.trim();
  if (fields.status === 'COMPLETED' && year && !YEAR.test(year)) {
    return { ok: false, error: 'Use um ano com 4 dígitos ou deixe em branco.' };
  }
  return {
    ok: true,
    input: {
      status: fields.status,
      holdReason: null,
      trackingMode: fields.trackingMode,
      platformIds: fields.platformIds,
      visibility: fields.visibility,
      completion: fields.status === 'COMPLETED' ? toPartialDate(year, '') : null,
    },
  };
}

function useAfterAdd() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const toast = useToast();
  return async (title: string) => {
    // Busca, biblioteca e Início passam a refletir o jogo novo.
    await queryClient.invalidateQueries();
    toast.show({ tone: 'success', title: `${title} entrou na sua biblioteca.` });
    void navigate('/biblioteca');
  };
}

function useDefaultFields(trackingHint: GameSearchResult['trackingHint']): LibraryFieldsValue {
  const account = useAccount();
  return {
    status: 'BACKLOG',
    trackingMode: trackingHint ?? 'STORY',
    platformIds: [],
    visibility: account.data?.settings.defaultGameVisibility ?? 'PRIVATE',
    completionYear: '',
  };
}

function AddExistingPanel({ game, onCancel }: { game: GameSearchResult; onCancel: () => void }) {
  const { library } = useDependencies();
  const afterAdd = useAfterAdd();
  const [keys] = useState(newAddGameKeys);
  const defaults = useDefaultFields(game.trackingHint);
  // Padrões até o usuário mexer em algum campo (a visibilidade padrão chega da conta).
  const [fields, setFields] = useState<LibraryFieldsValue | null>(null);
  const current = fields ?? defaults;
  const [yearError, setYearError] = useState<string>();
  const mutation = useMutation({
    mutationFn: (input: Omit<AddToLibraryInput, 'gameId'>) =>
      addExistingGame(library, keys, { ...input, gameId: game.id }),
    onSuccess: () => afterAdd(game.title),
  });

  return (
    <Card className="flex flex-col gap-6">
      <div className="flex gap-4">
        <CoverImage title={game.title} url={game.coverUrl} className="w-20 shrink-0" eager />
        <div>
          <h2 className="font-display text-2xl">{game.title}</h2>
          {yearOf(game.firstRelease) && (
            <p className="text-sm text-muted">{yearOf(game.firstRelease)}</p>
          )}
        </div>
      </div>
      <LibraryFields
        value={current}
        onChange={setFields}
        trackingHint={game.trackingHint}
        completionYearError={yearError}
      />
      <FormError message={mutation.isError ? libraryErrorMessage(mutation.error) : null} />
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="ghost" onClick={onCancel}>
          Voltar à busca
        </Button>
        <Button
          loading={mutation.isPending}
          onClick={() => {
            const result = toLibraryInput(current);
            setYearError(result.ok ? undefined : result.error);
            if (result.ok) {
              mutation.mutate(result.input);
            }
          }}
        >
          Adicionar à biblioteca
        </Button>
      </div>
    </Card>
  );
}

function ImagePreview({ label, url, title }: { label: string; url: string; title: string }) {
  const valid = /^https:\/\/\S+$/i.test(url.trim());
  return (
    <div className="flex flex-col gap-1">
      <p className="text-xs text-muted">{label}</p>
      <CoverImage
        title={title || 'Novo jogo'}
        url={valid ? url.trim() : null}
        className="w-24"
        eager
      />
    </div>
  );
}

function ManualGameForm({
  initialTitle,
  onCancel,
}: {
  initialTitle: string;
  onCancel: () => void;
}) {
  const { library } = useDependencies();
  const genres = useGenres();
  const afterAdd = useAfterAdd();
  const [keys] = useState(newAddGameKeys);
  const form = useZodForm<ManualGameFormValues>(manualGameFormSchema, {
    title: initialTitle,
    releaseYear: '',
    releaseMonth: '',
    coverUrl: '',
    bannerUrl: '',
  });
  const [genreIds, setGenreIds] = useState<string[]>([]);
  const defaults = useDefaultFields(null);
  const [fields, setFields] = useState<LibraryFieldsValue | null>(null);
  const current = fields ?? defaults;
  const [yearError, setYearError] = useState<string>();

  const mutation = useMutation({
    mutationFn: (input: Omit<AddToLibraryInput, 'gameId'>) =>
      addManualGame(
        library,
        keys,
        {
          title: form.values.title.trim(),
          firstRelease: toPartialDate(form.values.releaseYear, form.values.releaseMonth),
          coverUrl: form.values.coverUrl.trim() || null,
          bannerUrl: form.values.bannerUrl.trim() || null,
          trackingHint: current.trackingMode,
          genreIds,
          primaryGenreId: genreIds[0] ?? null,
          // Plataformas do jogo = onde o usuário tem (o jogo manual é só dele).
          platformIds: current.platformIds,
        },
        input,
      ),
    onSuccess: () => afterAdd(form.values.title.trim()),
  });

  return (
    <Card>
      <form
        noValidate
        className="flex flex-col gap-6"
        onSubmit={(event) => {
          event.preventDefault();
          const valid = form.validate();
          const result = toLibraryInput(current);
          setYearError(result.ok ? undefined : result.error);
          if (valid && result.ok) {
            mutation.mutate(result.input);
          }
        }}
      >
        <div>
          <h2 className="font-display text-2xl">Cadastrar manualmente</h2>
          <p className="mt-1 text-sm text-muted">
            O jogo fica só na sua conta. Se ele entrar no catálogo depois, dá para juntar os dois
            sem perder a sua história.
          </p>
        </div>
        <TextField
          label="Título"
          name="title"
          value={form.values.title}
          error={form.errors.title}
          onChange={(event) => {
            form.setField('title', event.target.value);
          }}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Ano de lançamento (opcional)"
            name="releaseYear"
            inputMode="numeric"
            maxLength={4}
            value={form.values.releaseYear}
            error={form.errors.releaseYear}
            onChange={(event) => {
              form.setField('releaseYear', event.target.value);
            }}
          />
          <TextField
            label="Mês (opcional)"
            name="releaseMonth"
            inputMode="numeric"
            maxLength={2}
            value={form.values.releaseMonth}
            error={form.errors.releaseMonth}
            onChange={(event) => {
              form.setField('releaseMonth', event.target.value);
            }}
          />
        </div>
        {genres.data && (
          <ChipGroup
            label="Gêneros"
            hint="O primeiro escolhido é o gênero principal."
            options={genres.data}
            selected={genreIds}
            onChange={setGenreIds}
          />
        )}
        <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
          <div className="flex flex-col gap-4">
            <TextField
              label="Endereço da capa (opcional)"
              name="coverUrl"
              type="url"
              placeholder="https://"
              hint="Imagem vertical. Só https. Sem imagem, a capa é gerada com as iniciais."
              value={form.values.coverUrl}
              error={form.errors.coverUrl}
              onChange={(event) => {
                form.setField('coverUrl', event.target.value);
              }}
            />
            <TextField
              label="Endereço do banner (opcional)"
              name="bannerUrl"
              type="url"
              placeholder="https://"
              value={form.values.bannerUrl}
              error={form.errors.bannerUrl}
              onChange={(event) => {
                form.setField('bannerUrl', event.target.value);
              }}
            />
          </div>
          <ImagePreview
            label="Prévia da capa"
            url={form.values.coverUrl}
            title={form.values.title}
          />
        </div>
        <hr className="border-border" />
        <LibraryFields
          value={current}
          onChange={setFields}
          trackingHint={null}
          completionYearError={yearError}
        />
        <FormError message={mutation.isError ? libraryErrorMessage(mutation.error) : null} />
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="ghost" onClick={onCancel}>
            Voltar à busca
          </Button>
          <Button type="submit" loading={mutation.isPending}>
            Cadastrar e adicionar
          </Button>
        </div>
      </form>
    </Card>
  );
}

function SearchResults({
  results,
  onChoose,
}: {
  results: GameSearchResult[];
  onChoose: (game: GameSearchResult) => void;
}) {
  return (
    <ul aria-label="Resultados da busca" className="flex flex-col divide-y divide-border">
      {results.map((game) => (
        <li key={game.id} className="flex items-center gap-4 py-3">
          <CoverImage title={game.title} url={game.coverUrl} className="w-14 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="font-medium">
              {game.title}
              {yearOf(game.firstRelease) && (
                <span className="ml-2 text-sm font-normal text-muted">
                  {yearOf(game.firstRelease)}
                </span>
              )}
            </p>
            <div className="mt-1 flex flex-wrap gap-2 text-xs">
              {game.isManual && (
                <span className="rounded-full border border-border-strong px-2 py-0.5 text-muted">
                  Cadastrado por você
                </span>
              )}
              {game.related.map((related) => (
                <span key={related.id} className="text-muted">
                  {related.direction === 'to'
                    ? `${RELATION_LABELS[related.relation] ?? 'relacionado'} de ${related.title}`
                    : `tem ${RELATION_LABELS[related.relation] ?? 'relacionado'}: ${related.title}`}
                </span>
              ))}
            </div>
          </div>
          {game.userGameId ? (
            <span className="text-sm text-success">Na sua biblioteca</span>
          ) : (
            <Button
              variant="secondary"
              size="sm"
              aria-label={`Adicionar ${game.title}`}
              onClick={() => {
                onChoose(game);
              }}
            >
              Adicionar
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}

type Step = { kind: 'search' } | { kind: 'existing'; game: GameSearchResult } | { kind: 'manual' };

/** Adicionar jogo (doc 03 §Biblioteca): busca unificada ou cadastro manual. */
export function AddGamePage() {
  const [query, setQuery] = useState('');
  const [step, setStep] = useState<Step>({ kind: 'search' });
  const search = useGameSearch(query);
  const back = () => {
    setStep({ kind: 'search' });
  };

  return (
    <section aria-labelledby="titulo-adicionar" className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 id="titulo-adicionar" className="font-display text-3xl">
          Adicionar jogo
        </h1>
        <Link to="/biblioteca" className="text-sm text-muted hover:text-text">
          Voltar para a biblioteca
        </Link>
      </div>

      {step.kind === 'existing' && <AddExistingPanel game={step.game} onCancel={back} />}
      {step.kind === 'manual' && <ManualGameForm initialTitle={query.trim()} onCancel={back} />}

      {step.kind === 'search' && (
        <Card className="flex flex-col gap-4">
          <label htmlFor="busca-jogo" className="text-sm font-medium">
            Buscar jogo
          </label>
          <Input
            id="busca-jogo"
            type="search"
            autoComplete="off"
            placeholder="Ex.: Hollow Knight"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
            }}
          />
          <div aria-live="polite">
            {search.term.length >= 2 && search.isFetching && <Spinner label="Buscando" />}
            {search.isError && (
              <FormError message="Não foi possível buscar agora. Tente de novo em instantes." />
            )}
            {search.data && search.data.length > 0 && (
              <SearchResults
                results={search.data}
                onChoose={(game) => {
                  setStep({ kind: 'existing', game });
                }}
              />
            )}
            {search.data?.length === 0 && search.term.length >= 2 && !search.isFetching && (
              <p className="text-muted">Nada encontrado para “{search.term}”.</p>
            )}
          </div>
          <div className="border-t border-border pt-4">
            <Button
              variant="ghost"
              onClick={() => {
                setStep({ kind: 'manual' });
              }}
            >
              Não encontrei — cadastrar manualmente
            </Button>
          </div>
        </Card>
      )}
    </section>
  );
}
