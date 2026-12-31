import { AlertCircle, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

const alertVariants = cva(
  'flex gap-3 rounded-xl border p-4 text-sm leading-relaxed transition-all duration-150',
  {
    variants: {
      variant: {
        info: 'border-info/25 bg-info-soft text-foreground',
        success: 'border-success/25 bg-success-soft text-foreground',
        warning: 'border-warning/30 bg-warning-soft text-foreground',
        error: 'border-danger/30 bg-danger-soft text-foreground',
      },
    },
    defaultVariants: {
      variant: 'info',
    },
  },
);

const iconMap = {
  info: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  error: AlertCircle,
} as const;

const iconColorMap = {
  info: 'text-info',
  success: 'text-success',
  warning: 'text-warning',
  error: 'text-danger',
} as const;

export interface AlertProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof alertVariants> {
  title?: string;
}

export function Alert({ className, variant = 'info', title, children, ...props }: AlertProps) {
  const safeVariant = variant ?? 'info';
  const Icon = iconMap[safeVariant];

  return (
    <div
      role={safeVariant === 'error' ? 'alert' : 'status'}
      className={cn(alertVariants({ variant: safeVariant }), className)}
      {...props}
    >
      <Icon className={cn('mt-0.5 h-5 w-5 shrink-0', iconColorMap[safeVariant])} aria-hidden="true" />
      <div className="flex flex-col gap-0.5">
        {title ? <p className="font-semibold text-foreground">{title}</p> : null}
        <div className="text-secondary">{children}</div>
      </div>
    </div>
  );
}
