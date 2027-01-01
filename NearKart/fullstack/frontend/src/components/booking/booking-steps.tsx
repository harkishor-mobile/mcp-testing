import { Check } from 'lucide-react';
import { strings } from '@/config/strings';
import { cn } from '@/lib/cn';

/** Shows where the customer is: service, time, then payment. Each step jumps to its section. */
export function BookingSteps({
  hasService,
  hasTime,
  className,
}: {
  hasService: boolean;
  hasTime: boolean;
  className?: string;
}) {
  const steps = [
    { href: '#booking-service', label: strings.booking.stepNames.service, done: hasService },
    { href: '#booking-time', label: strings.booking.stepNames.time, done: hasTime },
    { href: '#booking-summary', label: strings.booking.stepNames.pay, done: false },
  ];
  const current = steps.findIndex((step) => !step.done);

  return (
    <nav aria-label={strings.booking.stepsLabel} className={className}>
      <ol className="grid grid-cols-3 gap-2 sm:gap-3">
        {steps.map((step, index) => (
          <li key={step.href}>
            <a
              href={step.href}
              aria-current={index === current ? 'step' : undefined}
              className="group flex min-h-11 flex-col gap-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              <span className="h-1.5 overflow-hidden rounded-full bg-border">
                <span
                  className={cn(
                    'nk-brand-fill block h-full origin-left rounded-full transition-transform duration-500',
                    step.done ? 'scale-x-100' : index === current ? 'scale-x-50' : 'scale-x-0',
                  )}
                />
              </span>
              <span
                className={cn(
                  'flex items-center gap-1.5 text-xs font-semibold sm:text-sm',
                  step.done || index === current ? 'text-brand' : 'text-muted',
                )}
              >
                {step.done ? (
                  <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <span aria-hidden="true">{index + 1}</span>
                )}
                {step.label}
              </span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
