import { Logo } from '@/components/brand/logo';
import { AppLink } from '@/components/layout/app-link';
import { strings } from '@/config/strings';
import { routes } from '@/lib/routes';

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-surface/60">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
        <div className="sm:col-span-2">
          <Logo />
          <p className="mt-3 max-w-md text-sm text-secondary leading-relaxed">
            {strings.footer.about}
          </p>
        </div>
        <div>
          <p className="text-sm font-semibold text-foreground">{strings.footer.marketplace}</p>
          <ul className="mt-3 flex flex-col gap-2 text-sm text-secondary">
            <li>
              <AppLink href={routes.search} className="hover:text-foreground">
                {strings.footer.exploreStudios}
              </AppLink>
            </li>
            <li>
              <AppLink href={routes.categories} className="hover:text-foreground">
                {strings.nav.categories}
              </AppLink>
            </li>
            <li>
              <AppLink href={routes.howItWorks} className="hover:text-foreground">
                {strings.nav.howItWorks}
              </AppLink>
            </li>
            <li>
              <AppLink href={routes.help} className="hover:text-foreground">
                {strings.footer.help}
              </AppLink>
            </li>
          </ul>
        </div>
        <div>
          <p className="text-sm font-semibold text-foreground">{strings.footer.policies}</p>
          <ul className="mt-3 flex flex-col gap-2 text-sm text-secondary">
            <li>
              <AppLink href={routes.policies.cancellation} className="hover:text-foreground">
                {strings.footer.cancellation}
              </AppLink>
            </li>
            <li>
              <AppLink href={routes.policies.privacy} className="hover:text-foreground">
                {strings.footer.privacy}
              </AppLink>
            </li>
            <li>
              <AppLink href={routes.policies.terms} className="hover:text-foreground">
                {strings.footer.terms}
              </AppLink>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-border/70 px-4 py-4 text-center text-xs text-muted">
        {strings.footer.copyright(new Date().getFullYear())}
      </div>
    </footer>
  );
}
