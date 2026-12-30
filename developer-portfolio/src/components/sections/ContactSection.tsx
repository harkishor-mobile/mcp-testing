import { Mail, MapPin } from "lucide-react";
import { ContactForm } from "@/components/sections/ContactForm";
import { CopyEmailButton } from "@/components/sections/CopyEmailButton";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { SocialLinksRow } from "@/components/ui/SocialIcons";
import { PROFILE_DATA } from "@/data/profile";

export function ContactSection() {
  return (
    <section
      id="contact"
      aria-labelledby="contact-heading"
      className="relative scroll-mt-24 overflow-hidden border-t border-border-default bg-surface/60 py-20 sm:py-24 lg:py-28"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-32 left-[-8%] -z-10 size-[380px] rounded-full blur-[120px]"
        style={{ backgroundColor: "var(--mesh-mint)" }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 right-[-8%] -z-10 size-[360px] rounded-full blur-[120px]"
        style={{ backgroundColor: "var(--mesh-coral)" }}
      />

      <Container className="space-y-12">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-start lg:gap-12">
          <div className="space-y-8 lg:col-span-5">
            <Reveal>
              <SectionHeading
                id="contact-heading"
                eyebrow="07 / Contact"
                title="Let's build something"
                accentWord="remarkable"
                description={PROFILE_DATA.contactCtaText}
                tone="coral"
              />
            </Reveal>

            <Reveal delay={0.08} className="space-y-3">
              <Card className="flex flex-col gap-4 rounded-2xl p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-start gap-3.5">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-accent-text/20 bg-accent-subtle text-accent-text">
                    <Mail className="size-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-mono text-[0.6875rem] text-ink-muted uppercase">
                      Email
                    </p>
                    <p className="break-all text-sm font-semibold text-ink">
                      {PROFILE_DATA.email}
                    </p>
                  </div>
                </div>
                <CopyEmailButton email={PROFILE_DATA.email} />
              </Card>

              <Card className="flex items-start gap-3.5 rounded-2xl p-5">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-coral-text/20 bg-coral-subtle text-coral-text">
                  <MapPin className="size-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="font-mono text-[0.6875rem] text-ink-muted uppercase">
                    Location
                  </p>
                  <p className="text-sm font-semibold text-ink">
                    {PROFILE_DATA.location}
                  </p>
                </div>
              </Card>

              <Card className="space-y-3 rounded-2xl p-5">
                <p className="font-mono text-[0.6875rem] text-ink-muted uppercase">
                  Connect
                </p>
                <SocialLinksRow links={PROFILE_DATA.socials} />
              </Card>
            </Reveal>
          </div>

          <Reveal delay={0.12} className="lg:col-span-7">
            <ContactForm />
          </Reveal>
        </div>
      </Container>
    </section>
  );
}
