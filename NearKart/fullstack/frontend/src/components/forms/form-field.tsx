'use client';

import { AlertCircle, Eye, EyeOff } from 'lucide-react';
import * as React from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { strings } from '@/config/strings';
import { cn } from '@/lib/cn';

export interface FormFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  name: string;
  error?: string;
  hint?: string;
}

/** Labelled input with linked hint and error text. Password fields get a show/hide button. */
export function FormField({ label, name, error, hint, type = 'text', className, ...props }: FormFieldProps) {
  const id = React.useId();
  const [revealed, setRevealed] = React.useState(false);
  const isPassword = type === 'password';
  const messageId = `${id}-message`;
  const message = error ?? hint;

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input
          id={id}
          name={name}
          type={isPassword && revealed ? 'text' : type}
          aria-invalid={error ? true : undefined}
          aria-describedby={message ? messageId : undefined}
          className={cn(
            'text-base sm:text-sm',
            isPassword && 'pr-12',
            error && 'border-danger focus-visible:border-danger focus-visible:ring-danger',
            className,
          )}
          {...props}
        />
        {isPassword ? (
          <button
            type="button"
            aria-label={strings.common.showField(label)}
            aria-pressed={revealed}
            onClick={() => setRevealed((current) => !current)}
            className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-lg text-muted transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            {revealed ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        ) : null}
      </div>
      {message ? (
        <p
          key={message}
          id={messageId}
          className={cn(
            'flex gap-1.5 text-xs leading-relaxed',
            error ? 'nk-animate-message font-medium text-danger' : 'text-muted',
          )}
        >
          {error ? <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" /> : null}
          <span>{message}</span>
        </p>
      ) : null}
    </div>
  );
}
