import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';

import { companionLabel, isCompanionFailure, type Companion } from '../../domain/companions/types';
import { formatPartialDate } from '../../shared/format';
import { Button } from '../../shared/ui/Button';
import { CoverImage } from '../../shared/ui/CoverImage';
import { Dialog } from '../../shared/ui/Dialog';
import { EmptyState } from '../../shared/ui/EmptyState';
import { FormError } from '../../shared/ui/FormError';
import { Input } from '../../shared/ui/Input';
import { Select } from '../../shared/ui/Select';
import { Textarea } from '../../shared/ui/Textarea';
import { useFriends } from '../friends/use-social';
import { PLAY_MODE_LABELS } from '../journey/labels';
import { QueryBlock } from '../stats/parts';
import { CompanionBadge } from './CompanionBadge';
import { COMPANION_COLORS } from './colors';
import {
  companionErrorMessage,
  useCompanionActions,
  useCompanionCompletions,
  useCompanions,
} from './use-companions';

function EditForm({ companion, onDone }: { companion: Companion; onDone: () => void }) {
  const { save } = useCompanionActions();
  const [name, setName] = useState(companion.name);
  const [nickname, setNickname] = useState(companion.nickname ?? '');
  const [note, setNote] = useState(companion.note ?? '');
  const [color, setColor] = useState(companion.color ?? '');
  const [icon, setIcon] = useState(companion.icon ?? '');
  return (
    <form
      aria-label="Editar companheiro"
      className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate({ id: companion.id, name, nickname, note, color, icon }, { onSuccess: onDone });
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Nome</span>
          <Input
            value={name}
            maxLength={80}
            onChange={(event) => {
              setName(event.target.value);
            }}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Apelido (opcional)</span>
          <Input
            value={nickname}
            maxLength={40}
            onChange={(event) => {
              setNickname(event.target.value);
            }}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Ícone (um emoji, opcional)</span>
          <Input
            value={icon}
            maxLength={8}
            onChange={(event) => {
              setIcon(event.target.value);
            }}
          />
        </label>
        <fieldset className="flex flex-col gap-1 text-sm">
          <legend className="font-medium">Cor (opcional)</legend>
          <div className="flex flex-wrap gap-2">
            {COMPANION_COLORS.map((value) => (
              <label key={value} className="cursor-pointer">
                <input
                  type="radio"
                  name="cor-companheiro"
                  value={value}
                  checked={color === value}
                  className="peer sr-only"
                  aria-label={`Cor ${value}`}
                  onChange={() => {
                    setColor(value);
                  }}
                />
                <span
                  className="block size-7 rounded-full border-2 border-transparent peer-checked:border-text peer-focus-visible:outline peer-focus-visible:outline-2"
                  style={{ backgroundColor: value }}
                />
              </label>
            ))}
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setColor('');
              }}
            >
              Sem cor
            </Button>
          </div>
        </fieldset>
      </div>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">Nota curta (opcional, só você vê)</span>
        <Textarea
          value={note}
          maxLength={280}
          className="min-h-20"
          onChange={(event) => {
            setNote(event.target.value);
          }}
        />
      </label>
      <FormError message={save.isError ? companionErrorMessage(save.error) : null} />
      <div className="flex gap-2">
        <Button type="submit" loading={save.isPending} disabled={name.trim() === ''}>
          Salvar
        </Button>
        <Button variant="ghost" onClick={onDone}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}

function LinkSection({ companion }: { companion: Companion }) {
  const friends = useFriends();
  const { link } = useCompanionActions();
  const [friendId, setFriendId] = useState('');
  return (
    <section aria-label="Amigo no app" className="flex flex-col gap-2 text-sm">
      <h2 className="font-display text-xl">No app</h2>
      {companion.linkedUserId ? (
        <>
          <p>
            Ligado a <strong>{companion.linkedDisplayName}</strong> (@{companion.linkedUsername}).
            Marcá-lo numa conclusão segue o aceite dele; só o que ele confirmar entra na conta.
          </p>
          <div>
            <Button
              size="sm"
              variant="secondary"
              loading={link.isPending}
              onClick={() => {
                link.mutate({ companionId: companion.id, friendUserId: null });
              }}
            >
              Desligar do amigo
            </Button>
          </div>
        </>
      ) : (friends.data?.length ?? 0) > 0 ? (
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex flex-col gap-1">
            <span className="text-muted">Esta pessoa tem conta e é sua amiga?</span>
            <Select
              value={friendId}
              onChange={(event) => {
                setFriendId(event.target.value);
              }}
            >
              <option value="">Escolher amigo…</option>
              {friends.data?.map((friend) => (
                <option key={friend.userId} value={friend.userId}>
                  {friend.displayName} (@{friend.username})
                </option>
              ))}
            </Select>
          </label>
          <Button
            size="sm"
            disabled={friendId === ''}
            loading={link.isPending}
            onClick={() => {
              link.mutate({ companionId: companion.id, friendUserId: friendId });
            }}
          >
            Ligar
          </Button>
        </div>
      ) : (
        <p className="text-muted">
          Sem conta no app, ele fica só por nome. Se virar seu amigo no app, dá para ligar aqui.
        </p>
      )}
      <FormError message={link.isError ? companionErrorMessage(link.error) : null} />
    </section>
  );
}

