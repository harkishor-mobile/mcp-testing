import { cn } from "@/lib/utils";

export interface SectionHeadingProps {
  id?: string;
  eyebrow: string;
  title: string;
  description?: string;
  className?: string;
}

export function SectionHeading({
  id,
  eyebrow,
  title,
  description,
  className,
}: SectionHeadingProps) {
  return (
    <header className={cn("space-y-3", className)}>
      <p className="font-mono text-xs font-medium tracking-[0.08em] text-accent-text uppercase">
        {eyebrow}
      </p>
      <h2
        id={id}
        className="text-[1.75rem] leading-[1.2] font-semibold tracking-[-0.02em] text-ink lg:text-[2.25rem]"
      >
        {title}
      </h2>
      {description ? (
        <p className="max-w-prose text-[0.9375rem] leading-[1.6] text-ink-secondary sm:text-base">
          {description}
        </p>
      ) : null}
    </header>
  );
}
