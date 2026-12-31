'use client';

import {
  CalendarCheck,
  LayoutDashboard,
  LogOut,
  Menu,
  Sparkles,
  Store,
  User,
} from 'lucide-react';
import * as React from 'react';
import { AppLink } from '@/components/layout/app-link';
import { ThemeToggle } from '@/components/layout/theme-toggle';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { siteConfig } from '@/config/site';
import { strings } from '@/config/strings';
import { useAuth } from '@/contexts/auth-context';
import { routes } from '@/lib/routes';

const publicLinks = [
  { href: routes.search, label: strings.nav.explore },
  { href: routes.categories, label: strings.nav.categories },
  { href: routes.howItWorks, label: strings.nav.howItWorks },
] as const;

export function SiteHeader() {
  const { user, isAuthenticated, logout, logoutAll } = useAuth();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = React.useState(false);
  const [logoutAllConfirmOpen, setLogoutAllConfirmOpen] = React.useState(false);
  const [signingOut, setSigningOut] = React.useState(false);

  const isOwner = user?.role === 'BUSINESS_OWNER';
  const initials = user
    ? `${user.firstName.charAt(0)}${user.lastName.charAt(0)}`.toUpperCase()
    : '';

  const handleConfirmLogout = async () => {
    setSigningOut(true);
    try {
      await logout();
    } finally {
      setSigningOut(false);
      setLogoutConfirmOpen(false);
    }
  };

  const handleConfirmLogoutAll = async () => {
    setSigningOut(true);
    try {
      await logoutAll();
    } finally {
      setSigningOut(false);
      setLogoutAllConfirmOpen(false);
    }
  };

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border/80 bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <AppLink
            href={routes.home}
            className="inline-flex items-center gap-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand text-brand-foreground shadow-nk-sm">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="font-display text-xl font-semibold tracking-tight text-foreground">
              {siteConfig.name}
            </span>
          </AppLink>

          <nav aria-label={strings.nav.primary} className="hidden items-center gap-6 md:flex">
            {publicLinks.map((link) => (
              <AppLink
                key={link.href}
                href={link.href}
                className="text-sm font-medium text-secondary transition-colors hover:text-foreground"
              >
                {link.label}
              </AppLink>
            ))}
            {isAuthenticated ? (
              <AppLink
                href={routes.dashboard.bookings}
                className="text-sm font-medium text-secondary transition-colors hover:text-foreground"
              >
                {strings.nav.myBookings}
              </AppLink>
            ) : null}
            {isAuthenticated && isOwner ? (
              <AppLink
                href={routes.owner.home}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand transition-colors hover:text-brand-hover"
              >
                <Store className="h-4 w-4" aria-hidden="true" />
                {strings.nav.ownerPortal}
              </AppLink>
            ) : null}
          </nav>

          <div className="hidden items-center gap-2 md:flex">
            <ThemeToggle />
            {isAuthenticated && user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-2 rounded-full pl-1.5 pr-3"
                    aria-label={strings.nav.openAccountMenu}
                  >
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-soft text-xs font-semibold text-brand">
                      {initials}
                    </span>
                    <span className="max-w-28 truncate text-sm">{user.firstName}</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <div className="px-3 py-2">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {user.firstName} {user.lastName}
                    </p>
                    <p className="truncate text-xs text-muted">{user.email}</p>
                  </div>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <AppLink href={routes.dashboard.home}>
                      <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                      {strings.nav.dashboard}
                    </AppLink>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <AppLink href={routes.dashboard.bookings}>
                      <CalendarCheck className="h-4 w-4" aria-hidden="true" />
                      {strings.nav.myBookings}
                    </AppLink>
                  </DropdownMenuItem>
                  {isOwner ? (
                    <DropdownMenuItem asChild>
                      <AppLink href={routes.owner.home}>
                        <Store className="h-4 w-4" aria-hidden="true" />
                        {strings.nav.ownerPortal}
                      </AppLink>
                    </DropdownMenuItem>
                  ) : null}
                  <DropdownMenuItem asChild>
                    <AppLink href={isOwner ? routes.owner.profile : routes.dashboard.profile}>
                      <User className="h-4 w-4" aria-hidden="true" />
                      {strings.nav.profile}
                    </AppLink>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={() => setLogoutConfirmOpen(true)}>
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    {strings.nav.signOut}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="text-danger focus:text-danger"
                    onSelect={() => setLogoutAllConfirmOpen(true)}
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    {strings.nav.signOutAll}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <>
                <Button variant="ghost" size="sm" asChild>
                  <AppLink href={routes.auth.login}>{strings.common.signIn}</AppLink>
                </Button>
                <Button variant="primary" size="sm" asChild>
                  <AppLink href={routes.auth.register}>{strings.nav.join}</AppLink>
                </Button>
              </>
            )}
          </div>

          <div className="flex items-center gap-1 md:hidden">
            <ThemeToggle />
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" aria-label={strings.nav.openMenu}>
                  <Menu className="h-5 w-5" aria-hidden="true" />
                </Button>
              </SheetTrigger>
              <SheetContent>
                <SheetTitle>{siteConfig.name}</SheetTitle>
                <SheetDescription>
                  {isAuthenticated && user
                    ? `${user.firstName} ${user.lastName} · ${user.role.replace('_', ' ')}`
                    : siteConfig.market}
                </SheetDescription>
                <nav aria-label={strings.nav.mobile} className="mt-4 flex flex-col gap-1.5">
                  {publicLinks.map((link) => (
                    <AppLink
                      key={link.href}
                      href={link.href}
                      onClick={() => setMobileOpen(false)}
                      className="rounded-lg px-3 py-2.5 text-base font-medium text-foreground transition-colors hover:bg-surface-muted"
                    >
                      {link.label}
                    </AppLink>
                  ))}

                  {isAuthenticated && user ? (
                    <>
                      <div className="my-2 h-px bg-border" />
                      <AppLink
                        href={routes.dashboard.bookings}
                        onClick={() => setMobileOpen(false)}
                        className="rounded-lg px-3 py-2.5 text-base font-medium text-foreground transition-colors hover:bg-surface-muted"
                      >
                        {strings.nav.myBookings}
                      </AppLink>
                      {isOwner ? (
                        <AppLink
                          href={routes.owner.home}
                          onClick={() => setMobileOpen(false)}
                          className="rounded-lg px-3 py-2.5 text-base font-semibold text-brand transition-colors hover:bg-brand-soft"
                        >
                          {strings.nav.ownerPortal}
                        </AppLink>
                      ) : null}
                      <AppLink
                        href={isOwner ? routes.owner.profile : routes.dashboard.profile}
                        onClick={() => setMobileOpen(false)}
                        className="rounded-lg px-3 py-2.5 text-base font-medium text-foreground transition-colors hover:bg-surface-muted"
                      >
                        {strings.nav.profile}
                      </AppLink>
                      <div className="mt-3 flex flex-col gap-2 border-t border-border pt-3">
                        <Button
                          variant="outline"
                          onClick={() => {
                            setMobileOpen(false);
                            setLogoutConfirmOpen(true);
                          }}
                        >
                          {strings.nav.signOut}
                        </Button>
                        <Button
                          variant="ghost"
                          className="text-danger hover:text-danger"
                          onClick={() => {
                            setMobileOpen(false);
                            setLogoutAllConfirmOpen(true);
                          }}
                        >
                          {strings.nav.signOutAll}
                        </Button>
                      </div>
                    </>
                  ) : (
                    <div className="mt-4 flex flex-col gap-2 border-t border-border pt-4">
                      <Button variant="outline" asChild onClick={() => setMobileOpen(false)}>
                        <AppLink href={routes.auth.login}>{strings.common.signIn}</AppLink>
                      </Button>
                      <Button variant="primary" asChild onClick={() => setMobileOpen(false)}>
                        <AppLink href={routes.auth.register}>{strings.nav.join}</AppLink>
                      </Button>
                    </div>
                  )}
                </nav>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </header>

      <ConfirmDialog
        open={logoutConfirmOpen}
        onOpenChange={setLogoutConfirmOpen}
        title={strings.nav.signOutTitle}
        description={strings.nav.signOutDescription}
        confirmLabel={strings.nav.signOut}
        isLoading={signingOut}
        onConfirm={handleConfirmLogout}
      />

      <ConfirmDialog
        open={logoutAllConfirmOpen}
        onOpenChange={setLogoutAllConfirmOpen}
        title={strings.nav.signOutAllTitle}
        description={strings.nav.signOutAllDescription}
        confirmLabel={strings.nav.signOutAllConfirm}
        destructive
        isLoading={signingOut}
        onConfirm={handleConfirmLogoutAll}
      />
    </>
  );
}
