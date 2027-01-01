import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { strings } from '@/config/strings';
import { routes } from '@/lib/routes';

export default function NotFound() {
  return (
    <section className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-4 py-20 text-center">
      <p className="text-sm font-semibold uppercase tracking-widest text-accent-strong">{strings.errorPages.notFoundCode}</p>
      <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight text-foreground">
        {strings.errorPages.notFoundTitle}
      </h1>
      <p className="mt-3 text-sm text-secondary leading-relaxed">
        {strings.errorPages.notFoundText}
      </p>
      <Button className="mt-6" asChild>
        <Link href={routes.home}>{strings.errorPages.backHome}</Link>
      </Button>
    </section>
  );
}
