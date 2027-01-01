'use client';

import {
  CalendarCheck,
  CalendarClock,
  LayoutDashboard,
  ListChecks,
  Store,
  User,
  WalletCards,
} from 'lucide-react';
import * as React from 'react';
import { ProtectedRoute } from '@/components/auth/route-guard';
import { DashboardShell, type DashboardNavItem } from '@/components/layout/dashboard-shell';
import { strings } from '@/config/strings';
import { routes } from '@/lib/routes';

const ownerNavItems: DashboardNavItem[] = [
  {
    href: routes.owner.home,
    label: strings.owner.navOverview,
    icon: <LayoutDashboard className="h-4 w-4" aria-hidden="true" />,
  },
  {
    href: routes.owner.business,
    label: strings.owner.navBusiness,
    icon: <Store className="h-4 w-4" aria-hidden="true" />,
  },
  {
    href: routes.owner.services,
    label: strings.owner.navServices,
    icon: <ListChecks className="h-4 w-4" aria-hidden="true" />,
  },
  {
    href: routes.owner.availability,
    label: strings.owner.navAvailability,
    icon: <CalendarClock className="h-4 w-4" aria-hidden="true" />,
  },
  {
    href: routes.owner.bookings,
    label: strings.owner.navBookings,
    icon: <CalendarCheck className="h-4 w-4" aria-hidden="true" />,
  },
  {
    href: routes.dashboard.bookings,
    label: strings.owner.navMyBookings,
    icon: <WalletCards className="h-4 w-4" aria-hidden="true" />,
  },
  {
    href: routes.owner.profile,
    label: strings.owner.navProfile,
    icon: <User className="h-4 w-4" aria-hidden="true" />,
  },
];

export function OwnerShell({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedRoute allowedRoles={['BUSINESS_OWNER']}>
      <DashboardShell
        title={strings.owner.title}
        subtitle={strings.owner.subtitle}
        items={ownerNavItems}
      >
        {children}
      </DashboardShell>
    </ProtectedRoute>
  );
}
