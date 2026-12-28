import { useId, useRef, useState } from 'react';

import { POST_MAX } from '../../domain/feed/types';
import { captureFileError } from '../../domain/journey/captures';
import { cn } from '../../shared/cn';
import { uuidv7 } from '../../shared/id';
import { Button } from '../../shared/ui/Button';
import { Select } from '../../shared/ui/Select';
import { Textarea } from '../../shared/ui/Textarea';
import { useAccount } from '../account/account-queries';
import { Avatar } from '../account/components/Avatar';
import { useDependencies } from '../core/dependencies-context';
import { useJourney, useUploadCapture } from '../journey/use-journey';
import { useMyLibrary } from '../library/use-library';
import { useFeedActions } from './use-feed';

/** Escolher uma captura do jogo ou enviar uma nova, que também fica guardada nele. */
function PhotoPicker({
  userGameId,
  value,
  onChange,
}: {
  userGameId: string;
  value: string | null;
  onChange: (captureId: string | null) => void;
}) {
  const { media } = useDependencies();
  const journey = useJourney(userGameId);
  const upload = useUploadCapture(userGameId);
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);
  const captures = journey.data?.captures ?? [];
  const chosen = captures.find((capture) => capture.id === value);
  const busy = preparing || upload.isPending;

  const send = async (file: File | undefined) => {
    if (!file) return;
    const problem = captureFileError(file);
    setError(problem);
    if (problem) return;
    setPreparing(true);
    try {
      const prepared = await media.prepareCapture(file);
      const captureId = uuidv7();
      await upload.mutateAsync({
        captureId,
        upload: prepared,
        details: {
          caption: null,
          takenOn: { date: null, precision: 'UNKNOWN' },
          completionId: null,
          momentId: null,
          visibility: 'FRIENDS',
        },
      });
      onChange(captureId);
    } catch {
      setError('Não consegui enviar esta imagem. Tente de novo ou escolha outra.');
    } finally {
      setPreparing(false);
      if (input.current) input.current.value = '';
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2 overflow-x-auto pb-1">
        <label className="grid aspect-video w-32 shrink-0 cursor-pointer place-items-center rounded-lg border border-dashed border-border-strong px-2 text-center text-sm text-muted hover:text-text has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent">
          {busy ? 'Enviando…' : 'Enviar imagem'}
          <input
            ref={input}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            disabled={busy}
            onChange={(event) => void send(event.target.files?.[0])}
          />
        </label>
        {captures.map((capture, index) => (
          <button
            key={capture.id}
            type="button"
            aria-pressed={capture.id === value}
            aria-label={`Usar ${capture.caption ?? `captura ${String(index + 1)}`}`}
            disabled={busy}
            onClick={() => {
              onChange(capture.id === value ? null : capture.id);
            }}
            className={cn(
              'aspect-video w-32 shrink-0 overflow-hidden rounded-lg border-2',
              capture.id === value ? 'border-accent' : 'border-transparent',
            )}
          >
            {capture.thumbUrl && (
              <img src={capture.thumbUrl} alt="" className="size-full object-cover" />
            )}
          </button>
        ))}
      </div>
      {chosen?.visibility === 'PRIVATE' && (
        <p className="text-sm text-muted">
          Esta captura é só sua. Ao publicar, seus amigos passam a vê-la.
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

/** Escrever para os amigos (ADR-111): texto, com um jogo e uma imagem se quiser. */
export function PostComposer() {
  const account = useAccount();
  const library = useMyLibrary();
  const { publish } = useFeedActions();
  const id = useId();
  const [body, setBody] = useState('');
  const [open, setOpen] = useState(false);
  const [userGameId, setUserGameId] = useState('');
  const [captureId, setCaptureId] = useState<string | null>(null);
  // O mesmo id até dar certo: tentar de novo não publica duas vezes.
  const [postId, setPostId] = useState(uuidv7);
  const games = [...(library.data ?? [])].sort(
    (a, b) =>
      Number(b.status === 'PLAYING') - Number(a.status === 'PLAYING') ||
      a.title.localeCompare(b.title, 'pt-BR'),
  );
  const reset = () => {
    setBody('');
    setUserGameId('');
    setCaptureId(null);
    setOpen(false);
    setPostId(uuidv7());
  };

  return (
    <form
      aria-label="Nova publicação"
      className="flex gap-3 rounded-xl border border-border bg-surface p-4 sm:p-5"
      onSubmit={(event) => {
        event.preventDefault();
        const text = body.trim();
        if (!text) return;
        publish.mutate(
          { id: postId, body: text, userGameId: userGameId || null, captureId },
          { onSuccess: reset },
        );
      }}
    >
      {account.data && (
        <Avatar
          displayName={account.data.profile.displayName}
          path={account.data.profile.avatarPath}
        />
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <label htmlFor={id} className="sr-only">
          Escreva para os seus amigos
        </label>
        <Textarea
          id={id}
          className={open ? 'min-h-24!' : 'min-h-11!'}
          rows={open ? 3 : 1}
          maxLength={POST_MAX}
          placeholder="O que você anda jogando?"
          value={body}
          onFocus={() => {
            setOpen(true);
          }}
          onChange={(event) => {
            setBody(event.target.value);
          }}
        />
        {open && (
          <>
            <Select
              aria-label="Jogo da publicação"
              value={userGameId}
              onChange={(event) => {
                setUserGameId(event.target.value);
                setCaptureId(null);
              }}
            >
              <option value="">Sem jogo</option>
              {games.map((game) => (
                <option key={game.userGameId} value={game.userGameId}>
                  {game.title}
                </option>
              ))}
            </Select>
            {userGameId ? (
              <PhotoPicker
                key={userGameId}
                userGameId={userGameId}
                value={captureId}
                onChange={setCaptureId}
              />
            ) : (
              <p className="text-sm text-muted">Escolha um jogo para pôr uma imagem.</p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted">Só você e seus amigos veem.</p>
              <div className="flex gap-2">
                <Button variant="ghost" onClick={reset}>
                  Cancelar
                </Button>
                <Button type="submit" loading={publish.isPending} disabled={!body.trim()}>
                  Publicar
                </Button>
              </div>
            </div>
          </>
        )}
      </div>
    </form>
  );
}
