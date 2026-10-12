import type { SelectHTMLAttributes } from 'react';

import { cn } from '../cn';

export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        'h-10 w-full rounded-md border border-border-strong bg-background px-3 text-text',
        'aria-invalid:border-danger disabled:cursor-not-allowed disabled:opacity-60',
        className,
      )}
      {...props}
    />
  );
}
