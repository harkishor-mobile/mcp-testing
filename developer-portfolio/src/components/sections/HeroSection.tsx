import { ArrowDownRight, Download, Mail } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { Reveal } from "@/components/ui/Reveal";
import { SocialLinksRow } from "@/components/ui/SocialIcons";
import { PROFILE_DATA } from "@/data/profile";
import { isPlaceholderValue } from "@/lib/utils";

export function HeroSection() {
  const hasResume =
    Boolean(PROFILE_DATA.resumeUrl) &&
    !isPlaceholderValue(PROFILE_DATA.resumeUrl);

  return (
    <section
      id="home"
      aria-labelledby="hero-heading"
      className="scroll-mt-20 py-14 sm:py-20 lg:py-24"
    >
      <Container>
        <div className="max-w-3xl space-y-6">
          {PROFILE_DATA.availabilityStatus ? (
            <Reveal>
              <Badge variant="accent" className="gap-2 py-1.5">
                <span
                  className="size-2 rounded-full bg-success"
                  aria-hidden="true"
                />
                <span>{PROFILE_DATA.availabilityStatus}</span>
              </Badge>
            </Reveal>
          ) : null}

          <Reveal delay={0.05}>
            <div className="space-y-3">
              <p className="inline-block bg-linear-to-r from-accent-text to-violet-text bg-clip-text font-mono text-xs font-medium tracking-[0.08em] text-transparent uppercase">
                {PROFILE_DATA.role}
              </p>
              <h1
                id="hero-heading"
                className="text-[2.25rem] leading-[1.1] font-bold tracking-[-0.03em] text-ink sm:text-5xl lg:text-[3.75rem]"
              >
                {PROFILE_DATA.name}
              </h1>
            </div>
          </Reveal>

          <Reveal delay={0.1}>
            <p className="max-w-prose text-[1.0625rem] leading-[1.65] text-ink-secondary sm:text-[1.125rem]">
              {PROFILE_DATA.heroSummary}
            </p>
          </Reveal>

          <Reveal delay={0.15}>
            <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:flex-wrap sm:items-center">
              <a
                href="#projects"
                className={buttonClasses("primary", "md", "w-full sm:w-auto")}
              >
                <span>View Projects</span>
                <ArrowDownRight className="size-4" aria-hidden="true" />
              </a>
              <a
                href="#contact"
                className={buttonClasses("secondary", "md", "w-full sm:w-auto")}
              >
                <Mail className="size-4" aria-hidden="true" />
                <span>Contact Me</span>
              </a>
              {hasResume && PROFILE_DATA.resumeUrl ? (
                <a
                  href={PROFILE_DATA.resumeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonClasses("ghost", "md", "w-full sm:w-auto")}
                >
                  <Download className="size-4" aria-hidden="true" />
                  <span>Resume</span>
                </a>
              ) : null}
            </div>
          </Reveal>

          <Reveal delay={0.2}>
            <SocialLinksRow links={PROFILE_DATA.socials} className="pt-2" />
          </Reveal>
        </div>
      </Container>
    </section>
  );
}
