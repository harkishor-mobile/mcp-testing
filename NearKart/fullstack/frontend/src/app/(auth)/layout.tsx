import { CalendarCheck, MapPin, ShieldCheck } from 'lucide-react';
import * as React from 'react';
import { Spinner } from '@/components/ui/skeleton';
import { strings } from '@/config/strings';

const points = [
  { icon: MapPin, text: strings.auth.panelLocal },
  { icon: CalendarCheck, text: strings.auth.panelPricing },
  { icon: ShieldCheck, text: strings.auth.panelCheckout },
] as const;

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="nk-hero-backdrop">
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-10 sm:px-6 sm:py-16 lg:grid-cols-2 lg:px-8">
        <aside className="hidden lg:block">
          <p className="font-display text-4xl font-semibold leading-tight tracking-tight text-foreground">
            {strings.auth.panelTitle}
          </p>
          <ul className="nk-stagger mt-8 flex flex-col gap-5">
            {points.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-4 text-sm leading-relaxed text-secondary">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </aside>
        <div className="mx-auto w-full max-w-lg">
          {/* The forms read URL parameters, which are only known in the browser. */}
          <React.Suspense
            fallback={
              <div className="flex min-h-96 items-center justify-center">
                <Spinner label={strings.common.loading} className="h-6 w-6" />
              </div>
            }
          >
            {children}
          </React.Suspense>
        </div>
      </div>
    </div>
  );
}
