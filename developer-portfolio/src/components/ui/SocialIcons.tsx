import { AtSign, Briefcase, Code2, Globe, Mail } from "lucide-react";
import { buttonClasses } from "@/components/ui/Button";
import { cn, isPlaceholderValue } from "@/lib/utils";
import type { SocialLink, SocialPlatform } from "@/types/portfolio";

const PLATFORM_LABELS: Record<SocialPlatform, string> = {
  github: "GitHub",
  linkedin: "LinkedIn",
  email: "Email",
  website: "Website",
  x: "X",
};

export function SocialIcon({
  platform,
  className = "size-4",
}: {
  platform: SocialPlatform;
  className?: string;
}) {
  switch (platform) {
    case "github":
      return <Code2 className={className} aria-hidden="true" />;
    case "linkedin":
      return <Briefcase className={className} aria-hidden="true" />;
    case "email":
      return <Mail className={className} aria-hidden="true" />;
    case "x":
      return <AtSign className={className} aria-hidden="true" />;
    case "website":
      return <Globe className={className} aria-hidden="true" />;
  }
}

export interface SocialLinksRowProps {
  links: readonly SocialLink[];
  className?: string;
}

export function SocialLinksRow({ links, className }: SocialLinksRowProps) {
  return (
    <ul className={cn("flex flex-wrap items-center gap-2.5", className)}>
      {links.map((link) => {
        const isPlaceholder = isPlaceholderValue(link.href);
        const label = link.label || PLATFORM_LABELS[link.platform];
        const isMail = link.platform === "email";

        return (
          <li key={`${link.platform}-${label}`}>
            {isPlaceholder ? (
              <span
                aria-label={`${label} (placeholder link)`}
                title={`${label}: ${link.href}`}
                className={buttonClasses(
                  "ghost",
                  "icon",
                  "cursor-default border border-border-default opacity-75 hover:bg-transparent hover:text-ink-secondary",
                )}
              >
                <SocialIcon platform={link.platform} className="size-4" />
              </span>
            ) : (
              <a
                href={link.href}
                target={isMail ? undefined : "_blank"}
                rel={isMail ? undefined : "noopener noreferrer"}
                aria-label={label}
                className={buttonClasses(
                  "ghost",
                  "icon",
                  "border border-border-default bg-card/70 hover:-translate-y-0.5 hover:border-accent-text hover:text-accent-text",
                )}
              >
                <SocialIcon platform={link.platform} className="size-4" />
              </a>
            )}
          </li>
        );
      })}
    </ul>
  );
}
