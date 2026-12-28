import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router';

import {
  normalizeUsernameQuery,
  USERNAME_SEARCH_MIN,
  type ProfileCard,
  type RelationshipState,
} from '../../domain/social/types';
import { cn } from '../../shared/cn';
import { formatInstantDate } from '../../shared/format';
import controles from '../../shared/arte/controles.webp';
import { Button } from '../../shared/ui/Button';
import { Dialog } from '../../shared/ui/Dialog';
import { EmptyState } from '../../shared/ui/EmptyState';
import { Input } from '../../shared/ui/Input';
import { PageHeader } from '../../shared/ui/PageHeader';
import { Skeleton } from '../../shared/ui/Skeleton';
import { useCurrentUserId } from '../account/account-queries';
import { Avatar } from '../account/components/Avatar';
import { useCompanions } from '../companions/use-companions';
import { FriendCard } from './FriendCard';
import { ParticipationInvites } from './ParticipationInvites';
import {
  useBlockedUsers,
  useFriendRequests,
  useFriends,
  useFriendsOverview,
  useParticipationInvites,
  useProfileSearch,
  useSocialActions,
} from './use-social';

type Show = 'todos' | 'jogando' | 'juntos';
const SHOW: { value: Show; label: string }[] = [
  { value: 'todos', label: 'Todos' },
  { value: 'jogando', label: 'Jogando algo' },
  { value: 'juntos', label: 'Já zeramos juntos' },
];

const SEARCH_DEBOUNCE_MS = 300;

/** Linha com o cartão mínimo (avatar, nome e @usuário) e as ações à direita. */
function PersonRow({
  person,
  detail,
  children,
}: {
  person: ProfileCard;
  detail?: string;
  children?: ReactNode;
}) {
  return (
    <li className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-surface p-3">
      <Avatar displayName={person.displayName} path={person.avatarPath} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">
          <Link to={`/u/${person.username}`} className="hover:text-accent">
            {person.displayName}
          </Link>
        </p>
        <p className="truncate text-sm text-muted">
          @{person.username}
          {detail && ` · ${detail}`}
        </p>
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </li>
  );
}

function Section({
  id,
  title,
  count,
  children,
}: {
  id: string;
  title: string;
  count?: number;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2 id={id} className="font-display text-xl">
        {title}
        {count !== undefined && count > 0 && (
          <span className="ml-2 text-base text-muted">{count}</span>
        )}
      </h2>
      {children}
    </section>
  );
}

/** Confirmação de remover ou bloquear, com o que acontece dito antes. */
function ConfirmDialog({
  person,
  kind,
  onClose,
}: {
  person: ProfileCard;
  kind: 'remove' | 'block';
  onClose: () => void;
}) {
  const actions = useSocialActions();
  const mutation = kind === 'remove' ? actions.remove : actions.block;
  return (
    <Dialog
      open
      onClose={onClose}
      title={
        kind === 'remove'
          ? `Desfazer amizade com ${person.displayName}?`
          : `Bloquear ${person.displayName}?`
      }
      description={
        kind === 'remove'
          ? 'Vocês deixam de ver o que é só para amigos. Ninguém é avisado.'
          : 'A amizade é desfeita e vocês deixam de ver o que é só para amigos um do outro. A pessoa não pode pedir amizade nem interagir com você, e não é avisada do bloqueio.'
      }
    >
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Voltar
        </Button>
        <Button
          variant="danger"
          loading={mutation.isPending}
          onClick={() => {
            mutation.mutate(person.userId, { onSuccess: onClose });
          }}
        >
          {kind === 'remove' ? 'Desfazer amizade' : 'Bloquear'}
        </Button>
      </div>
    </Dialog>
  );
}

