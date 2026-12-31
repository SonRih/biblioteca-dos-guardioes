import type { ReactNode } from 'react';

import { cn } from '../../shared/cn';

/** Uma prateleira do guarda-roupa: título, o que ela tem e os cartões. */
export function Shelf({
  id,
  title,
  text,
  className = 'grid-cols-2 xl:grid-cols-4',
  children,
}: {
  id: string;
  title: string;
  text: string;
  /** As colunas; um cartão largo ocupa duas. */
  className?: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <div>
        <h2 id={id} className="font-display text-2xl">
          {title}
        </h2>
        <p className="text-muted">{text}</p>
      </div>
      <ul className={cn('grid gap-3 sm:gap-5', className)}>{children}</ul>
    </section>
  );
}
