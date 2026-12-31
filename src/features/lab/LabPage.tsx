import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { PET_STAGES } from '../../domain/characters/pets';
import { Button } from '../../shared/ui/Button';
import { EmptyState } from '../../shared/ui/EmptyState';
import { Input } from '../../shared/ui/Input';
import { PageHeader } from '../../shared/ui/PageHeader';
import { Spinner } from '../../shared/ui/Spinner';
import { useToast } from '../../shared/ui/toast-context';
import { useAccount } from '../account/account-queries';
import { formatDayMonth } from '../../shared/format';
import { useDependencies } from '../core/dependencies-context';
import { useFestivals } from '../progress/use-progress';
import { SettingsSection } from '../settings/SettingsSection';
import { useLab } from './use-lab';

const LEVELS = [1, 5, 10, 20, 30, 50];
const SIZES = [
  [30, 'Pouco'],
  [200, 'Médio'],
  [1000, 'Muito'],
] as const;

/** Laboratório (ADR-098): só a conta de testes entra, e tudo aqui vale só para ela. */
export function LabPage() {
  const lab = useLab();
  if (lab.isPending) return <Spinner label="Abrindo o laboratório" className="size-8" />;
  if (!lab.data) {
    return (
      <EmptyState title="Página não encontrada" description="Volte ao Início e continue de lá." />
    );
  }
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Laboratório"
        description="Ferramentas da conta de testes. Nada daqui alcança outra conta."
      />
      <dl className="grid grid-cols-3 gap-3">
        {[
          ['Jogos', lab.data.games],
          ['Nível', lab.data.level],
          ['Prêmios', lab.data.rewards],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border border-border bg-surface p-4">
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="font-display text-2xl sm:text-3xl">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="grid gap-6 lg:grid-cols-2">
        <Seed />
        <Prizes />
        <Today today={lab.data.today} />
        <Reset />
      </div>
    </div>
  );
}

/** Pede, avisa e relê tudo: qualquer botão daqui muda várias telas. */
function useLabAction<T>(action: (input: T) => Promise<void>, done: string) {
  const queryClient = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: action,
    onSuccess: async () => {
      toast.show({ tone: 'success', title: done });
      await queryClient.invalidateQueries();
    },
    onError: async () => {
      toast.show({ tone: 'error', title: 'Não deu certo. Tente de novo.' });
      await queryClient.invalidateQueries();
    },
  });
}

function Seed() {
  const { lab, sync } = useDependencies();
  const [progress, setProgress] = useState(0);
  const seed = useLabAction(async (count: number) => {
    setProgress(0);
    await lab.seed(count, setProgress);
    await sync.syncNow();
  }, 'Dados de exemplo prontos.');
  return (
    <SettingsSection
      title="Encher com dados de exemplo"
      description="Acrescenta jogos com conclusões, notas, sessões, momentos e companheiros. Cada toque soma mais."
    >
      <div className="flex flex-wrap gap-3">
        {SIZES.map(([count, label]) => (
          <Button
            key={count}
            variant="secondary"
            loading={seed.isPending && seed.variables === count}
            disabled={seed.isPending}
            onClick={() => {
              seed.mutate(count);
            }}
          >
            {label}: {count.toLocaleString('pt-BR')} jogos
          </Button>
        ))}
      </div>
      {seed.isPending && (
        <p role="status" className="mt-4 text-sm text-muted">
          {progress.toLocaleString('pt-BR')} de {seed.variables.toLocaleString('pt-BR')} jogos
        </p>
      )}
    </SettingsSection>
  );
}