function SearchResults({
  query,
  stateOf,
}: {
  query: string;
  stateOf: (userId: string) => RelationshipState;
}) {
  const search = useProfileSearch(query);
  const actions = useSocialActions();
  if (query.length < USERNAME_SEARCH_MIN) {
    return null;
  }
  if (search.isPending) {
    return <Skeleton className="h-16 w-full" />;
  }
  if (search.isError) {
    return <p className="text-sm text-muted">Não foi possível buscar agora.</p>;
  }
  if (search.data.length === 0) {
    return (
      <p className="text-sm text-muted">Ninguém com um nome de usuário começando por “{query}”.</p>
    );
  }
  return (
    <ul aria-label="Resultados da busca" className="flex flex-col gap-2">
      {search.data.map((person) => {
        const state = stateOf(person.userId);
        return (
          <PersonRow key={person.userId} person={person}>
            {state === 'SELF' && <span className="text-sm text-muted">Você</span>}
            {state === 'FRIENDS' && <span className="text-sm text-accent">Amigos</span>}
            {state === 'OUTGOING' && <span className="text-sm text-muted">Pedido enviado</span>}
            {state === 'BLOCKED' && <span className="text-sm text-muted">Bloqueado</span>}
            {(state === 'NONE' || state === 'INCOMING') && (
              <Button
                size="sm"
                loading={actions.request.isPending && actions.request.variables === person.username}
                aria-label={`${state === 'INCOMING' ? 'Aceitar' : 'Adicionar'} ${person.displayName}`}
                onClick={() => {
                  actions.request.mutate(person.username);
                }}
              >
                {state === 'INCOMING' ? 'Aceitar pedido' : 'Adicionar amigo'}
              </Button>
            )}
          </PersonRow>
        );
      })}
    </ul>
  );
}

/**
 * Amigos (Fase 9A, doc 10, ADR-056): busca pelo nome de usuário, pedidos
 * recebidos e enviados, amigos e bloqueados. O social é complementar: nada
 * aqui é preciso para usar a biblioteca.
 */
