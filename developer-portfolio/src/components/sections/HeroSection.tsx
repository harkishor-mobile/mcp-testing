import { ArrowDownRight, Download, Mail, MapPin, Sparkles } from "lucide-react";
import { IsometricWorld } from "@/components/sections/IsometricWorld";
import { buttonClasses } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { TextMaskReveal } from "@/components/ui/MotionPrimitives";
import { Reveal } from "@/components/ui/Reveal";
import { SocialLinksRow } from "@/components/ui/SocialIcons";
import { PROFILE_DATA } from "@/data/profile";
import { isPlaceholderValue } from "@/lib/utils";

export function HeroSection() {
  const hasResume =
    Boolean(PROFILE_DATA.resumeUrl) &&
    !isPlaceholderValue(PROFILE_DATA.resumeUrl);

  const nameParts = PROFILE_DATA.name.trim().split(/\s+/);
  const firstName = nameParts[0] ?? PROFILE_DATA.name;
  const restName = nameParts.slice(1).join(" ");
  const initials =
    nameParts
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "AM";

  return (
    <section
      id="home"
      aria-labelledby="hero-heading"
      className="relative scroll-mt-24 overflow-hidden pt-8 pb-16 sm:pt-12 sm:pb-20 lg:pt-14 lg:pb-24"
    >
      <div
        aria-hidden="true"
        className="dot-grid pointer-events-none absolute inset-0 -z-20 [mask-image:radial-gradient(ellipse_78%_68%_at_50%_35%,#000_35%,transparent_100%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 left-[-8%] -z-10 size-[420px] rounded-full blur-[110px]"
        style={{ backgroundColor: "var(--mesh-mint)" }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-24 right-[-10%] -z-10 size-[380px] rounded-full blur-[110px]"
        style={{ backgroundColor: "var(--mesh-coral)" }}
      />

      <Container className="space-y-8 lg:space-y-10">
        {/* Top compact identity + CTA row */}
        <div className="grid items-end gap-8 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2.5">
              {PROFILE_DATA.availabilityStatus ? (
                <Reveal>
                  <span className="hud-bracket inline-flex items-center gap-2 bg-accent-subtle px-3.5 py-1.5 font-mono text-[0.7rem] font-semibold tracking-[0.06em] text-accent-text uppercase">
                    <span className="relative flex size-2" aria-hidden="true">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent-text opacity-60 dark:bg-accent" />
                      <span className="relative inline-flex size-2 rounded-full bg-accent-text dark:bg-accent" />
                    </span>
                    <span>{PROFILE_DATA.availabilityStatus}</span>
                  </span>
                </Reveal>
              ) : null}

              <Reveal delay={0.05}>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-border-default bg-card/75 px-3 py-1.5 font-mono text-[0.7rem] text-ink-secondary">
                  <Sparkles
                    className="size-3 text-lavender-text"
                    aria-hidden="true"
                  />
                  <span>{PROFILE_DATA.role}</span>
                </span>
              </Reveal>
            </div>

            <h1
              id="hero-heading"
              className="font-display text-[2.75rem] leading-[0.98] font-bold tracking-[-0.04em] text-ink sm:text-[4rem] lg:text-[4.75rem]"
            >
              <TextMaskReveal delay={0.05}>{firstName}</TextMaskReveal>
              {restName ? (
                <TextMaskReveal
                  delay={0.12}
                  className="text-gradient-signature"
                >
                  {restName}
                </TextMaskReveal>
              ) : null}
            </h1>
          </div>

          <div className="space-y-5 lg:col-span-5">
            <Reveal delay={0.16}>
              <p className="text-[0.96875rem] leading-[1.7] text-ink-secondary sm:text-[1.03125rem]">
                {PROFILE_DATA.heroSummary}
              </p>
            </Reveal>

            <Reveal delay={0.2}>
              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                <a
                  href="#projects"
                  className={buttonClasses(
                    "primary",
                    "md",
                    "slab-3d-mint w-full sm:w-auto",
                  )}
                >
                  <span>Explore Projects</span>
                  <ArrowDownRight className="size-4" aria-hidden="true" />
                </a>
                <a
                  href="#contact"
                  className={buttonClasses(
                    "secondary",
                    "md",
                    "slab-3d w-full sm:w-auto",
                  )}
                >
                  <Mail className="size-4 text-coral-text" aria-hidden="true" />
                  <span>Contact Me</span>
                </a>
                {hasResume && PROFILE_DATA.resumeUrl ? (
                  <a
                    href={PROFILE_DATA.resumeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={buttonClasses(
                      "ghost",
                      "md",
                      "w-full sm:w-auto",
                    )}
                  >
                    <Download className="size-4" aria-hidden="true" />
                    <span>Resume</span>
                  </a>
                ) : null}
              </div>
            </Reveal>

            <Reveal delay={0.24}>
              <div className="flex flex-wrap items-center gap-3.5">
                <SocialLinksRow links={PROFILE_DATA.socials} />
                <span
                  className="hidden h-5 w-px bg-border-default sm:inline-block"
                  aria-hidden="true"
                />
                <span className="inline-flex items-center gap-1.5 font-mono text-xs text-ink-muted">
                  <MapPin
                    className="size-3.5 text-coral-text"
                    aria-hidden="true"
                  />
                  <span>{PROFILE_DATA.location}</span>
                </span>
              </div>
            </Reveal>
          </div>
        </div>

        {/* Full-Width Interactive 3D Isometric Command Deck */}
        <Reveal delay={0.22}>
          <IsometricWorld initials={initials} />
        </Reveal>
      </Container>
    </section>
  );
}
