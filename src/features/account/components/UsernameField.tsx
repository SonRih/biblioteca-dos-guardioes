import { TextField } from '../../../shared/ui/Field';
import { useUsernameAvailability } from '../account-queries';
import { USERNAME_STATUS } from '../messages';

interface UsernameFieldProps {
  value: string;
  onChange: (value: string) => void;
  /** Erro de validação local ou do servidor; tem prioridade sobre o status. */
  error?: string | undefined;
}

/** Username com checagem de disponibilidade (mesma regra do banco, inclusive reservados). */
export function UsernameField({ value, onChange, error }: UsernameFieldProps) {
  const availability = useUsernameAvailability(value);
  const status = availability.data ? USERNAME_STATUS[availability.data] : null;
  const statusError = status && !status.ok ? status.text : undefined;

  return (
    <div className="flex flex-col gap-1">
      <TextField
        label="Nome de usuário"
        name="username"
        autoComplete="username"
        hint="3 a 30 caracteres: letras minúsculas, números e _."
        value={value}
        error={error ?? statusError}
        onChange={(event) => {
          onChange(event.target.value);
        }}
      />
      <p aria-live="polite" className="min-h-5 text-xs text-success">
        {!error && status?.ok ? status.text : ''}
      </p>
    </div>
  );
}
