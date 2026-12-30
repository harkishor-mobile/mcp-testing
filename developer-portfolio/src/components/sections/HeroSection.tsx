import {
  ArrowDownRight,
  Code2,
  Cpu,
  Download,
  Mail,
  MapPin,
  Smartphone,
  Sparkles,
} from "lucide-react";
import { buttonClasses } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import {
  FloatingBadge,
  ImageReveal,
  ParallaxFrame,
  TextMaskReveal,
} from "@/components/ui/MotionPrimitives";
import { Reveal } from "@/components/ui/Reveal";
import { SafeImage } from "@/components/ui/SafeImage";
import { SocialLinksRow } from "@/components/ui/SocialIcons";
import { PROFILE_DATA } from "@/data/profile";
import { SKILL_CATEGORIES } from "@/data/skills";
import { isPlaceholderValue } from "@/lib/utils";

export function HeroSection() {
  const hasResume =
    Boolean(PROFILE_DATA.resumeUrl) &&
    !isPlaceholderValue(PROFILE_DATA.resumeUrl);
  const hasProfileImage =
    Boolean(PROFILE_DATA.profileImagePath) &&
    !isPlaceholderValue(PROFILE_DATA.profileImagePath);

  const nameParts = PROFILE_DATA.name.trim().split(/\s+/);
  const firstName = nameParts[0] ?? PROFILE_DATA.name;
  const restName = nameParts.slice(1).join(" ");
  const initials = nameParts
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  const badgeOne = SKILL_CATEGORIES[0]?.skills[1] ?? "Next.js";
  const badgeTwo = SKILL_CATEGORIES[0]?.skills[2] ?? "TypeScript";
  const badgeThree = SKILL_CATEGORIES[1]?.skills[2] ?? "React Native";

  const portraitFallback = (
    <div
      className="dot-grid relative flex h-full w-full flex-col items-center justify-center overflow-hidden bg-surface p-8 text-center"
      aria-label={`${PROFILE_DATA.name} editorial portrait`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 -right-12 size-44 rounded-full bg-accent/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-12 -left-12 size-44 rounded-full bg-coral/20 blur-3xl"
      />
      <div className="relative flex size-32 items-center justify-center rounded-full border border-border-strong bg-card shadow-inner sm:size-36">
        <span
          aria-hidden="true"
          className="gradient-border-frame absolute -inset-1 -z-10 rounded-full opacity-60 blur-[1px]"
        />
        <span className="font-display text-4xl font-bold tracking-[-0.04em] text-ink sm:text-5xl">
          {initials || "AM"}
        </span>
      </div>
      <p className="mt-6 font-display text-lg font-semibold text-ink">
        {PROFILE_DATA.name}
      </p>
      <p className="mt-1 font-mono text-xs text-ink-secondary">
        {PROFILE_DATA.role}
      </p>
      <div className="mt-6 inline-flex items-center gap-1.5 rounded-full border border-border-default bg-card/85 px-3 py-1 font-mono text-[0.6875rem] text-ink-secondary">
        <MapPin className="size-3 text-coral-text" aria-hidden="true" />
        <span>{PROFILE_DATA.location}</span>
      </div>
    </div>
  );

  return (
    <section
      id="home"
      aria-labelledby="hero-heading"
      className="relative scroll-mt-24 overflow-hidden pt-12 pb-16 sm:pt-16 sm:pb-24 lg:pt-20 lg:pb-28"
    >
      {/* Ambient architectural background */}
      <div
        aria-hidden="true"
        className="dot-grid pointer-events-none absolute inset-0 -z-20 [mask-image:radial-gradient(ellipse_75%_65%_at_50%_35%,#000_35%,transparent_100%)]"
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
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-[32%] -z-10 size-[340px] rounded-full blur-[120px]"
        style={{ backgroundColor: "var(--mesh-lavender)" }}
      />

      <Container>
        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-10">
          {/* Left editorial column */}
          <div className="space-y-7 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-3">
              {PROFILE_DATA.availabilityStatus ? (
                <Reveal>
                  <span className="inline-flex items-center gap-2 rounded-full border border-accent-text/25 bg-accent-subtle px-3.5 py-1.5 font-mono text-[0.7rem] font-medium tracking-[0.04em] text-accent-text">
                    <span className="relative flex size-2" aria-hidden="true">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent-text opacity-60 dark:bg-accent" />
                      <span className="relative inline-flex size-2 rounded-full bg-accent-text dark:bg-accent" />
                    </span>
                    <span>{PROFILE_DATA.availabilityStatus}</span>
                  </span>
                </Reveal>
              ) : null}

              <Reveal delay={0.05}>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-border-default bg-card/65 px-3 py-1.5 font-mono text-[0.7rem] text-ink-secondary">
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
              className="font-display text-[3rem] leading-[0.98] font-bold tracking-[-0.04em] text-ink sm:text-[4.25rem] lg:text-[5.25rem]"
            >
              <TextMaskReveal delay={0.06}>{firstName}</TextMaskReveal>
              {restName ? (
                <TextMaskReveal
                  delay={0.14}
                  className="text-gradient-signature"
                >
                  {restName}
                </TextMaskReveal>
              ) : null}
            </h1>

            <Reveal delay={0.18}>
              <p className="max-w-xl text-base leading-[1.7] text-ink-secondary sm:text-[1.125rem]">
                {PROFILE_DATA.heroSummary}
              </p>
            </Reveal>

            <Reveal delay={0.22}>
              <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:flex-wrap sm:items-center">
                <a
                  href="#projects"
                  className={buttonClasses("primary", "lg", "w-full sm:w-auto")}
                >
                  <span>Explore Projects</span>
                  <ArrowDownRight className="size-4" aria-hidden="true" />
                </a>
                <a
                  href="#contact"
                  className={buttonClasses(
                    "secondary",
                    "lg",
                    "w-full sm:w-auto",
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
                      "lg",
                      "w-full sm:w-auto",
                    )}
                  >
                    <Download className="size-4" aria-hidden="true" />
                    <span>Resume</span>
                  </a>
                ) : null}
              </div>
            </Reveal>

            <Reveal delay={0.26}>
              <div className="flex flex-wrap items-center gap-4 pt-2">
                <SocialLinksRow links={PROFILE_DATA.socials} />
                <span
                  className="hidden h-5 w-px bg-border-default sm:inline-block"
                  aria-hidden="true"
                />
                <span className="inline-flex items-center gap-1.5 font-mono text-xs text-ink-muted">
                  <MapPin className="size-3.5 text-coral-text" aria-hidden="true" />
                  <span>{PROFILE_DATA.location}</span>
                </span>
              </div>
            </Reveal>
          </div>

          {/* Right visual showcase column */}
          <div className="relative mx-auto w-full max-w-sm sm:max-w-md lg:col-span-5 lg:max-w-none">
            <ParallaxFrame offset={20}>
              <ImageReveal delay={0.18} className="relative">
                {/* Geometric decorative frame */}
                <div
                  aria-hidden="true"
                  className="absolute -inset-3 rounded-[2.25rem] border border-dashed border-border-strong/70"
                />
                <div
                  aria-hidden="true"
                  className="gradient-border-frame absolute -right-2 -bottom-2 h-full w-full rounded-[2rem] opacity-25"
                />

                <div className="gradient-border-frame relative rounded-[2rem] p-[1.5px]">
                  <div className="relative aspect-[4/5] w-full overflow-hidden rounded-[calc(2rem-1.5px)] bg-surface">
                    {hasProfileImage && PROFILE_DATA.profileImagePath ? (
                      <SafeImage
                        src={PROFILE_DATA.profileImagePath}
                        alt={PROFILE_DATA.name}
                        fill
                        priority
                        sizes="(max-width: 1024px) 380px, 440px"
                        className="object-cover"
                        fallback={portraitFallback}
                      />
                    ) : (
                      portraitFallback
                    )}
                  </div>
                </div>

                {/* Floating tech badges */}
                <FloatingBadge
                  delay={0}
                  distance={6}
                  duration={4.8}
                  className="absolute top-6 -left-3 sm:-left-6"
                >
                  <div className="glass-panel flex items-center gap-2 rounded-2xl border px-3.5 py-2 shadow-lg">
                    <span className="flex size-7 items-center justify-center rounded-lg bg-accent-subtle text-accent-text">
                      <Code2 className="size-3.5" aria-hidden="true" />
                    </span>
                    <span className="font-mono text-xs font-semibold text-ink">
                      {badgeOne}
                    </span>
                  </div>
                </FloatingBadge>

                <FloatingBadge
                  delay={0.6}
                  distance={8}
                  duration={5.6}
                  className="absolute top-1/2 -right-3 -translate-y-1/2 sm:-right-6"
                >
                  <div className="glass-panel flex items-center gap-2 rounded-2xl border px-3.5 py-2 shadow-lg">
                    <span className="flex size-7 items-center justify-center rounded-lg bg-coral-subtle text-coral-text">
                      <Cpu className="size-3.5" aria-hidden="true" />
                    </span>
                    <span className="font-mono text-xs font-semibold text-ink">
                      {badgeTwo}
                    </span>
                  </div>
                </FloatingBadge>

                <FloatingBadge
                  delay={1.1}
                  distance={6}
                  duration={5.1}
                  className="absolute -bottom-4 left-6 sm:left-10"
                >
                  <div className="glass-panel flex items-center gap-2 rounded-2xl border px-3.5 py-2 shadow-lg">
                    <span className="flex size-7 items-center justify-center rounded-lg bg-lavender-subtle text-lavender-text">
                      <Smartphone className="size-3.5" aria-hidden="true" />
                    </span>
                    <span className="font-mono text-xs font-semibold text-ink">
                      {badgeThree}
                    </span>
                  </div>
                </FloatingBadge>
              </ImageReveal>
            </ParallaxFrame>
          </div>
        </div>
      </Container>
    </section>
  );
}
