import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';

import { titleName } from '../../domain/companions/display';
import { partnershipRank } from '../../domain/companions/partnership';
import { companionLabel, isCompanionFailure, type Companion } from '../../domain/companions/types';
import { formatDuration, formatLocalDate, formatPartialDate } from '../../shared/format';
import { Button } from '../../shared/ui/Button';
import { CoverImage } from '../../shared/ui/CoverImage';
import { Dialog } from '../../shared/ui/Dialog';
import { EmptyState } from '../../shared/ui/EmptyState';
import { FormError } from '../../shared/ui/FormError';
import { Select } from '../../shared/ui/Select';
import { useFriends } from '../friends/use-social';
import { PLAY_MODE_LABELS } from '../journey/labels';
import { QueryBlock } from '../stats/parts';
import { CompanionPortrait } from './CompanionAvatar';
import { PartnershipMeter } from './PartnershipMeter';
import { HeroCharacterButton } from './CharacterButtons';
import { FriendshipBanner } from './FriendshipBanner';
import { FriendshipPath } from './FriendshipPath';
import { HeroShowcase } from './HeroShowcase';
import { HeroDialog } from './HeroDialog';
import {
  companionErrorMessage,
  useCompanionActions,
  useCompanionCompletions,
  useCompanions,
} from './use-companions';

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
    <section aria-label="Jogos zerados juntos" className="flex flex-col gap-3">
      <h2 className="font-display text-xl">Jogos zerados juntos</h2>
      <QueryBlock query={games} label="os jogos">
        {(items) => {
          if (items.length === 0) {
            return (
              <p className="text-muted">Nenhuma conclusão registrada com {companion.name} ainda.</p>
            );
          }
          // Linha do tempo por ano (sem data no fim), cada jogo abre a página dele.
          const years = new Map<string, typeof items>();
          for (const item of items) {
            const year =
              item.completedOn && item.precision !== 'UNKNOWN'
                ? item.completedOn.slice(0, 4)
                : 'Sem data';
            years.set(year, [...(years.get(year) ?? []), item]);
          }
          return (
            <ul aria-label="Jogos com este companheiro" className="flex flex-col gap-4">
              {[...years.entries()].map(([year, list]) => (
                <li key={year} className="flex flex-col gap-2">
                  <h3 className="font-display text-lg text-accent">
                    {year}
                    <span className="ml-2 text-sm text-muted">
                      {list.length === 1 ? '1 conclusão' : `${String(list.length)} conclusões`}
                    </span>
                  </h3>
                  <ul className="grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-3">
                    {list.map((item) => (
                      <li key={item.completionId} className="flex flex-col gap-1 text-sm">
                        <CoverImage title={item.title} url={item.coverUrl} className="w-full" />
                        <Link
                          to={`/biblioteca/jogo/${item.userGameId}`}
                          className="line-clamp-2 font-medium leading-snug hover:text-accent hover:underline"
                        >
                          {item.title}
                        </Link>
                        <p className="text-xs text-muted">
                          {formatPartialDate({ date: item.completedOn, precision: item.precision })}{' '}
                          · {PLAY_MODE_LABELS[item.mode]}
                        </p>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          );
        }}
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
      <Link to="/companheiros" className="text-sm text-accent hover:text-accent-hover tap">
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
              <header className="relative isolate overflow-hidden rounded-2xl border border-accent/50 bg-background xl:flex xl:min-h-[clamp(22rem,31.9vw-9rem,42rem)] xl:items-center">
                <FriendshipBanner hero={companion} />
                <div className="group relative flex w-full flex-col items-center gap-4 p-5 text-center max-xl:-mt-10 sm:flex-row sm:gap-6 sm:p-6 sm:text-left min-[150rem]:gap-10 min-[150rem]:pl-14">
                  <CompanionPortrait
                    pedestal={partnershipRank(companion.gamesCount)}
                    companion={companion}
                    className="max-w-44 shrink-0 sm:max-w-56 min-[150rem]:max-w-80"
                  />
                  <div className="flex min-w-0 flex-1 flex-col items-center gap-2 sm:items-start xl:max-w-sm">
                    <h1 className="font-display text-3xl">{companion.name}</h1>
                    {companion.nickname && <p className="text-muted">“{companion.nickname}”</p>}
                    {titleName(companion.titleKey) && (
                      <p className="font-medium text-gold">{titleName(companion.titleKey)}</p>
                    )}
                    <PartnershipMeter games={companion.gamesCount} />
                    {companion.completionsCount === 0 ? (
                      <p className="text-sm text-muted">Ainda sem conclusões juntos</p>
                    ) : (
                      <dl
                        aria-label="Resumo da parceria"
                        className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm"
                      >
                        <div>
                          <dt className="text-muted">Jogos juntos</dt>
                          <dd className="font-display text-2xl">{companion.gamesCount}</dd>
                        </div>
                        <div>
                          <dt className="text-muted">Conclusões</dt>
                          <dd className="font-display text-2xl">{companion.completionsCount}</dd>
                        </div>
                        <div>
                          <dt className="text-muted">Tempo para zerar junto</dt>
                          <dd className="font-display text-2xl">
                            {companion.withDuration > 0
                              ? formatDuration(companion.togetherSeconds)
                              : '—'}
                          </dd>
                        </div>
                        {companion.firstCompletedOn && (
                          <div>
                            <dt className="text-muted">Primeiro zeramento juntos</dt>
                            <dd className="font-display text-2xl">
                              {formatLocalDate(companion.firstCompletedOn)}
                            </dd>
                          </div>
                        )}
                      </dl>
                    )}
                    <div className="mt-2 flex flex-wrap justify-center gap-2 sm:justify-start">
                      <HeroCharacterButton hero={companion} />
                      <Button
                        variant="secondary"
                        onClick={() => {
                          setEditing(true);
                        }}
                      >
                        Editar
                      </Button>
                    </div>
                  </div>
                </div>
              </header>
              {companion.note && <p>{companion.note}</p>}
              <HeroDialog
                open={editing}
                companion={companion}
                onClose={() => {
                  setEditing(false);
                }}
              />
              <FriendshipPath companion={companion} />
              <HeroShowcase companion={companion} />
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