function Prizes() {
  const { lab } = useDependencies();
  const level = useLabAction((value: number) => lab.setLevel(value), 'Nível trocado.');
  const pets = useLabAction((value: number) => lab.setPetLevel(value), 'Mascotes no nível pedido.');
  const unlock = useLabAction(() => lab.unlockAll(), 'Todos os prêmios liberados.');
  return (
    <SettingsSection
      title="Nível e prêmios"
      description="O nível já vem com os prêmios dele. Para tirar prêmios, recomece a conta."
    >
      <div role="group" aria-label="Ir para o nível" className="flex flex-wrap gap-2">
        {LEVELS.map((value) => (
          <Button
            key={value}
            variant="secondary"
            size="sm"
            disabled={level.isPending}
            onClick={() => {
              level.mutate(value);
            }}
          >
            Nível {value}
          </Button>
        ))}
      </div>
      <div role="group" aria-label="Mascotes no nível" className="mt-5 flex flex-wrap gap-2">
        {PET_STAGES.map(({ from, label }) => (
          <Button
            key={from}
            variant="secondary"
            size="sm"
            disabled={pets.isPending}
            onClick={() => {
              pets.mutate(from);
            }}
          >
            Mascotes: {label.toLowerCase()} ({from})
          </Button>
        ))}
      </div>
      <Button
        className="mt-5 self-start"
        loading={unlock.isPending}
        onClick={() => {
          unlock.mutate(undefined);
        }}
      >
        Liberar todos os prêmios
      </Button>
    </SettingsSection>
  );
}

const weekBefore = (day: string) =>
  new Date(Date.parse(day) - 7 * 86_400_000).toISOString().slice(0, 10);

function Today({ today }: { today: string | null }) {
  const { lab } = useDependencies();
  const [value, setValue] = useState(today ?? '');
  const save = useLabAction((day: string | null) => lab.setToday(day), 'Data dos eventos trocada.');
  const festivals = useFestivals().data ?? [];
  const go = (day: string) => {
    setValue(day);
    save.mutate(day);
  };
  return (
    <SettingsSection
      title="Ver eventos de outra data"
      description="Vale para missões, eventos e presentes do guarda-roupa. O resto do app continua no dia de hoje."
    >
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (value) save.mutate(value);
        }}
      >
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted">Fazer de conta que é</span>
          <Input
            type="date"
            value={value}
            min="2026-01-01"
            max="2040-12-31"
            onChange={(event) => {
              setValue(event.target.value);
            }}
          />
        </label>
        <Button type="submit" loading={save.isPending} disabled={!value}>
          Usar esta data
        </Button>
        {today && (
          <Button
            variant="ghost"
            disabled={save.isPending}
            onClick={() => {
              setValue('');
              save.mutate(null);
            }}
          >
            Voltar para hoje
          </Button>
        )}
      </form>
      {festivals.length > 0 && (
        <ul aria-label="Festas dos próximos doze meses" className="mt-6 flex flex-col gap-3">
          {festivals.map((festival) => (
            <li key={festival.key} className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <span className="min-w-40 flex-1">
                {festival.name}
                <span className="block text-sm text-muted">
                  {formatDayMonth(festival.startsOn)} a {formatDayMonth(festival.endsOn)}
                  {!festival.ready && ', ainda sem prêmios'}
                </span>
              </span>
              {festival.ready && (
                <span className="flex gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={save.isPending}
                    aria-label={`${festival.name}: ir para o anúncio`}
                    onClick={() => {
                      go(weekBefore(festival.startsOn));
                    }}
                  >
                    Anúncio
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={save.isPending}
                    aria-label={`${festival.name}: ir para o primeiro dia`}
                    onClick={() => {
                      go(festival.startsOn);
                    }}
                  >
                    Primeiro dia
                  </Button>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </SettingsSection>
  );
}

function Reset() {
  const { lab, sync } = useDependencies();
  const username = useAccount().data?.profile.username ?? '';
  const [typed, setTyped] = useState('');
  const reset = useLabAction(async () => {
    await lab.reset(typed);
    // O que ficou guardado neste aparelho é da conta de antes.
    await sync.clearLocalData();
    window.location.assign('/');
  }, 'Conta de testes nova em folha.');
  return (
    <SettingsSection
      title="Recomeçar do zero"
      description="Apaga jogos, conclusões, prêmios, companheiros e amizades desta conta de testes. O login e o nome de usuário continuam. Não dá para desfazer."
    >
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          reset.mutate(undefined);
        }}
      >
        <label className="flex min-w-48 flex-1 flex-col gap-1 text-sm">
          <span className="text-muted">Digite {username} para confirmar</span>
          <Input
            value={typed}
            autoComplete="off"
            autoCapitalize="none"
            onChange={(event) => {
              setTyped(event.target.value);
            }}
          />
        </label>
        <Button
          type="submit"
          variant="danger"
          loading={reset.isPending}
          disabled={username === '' || typed.trim().toLowerCase() !== username}
        >
          Apagar tudo
        </Button>
      </form>
    </SettingsSection>
  );
}
