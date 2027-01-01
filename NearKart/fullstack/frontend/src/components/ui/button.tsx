import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/cn';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-[color,background-color,background-position,border-color,box-shadow,transform,opacity] duration-300 cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-background active:scale-[0.96] [&>svg]:shrink-0 disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        primary:
          'nk-brand-fill font-semibold text-brand-foreground shadow-nk-sm',
        secondary:
          'bg-surface-muted text-foreground border border-border hover:bg-border/60',
        accent:
          'bg-accent font-semibold text-accent-foreground shadow-nk-sm hover:bg-accent-hover hover:shadow-nk-md',
        outline:
          'border border-border-strong bg-surface text-foreground hover:border-brand hover:bg-brand-soft/50 hover:text-brand',
        ghost: 'text-foreground hover:bg-surface-muted',
        danger:
          'bg-danger text-danger-foreground shadow-nk-sm hover:bg-danger-hover hover:shadow-nk-md focus-visible:ring-danger',
      },
      size: {
        sm: 'h-9 px-3.5 text-xs rounded-md pointer-coarse:min-h-11',
        md: 'h-11 px-5 text-sm',
        lg: 'h-12 px-7 text-base rounded-xl',
        icon: 'h-11 w-11 p-0',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  isLoading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, isLoading = false, children, disabled, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        ref={ref}
        className={cn(buttonVariants({ variant, size }), className)}
        disabled={disabled || isLoading}
        aria-busy={isLoading || undefined}
        {...props}
      >
        {isLoading && !asChild ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>{children}</span>
          </>
        ) : (
          children
        )}
      </Comp>
    );
  },
);
Button.displayName = 'Button';

export { buttonVariants };
