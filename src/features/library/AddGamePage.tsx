import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';

import { addExternalGame } from '../../application/catalog/external-game';
import { addExistingGame, addManualGame, newAddGameKeys } from '../../application/library/add-game';
import { isCatalogFailure, releaseYear, type ExternalCandidate } from '../../domain/catalog/types';
import { partialDateFromParts, todayParts } from '../../domain/journey/dates';
import { optionalDurationSchema } from '../../domain/journey/schemas';
import type { CompletionInput } from '../../domain/journey/types';
import {
  manualGameFormSchema,
  toPartialDate,
  type ManualGameFormValues,
} from '../../domain/library/schemas';
import {
  isLibraryFailure,
  type AddToLibraryInput,
  type GameSearchResult,
} from '../../domain/library/types';
import { useZodForm } from '../../shared/forms';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { CoverImage } from '../../shared/ui/CoverImage';
import { TextField } from '../../shared/ui/Field';
import { FormError } from '../../shared/ui/FormError';
import { useToast } from '../../shared/ui/toast-context';
import { useAccount } from '../account/account-queries';
import { useDependencies } from '../core/dependencies-context';
import { useUserClock } from '../journey/use-journey';
import { ChipGroup } from './components/ChipGroup';
import { IgdbAttribution } from './components/ExternalResults';
import { GameSearchPanel } from './components/GameSearchPanel';
import {
  LibraryFields,
  type CompletionDraftErrors,
  type LibraryFieldsValue,
} from './components/LibraryFields';
import { KIND_LABELS, yearOf } from './labels';
import { useGenres } from './library-queries';

function libraryErrorMessage(error: unknown): string {
  if (isCatalogFailure(error)) {
    switch (error.code) {
      case 'unavailable':
        return 'O IGDB não respondeu agora. Tente de novo em instantes ou cadastre manualmente.';
      case 'rate_limited':
        return 'Muitos pedidos seguidos. Espere um minuto e tente de novo.';
      case 'not_found':
        return 'Esse jogo não está mais disponível no IGDB. Busque de novo.';
      case 'network':
        return 'Não foi possível falar com o servidor. Verifique sua conexão.';
      default:
        break;
    }
  }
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

type AddInput = Omit<AddToLibraryInput, 'gameId'>;

/**
 * Converte os campos da biblioteca para a entrada da RPC. Como Concluído (14.6B), o zeramento vem
 * completo: a data entra com o jogo e o resto (tipo, modo, tempo, nota, dificuldade) logo depois, na
 * mesma conclusão.
 */
function toLibraryInput(
  fields: LibraryFieldsValue,
  today: string,
):
  | { ok: true; input: AddInput; completion: CompletionInput | null }
  | { ok: false; errors: CompletionDraftErrors } {
  const base = {
    status: fields.status,
    holdReason: null,
    trackingMode: fields.trackingMode,
    platformIds: fields.platformIds,
    visibility: fields.visibility,
  };
  if (fields.status !== 'COMPLETED') {
    return { ok: true, input: { ...base, completion: null }, completion: null };
  }
  const draft = fields.completion;
  const date = partialDateFromParts(draft.date, today);
  const duration = optionalDurationSchema.safeParse({
    hours: draft.hours,
    minutes: draft.minutes,
  });
  if (!date.ok || !duration.success) {
    return {
      ok: false,
      errors: {
        date: date.ok ? undefined : date.error,
        duration: duration.success ? undefined : duration.error.issues[0]?.message,
      },
    };
  }
  const difficulty = draft.difficulty.replace(/\s+/g, ' ').trim() || null;
  const rating = draft.rating ? Number(draft.rating) : null;
  const extras =
    draft.kind !== 'MAIN' ||
    draft.mode !== 'SOLO' ||
    duration.data !== null ||
    rating !== null ||
    difficulty !== null;
  return {
    ok: true,
    input: { ...base, completion: date.value },
    completion: extras
      ? {
          completedOn: date.value,
          kind: draft.kind,
          mode: draft.mode,
          // A plataforma única escolhida vira a da conclusão.
          platformId: fields.platformIds.length === 1 ? (fields.platformIds[0] ?? null) : null,
          durationSeconds: duration.data,
          rating,
          difficulty,
          notes: null,
          visibility: null,
          participants: [],
          friendIds: null,
          markCompleted: false,
        }
      : null,
  };
}

/** Adiciona uma vez só (reenviar depois de uma falha no zeramento não tenta adicionar de novo). */
function useAddWithCompletion(add: (input: AddInput) => Promise<string>, completionId: string) {
  const { journey } = useDependencies();
  const added = useRef<string | null>(null);
  return async ({ input, completion }: { input: AddInput; completion: CompletionInput | null }) => {
    added.current ??= await add(input);
    if (completion) {
      await journey.saveCompletion(added.current, completionId, completion);
    }
  };
}

/**
 * Depois de adicionar: na página, volta para a Biblioteca; na janela do Início (ações rápidas,
 * 23/12), quem abriu decide (fecha a janela e fica onde está).
 */
const AfterAddContext = createContext<(() => void) | null>(null);

function useAfterAdd() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const toast = useToast();
  const onDone = useContext(AfterAddContext);
  return async (title: string) => {
    // Busca, biblioteca e Início passam a refletir o jogo novo.
    await queryClient.invalidateQueries();
    toast.show({ tone: 'success', title: `${title} entrou na sua biblioteca.` });
    if (onDone) {
      onDone();
    } else {
      void navigate('/biblioteca');
    }
  };
}

