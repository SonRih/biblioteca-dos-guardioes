import { Link } from 'react-router';

import { Button } from '../../shared/ui/Button';
import { useRelationship, useSocialActions } from './use-social';

/**
 * Ação de amizade no perfil de outra pessoa (Fase 9A, ADR-056). O estado vem
 * do banco como quem olha o vê: recusa e bloqueio feitos pelo outro lado nunca
 * aparecem (para quem foi bloqueado, o perfil é o de um não amigo).
 */
export function FriendshipButton({
  userId,
  username,
  displayName,
}: {
  userId: string;
  username: string;
  displayName: string;
}) {
  const relationship = useRelationship(userId);
  const actions = useSocialActions();
  const data = relationship.data;
  if (!data || data.state === 'SELF') {
    return null;
  }

  const manage = (
    <Link to="/amigos" className="text-sm text-accent underline-offset-4 hover:underline">
      Gerenciar em Amigos
    </Link>
  );

  return (
    <div className="flex flex-wrap items-center gap-3" aria-label="Amizade">
      {data.state === 'NONE' && (
        <Button
          size="sm"
          loading={actions.request.isPending}
          onClick={() => {
            actions.request.mutate(username);
          }}
        >
          Adicionar amigo
        </Button>
      )}
      {data.state === 'OUTGOING' && (
        <>
          <span className="text-sm text-muted">Pedido enviado</span>
          {data.friendshipId && (
            <Button
              size="sm"
              variant="ghost"
              loading={actions.cancel.isPending}
              onClick={() => {
                if (data.friendshipId) actions.cancel.mutate(data.friendshipId);
              }}
            >
              Cancelar pedido
            </Button>
          )}
        </>
      )}
      {data.state === 'INCOMING' && data.friendshipId && (
        <>
          <span className="text-sm text-muted">{displayName} quer ser seu amigo.</span>
          <Button
            size="sm"
            loading={actions.respond.isPending}
            onClick={() => {
              if (data.friendshipId) {
                actions.respond.mutate({ friendshipId: data.friendshipId, accept: true });
              }
            }}
          >
            Aceitar pedido
          </Button>
        </>
      )}
      {data.state === 'FRIENDS' && (
        <>
          <span className="text-sm text-accent">Amigos</span>
          {manage}
        </>
      )}
      {data.state === 'BLOCKED' && (
        <>
          <span className="text-sm text-muted">Você bloqueou esta pessoa.</span>
          {manage}
        </>
      )}
    </div>
  );
}
