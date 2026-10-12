import type { TextareaHTMLAttributes } from 'react';

import { cn } from '../cn';

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        'min-h-28 w-full rounded-md border border-border-strong bg-background px-3 py-2 text-text',
        'placeholder:text-muted/70 aria-invalid:border-danger',
        'disabled:cursor-not-allowed disabled:opacity-60',
        className,
      )}
      {...props}
    />
  );
}