function useDefaultFields(
  trackingHint: GameSearchResult['trackingHint'],
  today: string,
): LibraryFieldsValue {
  const account = useAccount();
  return {
    status: 'BACKLOG',
    trackingMode: trackingHint ?? 'STORY',
    platformIds: [],
    visibility: account.data?.settings.defaultGameVisibility ?? 'PRIVATE',
    completion: {
      date: todayParts(today),
      kind: 'MAIN',
      mode: 'SOLO',
      hours: '',
      minutes: '',
      rating: '',
      difficulty: '',
    },
  };
}

/** O jogo escolhido: do catálogo/manual (já tem id) ou do IGDB (importa ao confirmar). */
type Chosen =
  { kind: 'existing'; game: GameSearchResult } | { kind: 'external'; candidate: ExternalCandidate };

function chosenView(chosen: Chosen) {
  if (chosen.kind === 'existing') {
    const { game } = chosen;
    return {
      title: game.title,
      coverUrl: game.coverUrl,
      trackingHint: game.trackingHint,
      details: [yearOf(game.firstRelease)],
    };
  }
  const { candidate } = chosen;
  return {
    title: candidate.title,
    coverUrl: candidate.coverUrl,
    trackingHint: candidate.trackingHint,
    details: [
      releaseYear(candidate.firstRelease)?.toString() ?? '',
      KIND_LABELS[candidate.kind] ?? '',
      candidate.platforms.join(', '),
    ],
  };
}

