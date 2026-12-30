import { User } from "lucide-react";
import Image from "next/image";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { PROFILE_DATA } from "@/data/profile";
import { isPlaceholderValue } from "@/lib/utils";

export function AboutSection() {
  const hasProfileImage =
    Boolean(PROFILE_DATA.profileImagePath) &&
    !isPlaceholderValue(PROFILE_DATA.profileImagePath);

  return (
    <section
      id="about"
      aria-labelledby="about-heading"
      className="scroll-mt-20 border-t border-border-default py-16 sm:py-20 lg:py-24"
    >
      <Container className="space-y-10">
        <Reveal>
          <SectionHeading
            id="about-heading"
            eyebrow="01 / About"
            title="About Me"
          />
        </Reveal>

        <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
          <Reveal className="lg:col-span-4">
            <div className="relative aspect-square w-full max-w-xs overflow-hidden rounded-2xl border border-border-default bg-card">
              {hasProfileImage && PROFILE_DATA.profileImagePath ? (
                <Image
                  src={PROFILE_DATA.profileImagePath}
                  alt={PROFILE_DATA.name}
                  fill
                  sizes="(max-width: 1024px) 320px, 340px"
                  className="object-cover"
                />
              ) : (
                <div
                  className="flex h-full w-full flex-col items-center justify-center gap-3 bg-subtle p-6 text-center text-ink-muted"
                  aria-label="Profile image placeholder"
                >
                  <span className="flex size-16 items-center justify-center rounded-full border border-border-default bg-card">
                    <User className="size-7" aria-hidden="true" />
                  </span>
                  <span className="font-mono text-xs">[PROFILE_IMAGE_PATH]</span>
                </div>
              )}
            </div>
          </Reveal>

          <div className="space-y-8 lg:col-span-8">
            <Reveal delay={0.05}>
              <div className="space-y-4">
                {PROFILE_DATA.aboutParagraphs.map((paragraph) => (
                  <p
                    key={paragraph}
                    className="max-w-prose text-[0.9375rem] leading-[1.65] text-ink-secondary sm:text-base"
                  >
                    {paragraph}
                  </p>
                ))}
              </div>
            </Reveal>

            <div className="grid gap-4 sm:grid-cols-2">
              {PROFILE_DATA.highlights.map((item, index) => (
                <Reveal key={item.label} delay={0.07 * (index + 1)}>
                  <Card className="h-full p-5">
                    <p className="font-mono text-xs font-medium tracking-[0.06em] text-ink-muted uppercase">
                      {item.label}
                    </p>
                    <p className="mt-1.5 text-base font-semibold text-ink">
                      {item.value}
                    </p>
                  </Card>
                </Reveal>
              ))}
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
