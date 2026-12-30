import { ArrowUpRight, User } from "lucide-react";
import { Container } from "@/components/ui/Container";
import {
  AnimatedCounter,
  ImageReveal,
  StaggerGroup,
  StaggerItem,
} from "@/components/ui/MotionPrimitives";
import { Reveal } from "@/components/ui/Reveal";
import { SafeImage } from "@/components/ui/SafeImage";
import { TiltCard3D } from "@/components/ui/Scene3D";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { ACHIEVEMENT_ITEMS } from "@/data/achievements";
import { PROFILE_DATA } from "@/data/profile";
import { PROJECT_ITEMS } from "@/data/projects";
import { SKILL_CATEGORIES } from "@/data/skills";
import { isPlaceholderValue } from "@/lib/utils";

const STAT_TONES = [
  { color: "text-accent-text", tone: "mint" as const },
  { color: "text-coral-text", tone: "coral" as const },
  { color: "text-lavender-text", tone: "lavender" as const },
  { color: "text-accent-text", tone: "mint" as const },
] as const;

const DEFAULT_STAT_TONE = { color: "text-accent-text", tone: "mint" as const };

export function AboutSection() {
  const hasProfileImage =
    Boolean(PROFILE_DATA.profileImagePath) &&
    !isPlaceholderValue(PROFILE_DATA.profileImagePath);
  const initials = PROFILE_DATA.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  const totalSkills = SKILL_CATEGORIES.reduce(
    (sum, category) => sum + category.skills.length,
    0,
  );
  const yearsMatch = PROFILE_DATA.highlights[0]?.value.match(/\d+/);
  const yearsValue = yearsMatch ? Number.parseInt(yearsMatch[0], 10) : 5;

  const stats = [
    { label: "Years Experience", value: yearsValue, suffix: "+" },
    { label: "Projects Built", value: PROJECT_ITEMS.length, suffix: "" },
    { label: "Core Technologies", value: totalSkills, suffix: "+" },
    { label: "Recognitions", value: ACHIEVEMENT_ITEMS.length, suffix: "" },
  ] as const;

  const profileFallback = (
    <div
      className="dot-grid flex h-full w-full flex-col items-center justify-center gap-4 bg-surface p-6 text-center text-ink-secondary"
      aria-label={
        hasProfileImage
          ? `${PROFILE_DATA.name} portrait unavailable`
          : "Profile image placeholder"
      }
    >
      <span className="slab-3d flex size-24 items-center justify-center rounded-full border-2 border-accent bg-card font-display text-3xl font-bold tracking-[-0.03em] text-accent-text">
        {hasProfileImage && initials ? (
          initials
        ) : (
          <User className="size-9" aria-hidden="true" />
        )}
      </span>
      <div className="space-y-1">
        <p className="font-display text-base font-semibold text-ink">
          {hasProfileImage ? PROFILE_DATA.name : "[PROFILE_IMAGE_PATH]"}
        </p>
        {hasProfileImage ? (
          <p className="font-mono text-xs text-ink-muted">{PROFILE_DATA.role}</p>
        ) : null}
      </div>
    </div>
  );

  return (
    <section
      id="about"
      aria-labelledby="about-heading"
      className="relative scroll-mt-24 border-t border-border-default bg-surface/60 py-20 sm:py-24 lg:py-28"
    >
      <div
        aria-hidden="true"
        className="iso-grid-floor pointer-events-none absolute inset-0 -z-10 opacity-35 [mask-image:linear-gradient(to_bottom,transparent,black_20%,black_80%,transparent)]"
      />
      <Container className="space-y-14">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <Reveal>
            <SectionHeading
              id="about-heading"
              eyebrow="01 / About"
              title="Crafting digital products with"
              accentWord="precision"
              tone="coral"
            />
          </Reveal>
          <Reveal delay={0.1}>
            <a
              href="#experience"
              className="group slab-3d inline-flex items-center gap-2 rounded-full border border-border-default bg-card px-4 py-2 font-mono text-xs font-medium tracking-[0.06em] text-ink-secondary uppercase transition-colors hover:border-accent-text hover:text-accent-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
            >
              <span>See Career Timeline</span>
              <ArrowUpRight
                className="size-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                aria-hidden="true"
              />
            </a>
          </Reveal>
        </div>

        <div className="grid gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
          {/* 3D Tilting Portrait Frame */}
          <ImageReveal className="relative mx-auto w-full max-w-sm lg:col-span-5 lg:max-w-none">
            <div
              aria-hidden="true"
              className="absolute -inset-2 -rotate-2 rounded-[2rem] border border-coral/35 bg-coral-subtle/40"
            />
            <TiltCard3D tone="coral" maxTilt={10} innerClassName="overflow-hidden p-2">
              <div className="relative aspect-square w-full overflow-hidden rounded-[1.4rem] border border-border-strong bg-card">
                {hasProfileImage && PROFILE_DATA.profileImagePath ? (
                  <SafeImage
                    src={PROFILE_DATA.profileImagePath}
                    alt={PROFILE_DATA.name}
                    fill
                    sizes="(max-width: 1024px) 380px, 460px"
                    className="object-cover"
                    fallback={profileFallback}
                  />
                ) : (
                  profileFallback
                )}
              </div>
            </TiltCard3D>
          </ImageReveal>

          {/* Editorial copy & 3D animated counters */}
          <div className="space-y-8 lg:col-span-7">
            <Reveal delay={0.08} className="space-y-5">
              {PROFILE_DATA.aboutParagraphs.map((paragraph, index) => (
                <p
                  key={paragraph}
                  className={
                    index === 0
                      ? "font-display text-xl leading-[1.45] font-medium tracking-[-0.02em] text-ink sm:text-[1.5rem]"
                      : "max-w-prose text-[0.96875rem] leading-[1.75] text-ink-secondary sm:text-base"
                  }
                >
                  {paragraph}
                </p>
              ))}
            </Reveal>

            <StaggerGroup className="grid grid-cols-2 gap-3.5 sm:grid-cols-4 sm:gap-4">
              {stats.map((stat, index) => {
                const st = STAT_TONES[index % STAT_TONES.length] ?? DEFAULT_STAT_TONE;
                return (
                  <StaggerItem key={stat.label}>
                    <TiltCard3D
                      tone={st.tone}
                      maxTilt={12}
                      innerClassName="rounded-2xl p-4 sm:p-5"
                    >
                      <AnimatedCounter
                        value={stat.value}
                        suffix={stat.suffix}
                        className={`font-display text-3xl font-bold tracking-[-0.04em] sm:text-4xl ${st.color}`}
                      />
                      <span className="mt-2 font-mono text-[0.6875rem] leading-tight text-ink-muted uppercase">
                        {stat.label}
                      </span>
                    </TiltCard3D>
                  </StaggerItem>
                );
              })}
            </StaggerGroup>

            <StaggerGroup className="grid gap-3.5 sm:grid-cols-2">
              {PROFILE_DATA.highlights.map((item) => (
                <StaggerItem key={item.label}>
                  <div className="slab-3d flex items-start justify-between gap-4 rounded-2xl border border-border-default bg-card px-5 py-4 transition-colors duration-200 hover:border-border-strong">
                    <span className="font-mono text-[0.6875rem] font-medium tracking-[0.08em] text-ink-muted uppercase">
                      {item.label}
                    </span>
                    <span className="text-right text-sm font-semibold text-ink">
                      {item.value}
                    </span>
                  </div>
                </StaggerItem>
              ))}
            </StaggerGroup>
          </div>
        </div>
      </Container>
    </section>
  );
}