function AddPanel({
  chosen,
  onCancel,
  cancelLabel = 'Voltar à busca',
}: {
  chosen: Chosen;
  onCancel: () => void;
  cancelLabel?: string;
}) {
  const { library, catalog } = useDependencies();
  const afterAdd = useAfterAdd();
  const { today } = useUserClock();
  const [keys] = useState(newAddGameKeys);
  const view = chosenView(chosen);
  const defaults = useDefaultFields(view.trackingHint, today);
  // Padrões até o usuário mexer em algum campo (a visibilidade padrão chega da conta).
  const [fields, setFields] = useState<LibraryFieldsValue | null>(null);
  const current = fields ?? defaults;
  const [completionErrors, setCompletionErrors] = useState<CompletionDraftErrors>();
  const addWithCompletion = useAddWithCompletion(
    (input) =>
      chosen.kind === 'existing'
        ? addExistingGame(library, keys, { ...input, gameId: chosen.game.id })
        : // Só agora o jogo entra no catálogo (sob demanda); reenviar não duplica.
          addExternalGame(catalog, library, keys, chosen.candidate, input),
    keys.completionId,
  );
  const mutation = useMutation({
    mutationFn: addWithCompletion,
    onSuccess: () => afterAdd(view.title),
  });

  return (
    <Card className="flex flex-col gap-6">
      <div className="flex gap-4">
        <CoverImage title={view.title} url={view.coverUrl} className="w-20 shrink-0" eager />
        <div className="flex flex-col gap-1">
          <h2 className="font-display text-2xl">{view.title}</h2>
          {view.details.filter(Boolean).map((detail) => (
            <p key={detail} className="text-sm text-muted">
              {detail}
            </p>
          ))}
          {chosen.kind === 'external' && <IgdbAttribution />}
        </div>
      </div>
      <LibraryFields
        value={current}
        onChange={setFields}
        trackingHint={view.trackingHint}
        today={today}
        completionErrors={completionErrors}
      />
      <FormError message={mutation.isError ? libraryErrorMessage(mutation.error) : null} />
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="ghost" onClick={onCancel}>
          {cancelLabel}
        </Button>
        <Button
          loading={mutation.isPending}
          onClick={() => {
            const result = toLibraryInput(current, today);
            setCompletionErrors(result.ok ? undefined : result.errors);
            if (result.ok) {
              mutation.mutate(result);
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
  const { today } = useUserClock();
  const defaults = useDefaultFields(null, today);
  const [fields, setFields] = useState<LibraryFieldsValue | null>(null);
  const current = fields ?? defaults;
  const [completionErrors, setCompletionErrors] = useState<CompletionDraftErrors>();

  const addWithCompletion = useAddWithCompletion(
    (input) =>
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
    keys.completionId,
  );
  const mutation = useMutation({
    mutationFn: addWithCompletion,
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
          const result = toLibraryInput(current, today);
          setCompletionErrors(result.ok ? undefined : result.errors);
          if (valid && result.ok) {
            mutation.mutate(result);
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
          today={today}
          completionErrors={completionErrors}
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

type Step = { kind: 'search' } | { kind: 'add'; chosen: Chosen } | { kind: 'manual' };

/** Busca, escolha e cadastro de um jogo: a página e a janela do Início usam o mesmo fluxo. */
export function AddGameFlow({ onDone }: { onDone?: () => void }) {
  // "Adicionar 'Hades'" da busca vazia da Biblioteca chega com o título pronto.
  const [params] = useSearchParams();
  const [query, setQuery] = useState(() => (params.get('q') ?? '').slice(0, 100));
  const [step, setStep] = useState<Step>({ kind: 'search' });
  const back = () => {
    setStep({ kind: 'search' });
  };
  const choose = (game: GameSearchResult) => {
    setStep({ kind: 'add', chosen: { kind: 'existing', game } });
  };
  return (
    <AfterAddContext.Provider value={onDone ?? null}>
      {step.kind === 'add' && <AddPanel chosen={step.chosen} onCancel={back} />}
      {step.kind === 'manual' && <ManualGameForm initialTitle={query.trim()} onCancel={back} />}

      {step.kind === 'search' && (
        <Card className="flex flex-col gap-4">
          <GameSearchPanel
            query={query}
            onQuery={setQuery}
            onChoose={choose}
            onChooseExternal={(candidate) => {
              setStep({ kind: 'add', chosen: { kind: 'external', candidate } });
            }}
          />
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
    </AfterAddContext.Provider>
  );
}

/** Só o último passo, para quem já escolheu o jogo em outra tela (janela da franquia, ADR-110). */
export function AddExternalGame({
  candidate,
  onDone,
  onCancel,
}: {
  candidate: ExternalCandidate;
  onDone: () => void;
  onCancel: () => void;
}) {
  return (
    <AfterAddContext.Provider value={onDone}>
      <AddPanel chosen={{ kind: 'external', candidate }} onCancel={onCancel} cancelLabel="Voltar" />
    </AfterAddContext.Provider>
  );
}

/** Adicionar jogo (doc 03 §Biblioteca): busca unificada (catálogo + IGDB) ou cadastro manual. */
export function AddGamePage() {
  return (
    <section aria-labelledby="titulo-adicionar" className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 id="titulo-adicionar" className="font-display text-3xl sm:text-4xl">
          Adicionar jogo
        </h1>
        <Link to="/biblioteca" className="text-sm text-muted hover:text-text tap">
          Voltar para a biblioteca
        </Link>
      </div>
      <AddGameFlow />
    </section>
  );
}
