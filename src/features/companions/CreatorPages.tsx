import { useNavigate, useParams } from 'react-router';

import { EmptyState } from '../../shared/ui/EmptyState';
import { Spinner } from '../../shared/ui/Spinner';
import { useToast } from '../../shared/ui/toast-context';
import { useAccount } from '../account/account-queries';
import { Creator } from '../characters/CreatorPage';
import { heroLook } from './figures';
import {
  companionErrorMessage,
  useCompanionActions,
  useCompanions,
  useMyLook,
  useVersionActions,
  useVersions,
} from './use-companions';

function Loading() {
  return (
    <main className="flex h-dvh items-center justify-center">
      <Spinner label="Abrindo o criador" className="size-8" />
    </main>
  );
}

/** Salva e volta, com o aviso de que deu certo. */
function useSave(companionId: string | null, back: string) {
  const { setLook } = useCompanionActions();
  const navigate = useNavigate();
  const toast = useToast();
  return {
    saving: setLook.isPending,
    error: setLook.isError ? companionErrorMessage(setLook.error) : null,
    save: (look: Parameters<typeof setLook.mutate>[0]['look']) => {
      setLook.mutate(
        { companionId, look },
        {
          onSuccess: () => {
            toast.show({ tone: 'success', title: 'Personagem salvo.' });
            void navigate(back);
          },
        },
      );
    },
  };
}

/** O personagem do próprio jogador. */
export function MyCreatorPage() {
  const account = useAccount();
  const look = useMyLook();
  const { saving, error, save } = useSave(null, '/companheiros');
  const versions = useVersions();
  const actions = useVersionActions();
  const toast = useToast();
  if (account.isPending) return <Loading />;
  const failure = actions.save.error ?? actions.remove.error ?? versions.error;
  return (
    <Creator
      title="Meu personagem"
      initial={look}
      canReset={Boolean(account.data?.settings.look)}
      saving={saving}
      error={error}
      back="/companheiros"
      saved={{
        items: versions.data ?? [],
        busy: actions.save.isPending || actions.remove.isPending,
        error: failure ? companionErrorMessage(failure) : null,
        onSave: (id, name, version, done) => {
          actions.save.mutate(
            { id, name, look: version },
            {
              onSuccess: () => {
                toast.show({
                  tone: 'success',
                  title: id ? `${name} atualizado.` : `${name} guardado.`,
                });
                done?.();
              },
            },
          );
        },
        onRemove: (id) => {
          actions.remove.mutate(id);
        },
      }}
      onSave={save}
    />
  );
}

/** O personagem de um herói do Salão. */
export function HeroCreatorPage() {
  const { companionId = '' } = useParams();
  const heroes = useCompanions();
  const back = `/companheiros/${companionId}`;
  const { saving, error, save } = useSave(companionId, back);
  const hero = heroes.data?.find((item) => item.id === companionId);
  if (heroes.isPending) return <Loading />;
  if (!hero) {
    return (
      <main className="flex min-h-dvh items-center justify-center p-6">
        <EmptyState title="Herói não encontrado" description="Volte ao Salão e escolha outro." />
      </main>
    );
  }
  return (
    <Creator
      title={`Personagem de ${hero.name}`}
      initial={heroLook(hero, heroes.data ?? [])}
      canReset={hero.look !== null}
      saving={saving}
      error={error}
      back={back}
      onSave={save}
    />
  );
}
