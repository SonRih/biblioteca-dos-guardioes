import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router';

import { Button } from '../../shared/ui/Button';
import { TextField } from '../../shared/ui/Field';
import { FormError } from '../../shared/ui/FormError';
import { useSessionState } from '../auth/session-context';
import { useDependencies } from '../core/dependencies-context';
import { DataGateNotice } from '../sync/DataGate';
import { useDataGate } from '../sync/use-sync';
import { SettingsSection } from '../settings/SettingsSection';
import { dataErrorMessage } from './messages';

export const ACCOUNT_DELETED_PATH = '/conta-excluida';

/**
 * Exclusão de conta (ADR-019): confirmação forte (digitar o username) e
 * reautenticação (senha; contas só com Google usam um login recente).
 */
export function DeleteAccountSection({ username }: { username: string }) {
  const { data } = useDependencies();
  const session = useSessionState();
  const navigate = useNavigate();
  const gate = useDataGate();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [password, setPassword] = useState('');
  const hasPassword =
    session.status === 'authenticated' && session.session.providers.includes('email');
  const confirmed = typed.trim().toLowerCase() === username.toLowerCase();

  const mutation = useMutation({
    mutationFn: () =>
      data.deleteAccount(
        hasPassword ? { confirmUsername: typed, password } : { confirmUsername: typed },
      ),
    onSuccess: () => {
      // A página pública de despedida encerra a sessão local (o servidor já a invalidou).
      // Sair daqui faria o guard da área logada levar ao login antes da navegação.
      void navigate(ACCOUNT_DELETED_PATH, { replace: true, state: { accountDeleted: true } });
    },
  });

  return (
    <SettingsSection
      title="Excluir conta"
      description="Apaga sua conta e todos os seus dados de uma vez, inclusive as imagens. Não dá para desfazer. Se quiser guardar uma cópia, exporte seus dados antes."
    >
      <DataGateNotice action="excluir" />
      {!open ? (
        <Button
          variant="danger"
          className="self-start"
          disabled={gate.blocked}
          onClick={() => {
            setOpen(true);
          }}
        >
          Quero excluir minha conta
        </Button>
      ) : (
        <form
          noValidate
          className="flex flex-col gap-4 rounded-lg border border-danger/40 p-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (confirmed && (!hasPassword || password)) {
              mutation.mutate();
            }
          }}
        >
          <FormError message={mutation.isError ? dataErrorMessage(mutation.error) : null} />
          <TextField
            label={`Digite seu nome de usuário (${username}) para confirmar`}
            name="confirmUsername"
            autoComplete="off"
            value={typed}
            onChange={(event) => {
              setTyped(event.target.value);
            }}
          />
          {hasPassword ? (
            <TextField
              label="Sua senha"
              type="password"
              name="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
              }}
            />
          ) : (
            <p className="text-sm text-muted">
              Sua conta entra pelo Google: a exclusão vale só se você tiver entrado nos últimos 10
              minutos.
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              variant="ghost"
              onClick={() => {
                setOpen(false);
                setTyped('');
                setPassword('');
                mutation.reset();
              }}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              variant="danger"
              loading={mutation.isPending}
              disabled={!confirmed || (hasPassword && !password)}
            >
              Excluir minha conta para sempre
            </Button>
          </div>
        </form>
      )}
    </SettingsSection>
  );
}
