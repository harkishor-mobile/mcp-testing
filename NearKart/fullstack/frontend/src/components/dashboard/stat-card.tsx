import { ArrowRight, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/cn';

const tones = {
  brand: 'bg-brand-soft text-brand',
  accent: 'bg-accent-soft text-accent-strong',
  warning: 'bg-warning-soft text-warning',
  info: 'bg-info-soft text-info',
} as const;

/** A number that opens the list it counts. */
export function StatCard({
  href,
  icon: Icon,
  label,
  value,
  tone,
  isPending = false,
}: {
  href: string;
  icon: LucideIcon;
  label: string;
  value: React.ReactNode;
  tone: keyof typeof tones;
  isPending?: boolean;
}) {
  return (
    <Link
      href={href}
      className="nk-lift group flex flex-col gap-3 rounded-2xl border border-border bg-surface p-3.5 shadow-nk-sm sm:p-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
    >
      <span className="flex items-center justify-between gap-2">
        <span
          className={cn(
            'flex h-10 w-10 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-110',
            tones[tone],
          )}
        >
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <ArrowRight
          className="h-4 w-4 text-muted transition-[color,transform] duration-300 group-hover:translate-x-1 group-hover:text-brand"
          aria-hidden="true"
        />
      </span>
      <span>
        {isPending ? (
          <Skeleton className="h-9 w-12" />
        ) : (
          <span className="block text-3xl font-semibold tabular-nums leading-9 text-foreground">
            {value}
          </span>
        )}
        <span className="mt-0.5 block text-xs font-medium sm:text-sm text-secondary">{label}</span>
      </span>
    </Link>
  );
}
