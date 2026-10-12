import { useId, type ReactNode } from 'react';

import { Card } from '../../shared/ui/Card';

interface SettingsSectionProps {
  title: string;
  description?: string;
  children: ReactNode;
}

export function SettingsSection({ title, description, children }: SettingsSectionProps) {
  const id = useId();
  return (
    <Card>
      <section aria-labelledby={id} className="flex flex-col">
        <h2 id={id} className="font-display text-xl">
          {title}
        </h2>
        {description && <p className="mt-1 text-sm text-muted">{description}</p>}
        <div className="mt-5 flex flex-col">{children}</div>
      </section>
    </Card>
  );
}
