import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { routes } from '@/lib/routes';

export default function NotFound() {
  return (
    <section className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-4 py-20 text-center">
      <p className="text-sm font-semibold uppercase tracking-widest text-accent">404</p>
      <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight text-foreground">
        Page not found
      </h1>
      <p className="mt-3 text-sm text-secondary leading-relaxed">
        The studio or page you are looking for may have moved or is no longer available.
      </p>
      <Button className="mt-6" asChild>
        <Link href={routes.home}>Back to NearKart</Link>
      </Button>
    </section>
  );
}
