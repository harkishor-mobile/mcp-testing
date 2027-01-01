'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import * as React from 'react';
import { strings } from '@/config/strings';
import { cn } from '@/lib/cn';

export interface DashboardNavItem {
  href: string;
  label: string;
  icon?: React.ReactNode;
}

export interface DashboardShellProps {
  title: string;
  subtitle?: string;
  items: DashboardNavItem[];
  children: React.ReactNode;
}

/**
 * Reusable responsive sidebar shell prepared for /dashboard/** and /owner/** (NK-14).
 */
export function DashboardShell({ title, subtitle, items, children }: DashboardShellProps) {
  const pathname = usePathname();
  // The longest match wins, so a booking's detail page highlights "My Bookings", not "Overview".
  const activeHref = items
    .map((item) => item.href)
    .filter((href) => pathname === href || pathname?.startsWith(`${href}/`))
    .sort((a, b) => b.length - a.length)[0];

  return (
    <div className="nk-shell mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 lg:flex-row lg:px-8">
      <aside className="w-full shrink-0 lg:w-64">
        <div className="rounded-2xl border border-border bg-surface p-4 shadow-nk-sm">
          <h1 className="font-display text-xl font-semibold text-foreground">{title}</h1>
          {subtitle ? <p className="mt-1 text-xs text-muted">{subtitle}</p> : null}
          <nav aria-label={strings.nav.sectionNavigation(title)} className="mt-4 grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap lg:flex-col">
            {items.map((item) => {
              const active = item.href === activeHref;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'inline-flex min-h-11 items-center gap-2.5 [&>svg]:shrink-0 rounded-lg px-3 py-2.5 text-sm font-medium transition-[color,background-color,box-shadow] duration-200 [&>svg]:transition-transform hover:[&>svg]:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
                    active
                      ? 'bg-brand-soft font-semibold text-brand shadow-[inset_3px_0_0_var(--nk-brand)]'
                      : 'text-secondary hover:bg-surface-muted hover:text-foreground',
                  )}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </aside>
      <div className="nk-animate-in min-w-0 flex-1">{children}</div>
    </div>
  );
}
