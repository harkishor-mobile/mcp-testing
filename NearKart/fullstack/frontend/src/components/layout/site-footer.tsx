import Link from 'next/link';
import { siteConfig } from '@/config/site';
import { routes } from '@/lib/routes';

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-surface/60">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
        <div className="sm:col-span-2">
          <p className="font-display text-lg font-semibold text-foreground">{siteConfig.name}</p>
          <p className="mt-2 max-w-md text-sm text-secondary leading-relaxed">
            {siteConfig.tagline}. Serving {siteConfig.market} · {siteConfig.currency} ($) ·{' '}
            {siteConfig.timezone}.
          </p>
        </div>
        <div>
          <p className="text-sm font-semibold text-foreground">Marketplace</p>
          <ul className="mt-3 flex flex-col gap-2 text-sm text-secondary">
            <li>
              <Link href={routes.search} className="hover:text-foreground">
                Explore Studios
              </Link>
            </li>
            <li>
              <Link href={routes.categories} className="hover:text-foreground">
                Categories
              </Link>
            </li>
            <li>
              <Link href={routes.howItWorks} className="hover:text-foreground">
                How It Works
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <p className="text-sm font-semibold text-foreground">Policies</p>
          <ul className="mt-3 flex flex-col gap-2 text-sm text-secondary">
            <li>
              <Link href={routes.policies.cancellation} className="hover:text-foreground">
                Cancellation Policy
              </Link>
            </li>
            <li>
              <Link href={routes.policies.privacy} className="hover:text-foreground">
                Privacy Policy
              </Link>
            </li>
            <li>
              <Link href={routes.policies.terms} className="hover:text-foreground">
                Terms of Service
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-border/70 px-4 py-4 text-center text-xs text-muted">
        © {new Date().getFullYear()} {siteConfig.name}. Stripe TEST mode only during development.
      </div>
    </footer>
  );
}