export function FriendsPage() {
  const userId = useCurrentUserId();
  const friends = useFriends();
  const requests = useFriendRequests();
  const blocked = useBlockedUsers();
  const invites = useParticipationInvites();
  const actions = useSocialActions();
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const [confirm, setConfirm] = useState<{ person: ProfileCard; kind: 'remove' | 'block' } | null>(
    null,
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQuery(normalizeUsernameQuery(text));
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [text]);

  const overview = useFriendsOverview();
  const heroes = useCompanions();
  const [show, setShow] = useState<Show>('todos');
  const overviewOf = (id: string) => overview.data?.find((item) => item.userId === id);
  const heroOf = (id: string) => heroes.data?.find((hero) => hero.linkedUserId === id);
  const fits = ({ userId: id }: ProfileCard, value: Show) =>
    value === 'todos' ||
    (value === 'jogando' ? Boolean(overviewOf(id)?.game) : (heroOf(id)?.gamesCount ?? 0) > 0);

  const incoming = (requests.data ?? []).filter((item) => item.direction === 'INCOMING');
  const outgoing = (requests.data ?? []).filter((item) => item.direction === 'OUTGOING');

  const stateOf = (otherId: string): RelationshipState => {
    if (otherId === userId) return 'SELF';
    if (blocked.data?.some((item) => item.userId === otherId)) return 'BLOCKED';
    if (friends.data?.some((item) => item.userId === otherId)) return 'FRIENDS';
    return requests.data?.find((item) => item.userId === otherId)?.direction ?? 'NONE';
  };

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Amigos"
        description="Quem joga com você. Amigos veem o que você deixar em “Amigos” na privacidade; o que é “Só eu” continua só seu."
      />

      <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_24rem]">
        {/* No celular, pedidos e busca vêm antes; na tela larga, ficam ao lado dos amigos. */}
        <div className="flex flex-col gap-8 xl:order-last">
          {incoming.length > 0 && (
            <Section id="titulo-recebidos" title="Pedidos recebidos" count={incoming.length}>
              <ul className="flex flex-col gap-2">
                {incoming.map((item) => (
                  <PersonRow
                    key={item.friendshipId}
                    person={item}
                    detail={formatInstantDate(item.requestedAt)}
                  >
                    <Button
                      size="sm"
                      aria-label={`Aceitar ${item.displayName}`}
                      loading={
                        actions.respond.isPending &&
                        actions.respond.variables.friendshipId === item.friendshipId
                      }
                      onClick={() => {
                        actions.respond.mutate({ friendshipId: item.friendshipId, accept: true });
                      }}
                    >
                      Aceitar
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Recusar ${item.displayName}`}
                      onClick={() => {
                        actions.respond.mutate({ friendshipId: item.friendshipId, accept: false });
                      }}
                    >
                      Recusar
                    </Button>
                  </PersonRow>
                ))}
              </ul>
              <p className="text-xs text-muted">Recusar não avisa ninguém.</p>
            </Section>
          )}

          {(invites.data?.length ?? 0) > 0 && (
            <Section
              id="titulo-convites"
              title="Convites de conclusão"
              count={invites.data?.length}
            >
              <ParticipationInvites invites={invites.data ?? []} />
            </Section>
          )}

          <Section id="titulo-buscar" title="Encontrar pessoas">
            <label className="flex max-w-md flex-col gap-1">
              <span className="text-muted">Nome de usuário</span>
              <Input
                type="search"
                value={text}
                placeholder="@nome_de_usuario"
                autoComplete="off"
                onChange={(event) => {
                  setText(event.target.value);
                }}
              />
            </label>
            <SearchResults query={query} stateOf={stateOf} />
          </Section>

          {outgoing.length > 0 && (
            <Section id="titulo-enviados" title="Pedidos enviados" count={outgoing.length}>
              <ul className="flex flex-col gap-2">
                {outgoing.map((item) => (
                  <PersonRow
                    key={item.friendshipId}
                    person={item}
                    detail={`enviado em ${formatInstantDate(item.requestedAt)}`}
                  >
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Cancelar pedido para ${item.displayName}`}
                      onClick={() => {
                        actions.cancel.mutate(item.friendshipId);
                      }}
                    >
                      Cancelar
                    </Button>
                  </PersonRow>
                ))}
              </ul>
              <p className="text-xs text-muted">Pedidos sem resposta somem depois de 30 dias.</p>
            </Section>
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-10">
          <Section id="titulo-amigos" title="Seus amigos" count={friends.data?.length}>
            {friends.isPending ? (
              <Skeleton className="h-16 w-full" />
            ) : friends.isError ? (
              <p className="text-sm text-muted">Não foi possível carregar seus amigos.</p>
            ) : friends.data.length === 0 ? (
              <EmptyState
                art={controles}
                title="Ainda ninguém por aqui"
                description="Busque alguém pelo nome de usuário. A biblioteca continua completa sem amigos."
                action={
                  <p className="text-sm text-muted">
                    Joga com alguém que não usa o app?{' '}
                    <Link to="/companheiros" className="text-accent hover:underline">
                      Cadastre no Salão dos Heróis
                    </Link>
                    .
                  </p>
                }
              />
            ) : (
              <>
                {friends.data.length > 3 && (
                  <div role="group" aria-label="Mostrar" className="flex flex-wrap gap-2">
                    {SHOW.map(({ value, label }) => (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={show === value}
                        onClick={() => {
                          setShow(value);
                        }}
                        className={cn(
                          'h-10 rounded-full border px-4 text-sm font-medium',
                          show === value
                            ? 'border-accent bg-accent/15 text-accent'
                            : 'border-border-strong text-muted hover:text-text',
                        )}
                      >
                        {label} {friends.data.filter((friend) => fits(friend, value)).length}
                      </button>
                    ))}
                  </div>
                )}
                <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,19rem),1fr))] gap-4">
                  {friends.data
                    .filter((friend) => fits(friend, show))
                    .map((friend) => (
                      <FriendCard
                        key={friend.userId}
                        friend={friend}
                        overview={overviewOf(friend.userId)}
                        hero={heroOf(friend.userId)}
                        onRemove={() => {
                          setConfirm({ person: friend, kind: 'remove' });
                        }}
                        onBlock={() => {
                          setConfirm({ person: friend, kind: 'block' });
                        }}
                      />
                    ))}
                </ul>
              </>
            )}
          </Section>

          {(blocked.data?.length ?? 0) > 0 && (
            <Section id="titulo-bloqueados" title="Bloqueados">
              <ul className="flex flex-col gap-2">
                {blocked.data?.map((item) => (
                  <PersonRow key={item.userId} person={item}>
                    <Button
                      size="sm"
                      variant="secondary"
                      aria-label={`Desbloquear ${item.displayName}`}
                      onClick={() => {
                        actions.unblock.mutate(item.userId);
                      }}
                    >
                      Desbloquear
                    </Button>
                  </PersonRow>
                ))}
              </ul>
            </Section>
          )}
        </div>
      </div>
      {confirm && (
        <ConfirmDialog
          person={confirm.person}
          kind={confirm.kind}
          onClose={() => {
            setConfirm(null);
          }}
        />
      )}
    </div>
  );
}