function MergeSection({ companion, others }: { companion: Companion; others: Companion[] }) {
  const navigate = useNavigate();
  const { merge } = useCompanionActions();
  const [intoId, setIntoId] = useState('');
  const [confirming, setConfirming] = useState(false);
  const target = others.find((item) => item.id === intoId);
  if (others.length === 0) return null;
  return (
    <section aria-label="Juntar companheiros" className="flex flex-col gap-2 text-sm">
      <h2 className="font-display text-xl">Juntar com outro</h2>
      <p className="text-muted">
        Escreveu o mesmo nome de dois jeitos? Junte: as conclusões de {companion.name} passam para o
        companheiro que continua, e este some da lista.
      </p>
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1">
          <span className="text-muted">Juntar em</span>
          <Select
            value={intoId}
            onChange={(event) => {
              setIntoId(event.target.value);
            }}
          >
            <option value="">Escolher…</option>
            {others.map((item) => (
              <option key={item.id} value={item.id}>
                {companionLabel(item)}
              </option>
            ))}
          </Select>
        </label>
        <Button
          size="sm"
          variant="secondary"
          disabled={intoId === ''}
          onClick={() => {
            setConfirming(true);
          }}
        >
          Juntar…
        </Button>
      </div>
      <Dialog
        open={confirming && target !== undefined}
        onClose={() => {
          setConfirming(false);
        }}
        title={`Juntar ${companion.name} em ${target?.name ?? ''}?`}
      >
        <div className="flex flex-col gap-4 text-sm">
          <p>
            As {String(companion.completionsCount)} conclusões de {companion.name} passam a ser de{' '}
            {target?.name}. O texto escrito na época continua no histórico de cada conclusão.
          </p>
          <FormError message={merge.isError ? companionErrorMessage(merge.error) : null} />
          <div className="flex justify-end gap-2">
            <Button
              variant="ghost"
              onClick={() => {
                setConfirming(false);
              }}
            >
              Cancelar
            </Button>
            <Button
              loading={merge.isPending}
              onClick={() => {
                merge.mutate(
                  { fromId: companion.id, intoId },
                  {
                    onSuccess: () => {
                      void navigate(`/companheiros/${intoId}`, { replace: true });
                    },
                  },
                );
              }}
            >
              Juntar
            </Button>
          </div>
        </div>
      </Dialog>
    </section>
  );
}

function Games({ companion }: { companion: Companion }) {
  const games = useCompanionCompletions(companion.id);
  return (
    <section aria-label="Jogos zerados juntos" className="flex flex-col gap-2">
      <h2 className="font-display text-xl">Jogos zerados juntos</h2>
      <QueryBlock query={games} label="os jogos">
        {(items) =>
          items.length === 0 ? (
            <p className="text-muted">Nenhuma conclusão registrada com {companion.name} ainda.</p>
          ) : (
            <ul aria-label="Jogos com este companheiro" className="divide-y divide-border">
              {items.map((item) => (
                <li key={item.completionId} className="flex items-center gap-3 py-2">
                  <CoverImage title={item.title} url={item.coverUrl} className="w-10 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <Link
                      to={`/biblioteca/jogo/${item.userGameId}`}
                      className="font-medium hover:text-accent hover:underline"
                    >
                      {item.title}
                    </Link>
                    <p className="text-sm text-muted">
                      {formatPartialDate({ date: item.completedOn, precision: item.precision })} ·{' '}
                      {PLAY_MODE_LABELS[item.mode]}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )
        }
      </QueryBlock>
    </section>
  );
}

/** Um companheiro: jogos zerados juntos, edição, ligação com amigo, junção e exclusão. */
export function CompanionPage() {
  const { companionId = '' } = useParams();
  const navigate = useNavigate();
  const list = useCompanions();
  const { remove } = useCompanionActions();
  const [editing, setEditing] = useState(false);
  return (
    <div className="flex flex-col gap-5">
      <Link to="/companheiros" className="text-sm text-accent hover:text-accent-hover">
        ← Salão dos Heróis
      </Link>
      <QueryBlock query={list} label="o companheiro">
        {(companions) => {
          const companion = companions.find((item) => item.id === companionId);
          if (!companion) {
            return (
              <EmptyState
                title="Companheiro não encontrado"
                description="Ele pode ter sido juntado com outro."
              />
            );
          }
          return (
            <>
              <header className="flex items-center gap-3">
                <CompanionBadge companion={companion} className="size-12 text-xl" />
                <div className="min-w-0 flex-1">
                  <h1 className="font-display text-3xl">{companionLabel(companion)}</h1>
                  <p className="text-sm text-muted">
                    {companion.completionsCount === 0
                      ? 'Ainda sem conclusões juntos'
                      : `${String(companion.completionsCount)} conclusões em ${String(companion.gamesCount)} jogos`}
                  </p>
                </div>
                {!editing && (
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setEditing(true);
                    }}
                  >
                    Editar
                  </Button>
                )}
              </header>
              {companion.note && !editing && <p>{companion.note}</p>}
              {editing && (
                <EditForm
                  companion={companion}
                  onDone={() => {
                    setEditing(false);
                  }}
                />
              )}
              <Games companion={companion} />
              <LinkSection companion={companion} />
              <MergeSection
                companion={companion}
                others={companions.filter((item) => item.id !== companion.id)}
              />
              {companion.completionsCount === 0 && (
                <div className="flex flex-col gap-2">
                  <div>
                    <Button
                      variant="danger"
                      size="sm"
                      loading={remove.isPending}
                      onClick={() => {
                        remove.mutate(companion.id, {
                          onSuccess: () => {
                            void navigate('/companheiros', { replace: true });
                          },
                        });
                      }}
                    >
                      Apagar companheiro
                    </Button>
                  </div>
                  <FormError
                    message={
                      remove.isError && isCompanionFailure(remove.error)
                        ? companionErrorMessage(remove.error)
                        : null
                    }
                  />
                </div>
              )}
            </>
          );
        }}
      </QueryBlock>
    </div>
  );
}
