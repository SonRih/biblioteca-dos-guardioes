import { REMINDER_OPTIONS_HOURS } from '../../domain/journey/active-session';
import { Select } from '../../shared/ui/Select';
import { useReminderHours } from '../timer/reminder-setting';
import { SettingsSection } from './SettingsSection';

/** Quando o app pergunta "Ainda jogando?" (ADR-060). Preferência deste aparelho. */
export function SessionReminderSection() {
  const [hours, setHours] = useReminderHours();
  return (
    <SettingsSection
      title="Lembrete de sessão"
      description="Ao abrir o app com uma sessão correndo há muito tempo, perguntamos se você ainda está jogando. Nada é pausado nem encerrado sozinho."
    >
      <label className="flex max-w-xs flex-col gap-1 text-sm">
        <span className="text-muted">Perguntar depois de</span>
        <Select
          value={hours}
          onChange={(event) => {
            setHours(Number(event.target.value));
          }}
        >
          {REMINDER_OPTIONS_HOURS.map((option) => (
            <option key={option} value={option}>
              {option} {option === 1 ? 'hora' : 'horas'} seguidas jogando
            </option>
          ))}
        </Select>
      </label>
      <p className="mt-2 text-xs text-muted">Vale só neste navegador. Padrão: 3 horas.</p>
    </SettingsSection>
  );
}
