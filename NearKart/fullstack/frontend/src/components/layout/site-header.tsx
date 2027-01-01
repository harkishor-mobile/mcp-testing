'use client';

import {
  CalendarCheck,
  LayoutDashboard,
  LogOut,
  Menu,
  Store,
  User,
} from 'lucide-react';
import { usePathname } from 'next/navigation';
import * as React from 'react';
import { Logo } from '@/components/brand/logo';
import { AppLink } from '@/components/layout/app-link';
import { UserAvatar } from '@/components/layout/user-avatar';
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
import { Skeleton } from '@/components/ui/skeleton';
import { siteConfig } from '@/config/site';
import { strings } from '@/config/strings';
import { useAuth } from '@/contexts/auth-context';
import { cn } from '@/lib/cn';
import { routes } from '@/lib/routes';

const publicLinks = [
  { href: routes.search, label: strings.nav.explore },
  { href: routes.categories, label: strings.nav.categories },
  { href: routes.howItWorks, label: strings.nav.howItWorks },
] as const;

const navLinkClass =
  'relative inline-flex min-h-11 items-center gap-1.5 rounded text-sm font-medium text-secondary transition-colors after:absolute after:inset-x-0 after:bottom-1.5 after:h-0.5 after:origin-left after:scale-x-0 after:rounded-full after:bg-accent after:transition-transform hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand aria-[current=page]:text-foreground aria-[current=page]:after:scale-x-100';
const mobileLinkClass =
  'flex min-h-11 items-center rounded-lg px-3 py-2.5 text-base font-medium text-foreground transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand aria-[current=page]:bg-brand-soft aria-[current=page]:text-brand';

export function SiteHeader() {
  const { user, status, isAuthenticated, logout } = useAuth();
  const pathname = usePathname();
  const currentPage = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`) ? ('page' as const) : undefined;
  // Until the session is restored after a page load, neither account state may be shown.
  const isRestoring = status === 'loading';
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = React.useState(false);
  const [signingOut, setSigningOut] = React.useState(false);

  const isOwner = user?.role === 'BUSINESS_OWNER';
  const handleConfirmLogout = async () => {
    setSigningOut(true);
    try {
      await logout();
    } finally {
      setSigningOut(false);
      setLogoutConfirmOpen(false);
    }
  };

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border/80 bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <AppLink
            href={routes.home}
            className="inline-flex items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            <Logo />
          </AppLink>

          <nav aria-label={strings.nav.primary} className="hidden items-center gap-6 md:flex">
            {publicLinks.map((link) => (
              <AppLink
                key={link.href}
                href={link.href}
                aria-current={currentPage(link.href)}
                className={navLinkClass}
              >
                {link.label}
              </AppLink>
            ))}
            {isAuthenticated ? (
              <AppLink
                href={routes.dashboard.bookings}
                aria-current={currentPage(routes.dashboard.bookings)}
                className={navLinkClass}
              >
                {strings.nav.myBookings}
              </AppLink>
            ) : null}
            {isAuthenticated && isOwner ? (
              <AppLink
                href={routes.owner.home}
                aria-current={currentPage(routes.owner.home)}
                className={cn(navLinkClass, 'font-semibold text-brand hover:text-brand-hover')}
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
                    className="h-11 gap-2 rounded-full pl-1.5 pr-3"
                    aria-label={strings.nav.openAccountMenu}
                  >
                    <UserAvatar user={user} />
                    <span className="max-w-28 truncate text-sm">{user.firstName}</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <div className="flex items-center gap-3 px-3 py-2">
                    <UserAvatar user={user} className="h-10 w-10 text-sm" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {`${user.firstName} ${user.lastName}`}
                      </p>
                      <p className="truncate text-xs text-muted">{user.email}</p>
                    </div>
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
                </DropdownMenuContent>
              </DropdownMenu>
            ) : isRestoring ? (
              <Skeleton className="h-9 w-32 rounded-full" />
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
            {isAuthenticated && user ? (
              <AppLink
                href={routes.dashboard.home}
                aria-label={strings.nav.dashboard}
                className="flex h-11 w-11 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                <UserAvatar user={user} className="h-9 w-9" />
              </AppLink>
            ) : null}
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" aria-label={strings.nav.openMenu}>
                  <Menu className="h-5 w-5" aria-hidden="true" />
                </Button>
              </SheetTrigger>
              <SheetContent>
                <SheetTitle>
                  <Logo />
                </SheetTitle>
                <SheetDescription>
                  {isAuthenticated && user
                    ? `${user.firstName} ${user.lastName}`
                    : siteConfig.market}
                </SheetDescription>
                <nav aria-label={strings.nav.mobile} className="mt-4 flex flex-col gap-1.5">
                  {publicLinks.map((link) => (
                    <AppLink
                      key={link.href}
                      href={link.href}
                      aria-current={currentPage(link.href)}
                      onClick={() => setMobileOpen(false)}
                      className={mobileLinkClass}
                    >
                      {link.label}
                    </AppLink>
                  ))}

                  {isAuthenticated && user ? (
                    <>
                      <div className="my-2 h-px bg-border" />
                      <AppLink
                        href={routes.dashboard.home}
                        aria-current={pathname === routes.dashboard.home ? 'page' : undefined}
                        onClick={() => setMobileOpen(false)}
                        className={mobileLinkClass}
                      >
                        {strings.nav.dashboard}
                      </AppLink>
                      <AppLink
                        href={routes.dashboard.bookings}
                        aria-current={currentPage(routes.dashboard.bookings)}
                        onClick={() => setMobileOpen(false)}
                        className={mobileLinkClass}
                      >
                        {strings.nav.myBookings}
                      </AppLink>
                      {isOwner ? (
                        <AppLink
                          href={routes.owner.home}
                          aria-current={pathname === routes.owner.home ? 'page' : undefined}
                          onClick={() => setMobileOpen(false)}
                          className={cn(mobileLinkClass, 'font-semibold text-brand hover:bg-brand-soft')}
                        >
                          {strings.nav.ownerPortal}
                        </AppLink>
                      ) : null}
                      <AppLink
                        href={isOwner ? routes.owner.profile : routes.dashboard.profile}
                        aria-current={currentPage(isOwner ? routes.owner.profile : routes.dashboard.profile)}
                        onClick={() => setMobileOpen(false)}
                        className={mobileLinkClass}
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
                      </div>
                    </>
                  ) : isRestoring ? (
                    <Skeleton className="mt-4 h-10 w-full" />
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
    </>
  );
}
