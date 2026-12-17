import { useState } from 'react';
import { Link } from 'react-router';

import { STEAM_ERROR_MESSAGES, type ImportSummary } from '../../domain/integrations/types';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { FormError } from '../../shared/ui/FormError';
import { HelpTip } from '../../shared/ui/HelpTip';
import { Input } from '../../shared/ui/Input';
import { useDependencies } from '../core/dependencies-context';
import { IMPORT_GUIDE_PATH } from '../integrations/import-steps';
import { lookupNewSteamGames } from '../integrations/steam-follow-up';
import { useConnectionsHealth } from '../library/catalog-queries';
import { useQueryClient } from '@tanstack/react-query';

type Phase = 'ask' | 'reading' | 'found' | 'importing' | 'done';

/**
 * Última etapa do primeiro acesso (Fase 13E): "Traga sua biblioteca". Pulável. A Steam em um
 * clique: ler o perfil público, procurar os jogos no IGDB e perguntar uma vez se entram todos como
 * "Na fila". Só o duvidoso (sugestões e sem par) fica para revisar depois. Nada vira concluído e
 * nenhum item importado gera XP.
 */
export function OnboardingLibraryStep({ onFinish }: { onFinish: () => void }) {
  const { integrations } = useDependencies();
  const queryClient = useQueryClient();
  const health = useConnectionsHealth();
  const [phase, setPhase] = useState<Phase>('ask');
  const [profile, setProfile] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [accountId, setAccountId] = useState<string | null>(null);
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const [entered, setEntered] = useState(0);

  const unavailable =
    health.data?.find((item) => item.source === 'STEAM')?.status === 'unconfigured';

  const read = async () => {
    setPhase('reading');
    setError(null);
    try {
      const outcome = await integrations.steamConnect(profile);
      if (outcome.status === 'error') {
        setError(STEAM_ERROR_MESSAGES[outcome.code]);
        setPhase('ask');
        return;
      }
      await lookupNewSteamGames(integrations);
      const steam = (await integrations.listAccounts()).find(
        (account) => account.source === 'STEAM' && account.status !== 'DISCONNECTED',
      );
      if (!steam) {
        throw new Error('sem conta');
      }
      setAccountId(steam.id);
      setSummary(await integrations.summary(steam.id));
      setPhase('found');
    } catch {
      setError('Não foi possível ler a Steam agora. Nada foi alterado; tente de novo ou pule.');
      setPhase('ask');
    }
  };

  const enterAll = async () => {
    if (!accountId) return;
    setPhase('importing');
    setError(null);
    try {
      // Aceitar as sugestões idênticas (título e ano) é parte de "entrar todos".
      for (let batch = 0; batch < 20; batch += 1) {
        const outcome = await integrations.igdbAcceptHigh(accountId);
        if (outcome.status !== 'ok' || outcome.processed === 0 || outcome.remaining === 0) break;
      }
      const result = await integrations.accept(accountId, null, 'BACKLOG');
      setEntered(result.created + result.linkedExisting);
      setSummary(await integrations.summary(accountId));
      setPhase('done');
    } catch {
      setError(
        'Não foi possível trazer os jogos agora. Nada se perdeu; você pode continuar depois.',
      );
      setPhase('found');
    } finally {
      await queryClient.invalidateQueries();
    }
  };

  const waiting = summary ? summary.linked + summary.suggested + summary.unmatched : 0;

  return (
    <Card className="w-full max-w-xl">
      <p className="text-sm text-muted">Passo 4 de 4 · opcional</p>
      <h1 className="mt-1 font-display text-2xl">Traga sua biblioteca</h1>

      {phase === 'done' ? (
        <div className="mt-4 flex flex-col gap-3">
          <p role="status">
            Pronto: <strong>{String(entered)} jogos</strong> entraram na sua biblioteca como “Na
            fila”.
            {waiting > 0
              ? ` ${String(waiting)} esperam a sua revisão; você decide quando quiser.`
              : ''}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={onFinish}>Ir para a minha biblioteca</Button>
          </div>
        </div>
      ) : phase === 'found' || phase === 'importing' ? (
        <div className="mt-4 flex flex-col gap-3">
          <p>
            Encontramos <strong>{String(summary?.total ?? 0)} jogos</strong> na sua Steam. Entrar
            todos como “Na fila”?
          </p>
          <p className="text-sm text-muted">
            “Na fila” só diz que o jogo está na sua biblioteca. Nada vira “concluído” e nenhum jogo
            importado dá XP.
            {summary && summary.suggested + summary.unmatched > 0
              ? ` ${String(summary.suggested + summary.unmatched)} jogos ainda precisam da sua revisão e ficam esperando.`
              : ''}
          </p>
          <FormError message={error} />
          <div className="flex flex-wrap gap-2">
            <Button loading={phase === 'importing'} onClick={() => void enterAll()}>
              Entrar todos como “Na fila”
            </Button>
            <Button variant="ghost" onClick={onFinish}>
              Decidir depois
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-4 flex flex-col gap-4">
          <p className="text-muted">
            Se você joga na Steam, dá para trazer tudo em um clique. Se preferir, pule: dá para
            fazer isso depois em Configurações → Importar, e também digitar jogo a jogo.
          </p>
          {unavailable ? (
            <p role="note" className="rounded-lg border border-border p-3 text-sm text-muted">
              {STEAM_ERROR_MESSAGES.not_configured} Você pode importar depois pelo Playnite ou por
              uma planilha.
            </p>
          ) : (
            <form
              className="flex flex-col gap-3"
              onSubmit={(event) => {
                event.preventDefault();
                void read();
              }}
            >
              <div className="flex flex-col gap-1 text-sm">
                <div className="flex items-center gap-2">
                  <label htmlFor="onboarding-steam-profile">Link do seu perfil da Steam</label>
                  <HelpTip label="qual link usar">
                    Abra a Steam, clique no seu nome → Perfil e copie o endereço da barra. Os
                    “Detalhes de jogos” do perfil precisam estar públicos (pode voltar a privado
                    depois). Você não informa a senha da Steam.
                  </HelpTip>
                </div>
                <Input
                  id="onboarding-steam-profile"
                  value={profile}
                  placeholder="https://steamcommunity.com/id/seunome"
                  onChange={(event) => {
                    setProfile(event.target.value);
                  }}
                />
              </div>
              <FormError message={error} />
              <div>
                <Button
                  type="submit"
                  loading={phase === 'reading'}
                  disabled={profile.trim().length < 2}
                >
                  Ler minha Steam
                </Button>
              </div>
            </form>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <Link
              to={IMPORT_GUIDE_PATH}
              target="_blank"
              className="text-sm text-accent hover:underline"
            >
              Como importar sua biblioteca (outras opções)
            </Link>
            <Button variant="secondary" onClick={onFinish}>
              Pular por agora
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
