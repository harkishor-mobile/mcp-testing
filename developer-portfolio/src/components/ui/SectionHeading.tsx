import { cn } from "@/lib/utils";

export type HeadingAccent = "accent" | "coral" | "lavender";

export interface SectionHeadingProps {
  id?: string;
  eyebrow: string;
  title: string;
  accentWord?: string;
  description?: string;
  tone?: HeadingAccent;
  align?: "left" | "center";
  className?: string;
}

const TONE_CLASSES: Record<HeadingAccent, string> = {
  accent: "bg-accent-subtle/90 text-accent-text",
  coral: "bg-coral-subtle/90 text-coral-text",
  lavender: "bg-lavender-subtle/90 text-lavender-text",
};

const DOT_CLASSES: Record<HeadingAccent, string> = {
  accent: "bg-accent-text dark:bg-accent",
  coral: "bg-coral-text dark:bg-coral",
  lavender: "bg-lavender-text dark:bg-lavender",
};

export function SectionHeading({
  id,
  eyebrow,
  title,
  accentWord,
  description,
  tone = "accent",
  align = "left",
  className,
}: SectionHeadingProps) {
  return (
    <header
      className={cn(
        "space-y-4",
        align === "center" && "mx-auto max-w-2xl text-center",
        className,
      )}
    >
      <span
        className={cn(
          "hud-bracket inline-flex items-center gap-2 px-3.5 py-1.5 font-mono text-[0.6875rem] font-semibold tracking-[0.12em] uppercase",
          TONE_CLASSES[tone],
        )}
      >
        <span
          className={cn("size-1.5 rounded-full", DOT_CLASSES[tone])}
          aria-hidden="true"
        />
        <span>{eyebrow}</span>
      </span>

      <h2
        id={id}
        className="font-display text-[2rem] leading-[1.08] font-bold tracking-[-0.03em] text-ink sm:text-[2.5rem] lg:text-[3rem]"
      >
        {title}
        {accentWord ? (
          <>
            {" "}
            <span className="text-gradient-signature">{accentWord}</span>
          </>
        ) : null}
      </h2>

      {description ? (
        <p
          className={cn(
            "max-w-prose text-[0.9375rem] leading-[1.7] text-ink-secondary sm:text-[1.03125rem]",
            align === "center" && "mx-auto",
          )}
        >
          {description}
        </p>
      ) : null}
    </header>
  );
}
