import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { timezoneSchema } from '../../domain/account/schemas';
import type { Settings } from '../../domain/account/types';
import { Button } from '../../shared/ui/Button';
import { Field } from '../../shared/ui/Field';
import { FormError } from '../../shared/ui/FormError';
import { Select } from '../../shared/ui/Select';
import { useToast } from '../../shared/ui/toast-context';
import { accountKeys, useCurrentUserId } from '../account/account-queries';
import { accountErrorMessage } from '../account/messages';
import { detectTimezone, listTimezones } from '../account/timezones';
import { useDependencies } from '../core/dependencies-context';
import { SettingsSection } from './SettingsSection';

export function TimezoneSection({ settings }: { settings: Settings }) {
  const deps = useDependencies();
  const userId = useCurrentUserId();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [timezone, setTimezone] = useState(settings.timezone);
  const [zones] = useState(() => listTimezones(settings.timezone));
  const detected = detectTimezone();

  const mutation = useMutation({
    mutationFn: () =>
      deps.account.updateSettings(userId, { timezone: timezoneSchema.parse(timezone) }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: accountKeys.account(userId) });
      toast.show({ tone: 'success', title: 'Fuso horário salvo.' });
    },
  });

  return (
    <SettingsSection
      title="Fuso horário"
      description="Define a data local das suas jogadas. Mudar o fuso não move o que já foi registrado."
    >
      <Field
        label="Fuso horário"
        hint={
          detected !== timezone
            ? `Seu navegador está em ${detected.replace(/_/g, ' ')}.`
            : undefined
        }
      >
        {(control) => (
          <Select
            {...control}
            value={timezone}
            onChange={(event) => {
              setTimezone(event.target.value);
            }}
          >
            {zones.map((zone) => (
              <option key={zone} value={zone}>
                {zone.replace(/_/g, ' ')}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <FormError message={mutation.isError ? accountErrorMessage(mutation.error) : null} />
      <Button
        className="mt-4 self-end"
        loading={mutation.isPending}
        disabled={timezone === settings.timezone}
        onClick={() => {
          mutation.mutate();
        }}
      >
        Salvar fuso
      </Button>
    </SettingsSection>
  );
}
