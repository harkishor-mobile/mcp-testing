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
      className="scroll-mt-20 border-t border-border-default py-16 sm:py-20 lg:py-24"
    >
      <Container className="space-y-10">
        <Reveal>
          <SectionHeading
            id="contact-heading"
            eyebrow="07 / Contact"
            title="Get In Touch"
            description={PROFILE_DATA.contactCtaText}
          />
        </Reveal>

        <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
          <Reveal className="lg:col-span-5">
            <Card className="space-y-6">
              <div className="space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border-default bg-subtle text-accent-text">
                      <Mail className="size-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="font-mono text-xs text-ink-muted uppercase">
                        Email
                      </p>
                      <p className="break-all text-sm font-medium text-ink">
                        {PROFILE_DATA.email}
                      </p>
                    </div>
                  </div>
                  <CopyEmailButton email={PROFILE_DATA.email} />
                </div>

                <div className="flex items-start gap-3 border-t border-border-default pt-4">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border-default bg-subtle text-accent-text">
                    <MapPin className="size-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="font-mono text-xs text-ink-muted uppercase">
                      Location
                    </p>
                    <p className="text-sm font-medium text-ink">
                      {PROFILE_DATA.location}
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-3 border-t border-border-default pt-4">
                <p className="font-mono text-xs text-ink-muted uppercase">
                  Connect
                </p>
                <SocialLinksRow links={PROFILE_DATA.socials} />
              </div>
            </Card>
          </Reveal>

          <Reveal delay={0.07} className="lg:col-span-7">
            <ContactForm />
          </Reveal>
        </div>
      </Container>
    </section>
  );
}
