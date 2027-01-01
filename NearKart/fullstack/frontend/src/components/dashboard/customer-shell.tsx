'use client';

import {
  CalendarCheck,
  LayoutDashboard,
  User,
} from 'lucide-react';
import * as React from 'react';
import { ProtectedRoute } from '@/components/auth/route-guard';
import { DashboardShell, type DashboardNavItem } from '@/components/layout/dashboard-shell';
import { strings } from '@/config/strings';
import { routes } from '@/lib/routes';

const customerNavItems: DashboardNavItem[] = [
  {
    href: routes.dashboard.home,
    label: strings.dashboard.navOverview,
    icon: <LayoutDashboard className="h-4 w-4" aria-hidden="true" />,
  },
  {
    href: routes.dashboard.bookings,
    label: strings.dashboard.navBookings,
    icon: <CalendarCheck className="h-4 w-4" aria-hidden="true" />,
  },
  {
    href: routes.dashboard.profile,
    label: strings.dashboard.navProfile,
    icon: <User className="h-4 w-4" aria-hidden="true" />,
  },
];

export function CustomerShell({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedRoute allowedRoles={['CUSTOMER', 'BUSINESS_OWNER']}>
      <DashboardShell
        title={strings.dashboard.title}
        subtitle={strings.dashboard.subtitle}
        items={customerNavItems}
      >
        {children}
      </DashboardShell>
    </ProtectedRoute>
  );
}
