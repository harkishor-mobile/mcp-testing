import * as React from 'react';
import { Card } from '@/components/ui/card';

export interface AuthCardProps {
  title: string;
  description?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export const authLinkClass =
  'rounded font-semibold text-brand underline-offset-4 hover:text-brand-hover hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand';

export function AuthCard({ title, description, children, footer }: AuthCardProps) {
  return (
    <Card className="nk-animate-fade-up p-6 shadow-nk-md sm:p-8">
      <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground">{title}</h1>
      {description ? (
        <p className="mt-2 text-sm leading-relaxed text-secondary">{description}</p>
      ) : null}
      <div className="mt-6">{children}</div>
      {footer ? (
        <div className="mt-6 border-t border-border pt-5 text-center text-sm text-secondary">
          {footer}
        </div>
      ) : null}
    </Card>
  );
}
