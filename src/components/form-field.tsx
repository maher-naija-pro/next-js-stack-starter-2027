import type * as React from 'react';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type FormFieldProps = React.ComponentProps<typeof Input> & {
  id: string;
  label: React.ReactNode;
  error?: string;
  /** Displayed at the end of the label row (e.g. a link). */
  action?: React.ReactNode;
};

/** Label, input and validation message, wired together for assistive technologies. */
export function FormField({ id, label, error, action, ...props }: FormFieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <Label htmlFor={id}>{label}</Label>
        {action}
      </div>
      <Input
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        {...props}
      />
      {error && (
        <p id={`${id}-error`} className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

export function FormError({ children }: { children: React.ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">
      {children}
    </p>
  );
}
