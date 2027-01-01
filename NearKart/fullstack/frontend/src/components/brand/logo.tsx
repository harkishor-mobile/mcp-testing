import Image from 'next/image';
import logoMark from '@/assets/nearkart-logo.png';
import { siteConfig } from '@/config/site';
import { cn } from '@/lib/cn';

/**
 * The NearKart logo: the supplied mark on its own dark background, with the brand name beside it.
 * The one place the web app renders the logo. Set the size with a height class on `markClassName`;
 * the width follows, so the proportions never change.
 */
export function Logo({
  className,
  markClassName,
  nameClassName,
}: {
  className?: string;
  markClassName?: string;
  nameClassName?: string;
}) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      {/* Decorative: the name next to it already identifies the brand. */}
      <Image
        src={logoMark}
        alt=""
        loading="eager"
        unoptimized
        className={cn('h-9 w-auto shrink-0 rounded-lg shadow-nk-sm', markClassName)}
      />
      <span
        className={cn(
          'font-display text-xl font-semibold tracking-tight text-foreground',
          nameClassName,
        )}
      >
        {siteConfig.name}
      </span>
    </span>
  );
}
