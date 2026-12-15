import { useState } from 'react';
import { Link } from 'react-router';

import type { ParticipationInvite } from '../../domain/social/types';
import { formatPartialDate } from '../../shared/format';
import { Button } from '../../shared/ui/Button';
import { Avatar } from '../account/components/Avatar';
import { CompletionDialog } from '../journey/components/CompletionDialog';
import { COMPLETION_KIND_LABELS, PLAY_MODE_LABELS } from '../journey/labels';
import { useMyLibrary } from '../library/use-library';
import { useSocialActions } from './use-social';

/**
 * Convites de amigos que marcaram você numa conclusão (ADR-014). Aceitar não copia
 * nada: "Registrar minha própria conclusão" abre o seu formulário já preenchido com
 * o jogo, a data e o modo, e você confirma.
 */
export function ParticipationInvites({ invites }: { invites: ParticipationInvite[] }) {
  const actions = useSocialActions();
  const library = useMyLibrary();
  const [registering, setRegistering] = useState<ParticipationInvite | null>(null);
  const registeringItem = registering
    ? library.data?.find((item) => item.gameId === registering.gameId)
    : undefined;

  return (
    <>
      <ul className="flex flex-col gap-2">
        {invites.map((invite) => {
          const mine = library.data?.find((item) => item.gameId === invite.gameId);
          const pending = invite.status === 'PENDING';
          return (
            <li
              key={invite.participantId}
              className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-3"
            >
              <div className="flex items-center gap-3">
                <Avatar displayName={invite.owner.displayName} path={invite.owner.avatarPath} />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">
                    <Link to={`/u/${invite.owner.username}`} className="hover:text-accent">
                      {invite.owner.displayName}
                    </Link>{' '}
                    marcou você em <span className="font-semibold">{invite.gameTitle}</span>
                  </p>
                  <p className="text-sm text-muted">
                    {formatPartialDate(invite.completedOn)} · {PLAY_MODE_LABELS[invite.mode]} ·{' '}
                    {COMPLETION_KIND_LABELS[invite.completionKind]}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {pending ? (
                  <>
                    <Button
                      size="sm"
                      aria-label={`Confirmar participação em ${invite.gameTitle}`}
                      loading={
                        actions.respondInvite.isPending &&
                        actions.respondInvite.variables.participantId === invite.participantId
                      }
                      onClick={() => {
                        actions.respondInvite.mutate({
                          participantId: invite.participantId,
                          accept: true,
                        });
                      }}
                    >
                      Confirmar
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Recusar participação em ${invite.gameTitle}`}
                      onClick={() => {
                        actions.respondInvite.mutate({
                          participantId: invite.participantId,
                          accept: false,
                        });
                      }}
                    >
                      Recusar
                    </Button>
                  </>
                ) : (
                  <>
                    {mine ? (
                      <Button
                        size="sm"
                        aria-label={`Registrar minha própria conclusão de ${invite.gameTitle}`}
                        onClick={() => {
                          setRegistering(invite);
                        }}
                      >
                        Registrar minha própria conclusão
                      </Button>
                    ) : (
                      <p className="text-sm text-muted">
                        Para registrar a sua conclusão,{' '}
                        <Link to="/biblioteca/adicionar" className="text-accent hover:underline">
                          adicione o jogo à sua biblioteca
                        </Link>
                        .
                      </p>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Sair da participação em ${invite.gameTitle}`}
                      onClick={() => {
                        actions.respondInvite.mutate({
                          participantId: invite.participantId,
                          accept: false,
                        });
                      }}
                    >
                      Sair da participação
                    </Button>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-muted">
        Só quem confirma aparece nas conclusões do amigo, e confirmar não copia nada para a sua
        biblioteca. Quem marcou vê se você confirmou ou recusou.
      </p>
      {registering && registeringItem && (
        <CompletionDialog
          item={registeringItem}
          open
          prefill={{
            completedOn: registering.completedOn,
            kind: registering.completionKind,
            mode: registering.mode,
          }}
          onClose={() => {
            setRegistering(null);
          }}
        />
      )}
    </>
  );
}
