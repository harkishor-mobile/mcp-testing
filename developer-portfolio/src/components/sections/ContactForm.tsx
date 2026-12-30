"use client";

import { AlertCircle, Info, Send } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { cn } from "@/lib/utils";
import type { ContactFormValues, FormStatus } from "@/types/portfolio";

type FieldErrors = Partial<Record<keyof ContactFormValues, string>>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_MESSAGE_LENGTH = 10;

function validateValues(values: ContactFormValues): FieldErrors {
  const errors: FieldErrors = {};

  if (!values.name.trim()) {
    errors.name = "Please enter your name.";
  }

  if (!values.email.trim()) {
    errors.email = "Please enter your email address.";
  } else if (!EMAIL_PATTERN.test(values.email.trim())) {
    errors.email = "Please enter a valid email address.";
  }

  if (!values.message.trim()) {
    errors.message = "Please enter a message.";
  } else if (values.message.trim().length < MIN_MESSAGE_LENGTH) {
    errors.message = `Message must be at least ${MIN_MESSAGE_LENGTH} characters.`;
  }

  return errors;
}

const INPUT_BASE =
  "min-h-11 w-full rounded-lg border bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted transition-[border-color,box-shadow] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-card";

export function ContactForm() {
  const [values, setValues] = useState<ContactFormValues>({
    name: "",
    email: "",
    subject: "",
    message: "",
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [status, setStatus] = useState<FormStatus>({ state: "idle" });
  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const messageRef = useRef<HTMLTextAreaElement>(null);

  const updateField = (field: keyof ContactFormValues, value: string) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (status.state !== "idle") {
      setStatus({ state: "idle" });
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors = validateValues(values);
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      setStatus({
        state: "error",
        message: "Please fix the highlighted fields before submitting.",
      });
      if (nextErrors.name) {
        nameRef.current?.focus();
      } else if (nextErrors.email) {
        emailRef.current?.focus();
      } else if (nextErrors.message) {
        messageRef.current?.focus();
      }
      return;
    }

    setStatus({
      state: "error",
      message:
        "Validation passed, but no email delivery backend is configured yet. Please use the direct contact details listed beside this form.",
    });
  };

  return (
    <Card className="p-6 sm:p-8">
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="contact-name"
              className="block text-sm font-medium text-ink"
            >
              Name <span className="text-error">*</span>
            </label>
            <input
              ref={nameRef}
              id="contact-name"
              name="name"
              type="text"
              autoComplete="name"
              required
              value={values.name}
              onChange={(event) => updateField("name", event.target.value)}
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? "contact-name-error" : undefined}
              placeholder="Your name"
              className={cn(
                INPUT_BASE,
                errors.name ? "border-error" : "border-border-default",
              )}
            />
            {errors.name ? (
              <p
                id="contact-name-error"
                className="text-xs text-error"
                role="alert"
              >
                {errors.name}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="contact-email"
              className="block text-sm font-medium text-ink"
            >
              Email <span className="text-error">*</span>
            </label>
            <input
              ref={emailRef}
              id="contact-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={values.email}
              onChange={(event) => updateField("email", event.target.value)}
              aria-invalid={Boolean(errors.email)}
              aria-describedby={
                errors.email ? "contact-email-error" : undefined
              }
              placeholder="you@example.com"
              className={cn(
                INPUT_BASE,
                errors.email ? "border-error" : "border-border-default",
              )}
            />
            {errors.email ? (
              <p
                id="contact-email-error"
                className="text-xs text-error"
                role="alert"
              >
                {errors.email}
              </p>
            ) : null}
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="contact-subject"
            className="block text-sm font-medium text-ink"
          >
            Subject <span className="text-ink-muted">(optional)</span>
          </label>
          <input
            id="contact-subject"
            name="subject"
            type="text"
            value={values.subject}
            onChange={(event) => updateField("subject", event.target.value)}
            placeholder="Project inquiry or role"
            className={cn(INPUT_BASE, "border-border-default")}
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="contact-message"
            className="block text-sm font-medium text-ink"
          >
            Message <span className="text-error">*</span>
          </label>
          <textarea
            ref={messageRef}
            id="contact-message"
            name="message"
            rows={5}
            required
            value={values.message}
            onChange={(event) => updateField("message", event.target.value)}
            aria-invalid={Boolean(errors.message)}
            aria-describedby={
              errors.message ? "contact-message-error" : undefined
            }
            placeholder="Share a brief note about your message..."
            className={cn(
              INPUT_BASE,
              "resize-y",
              errors.message ? "border-error" : "border-border-default",
            )}
          />
          {errors.message ? (
            <p
              id="contact-message-error"
              className="text-xs text-error"
              role="alert"
            >
              {errors.message}
            </p>
          ) : null}
        </div>

        <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
          <p className="inline-flex items-start gap-2 text-xs text-ink-muted">
            <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            <span>Form validation active; email backend pending setup.</span>
          </p>
          <Button type="submit" variant="primary" className="w-full sm:w-auto">
            <Send className="size-4" aria-hidden="true" />
            <span>Send Message</span>
          </Button>
        </div>

        <div aria-live="polite" aria-atomic="true">
          {status.state === "error" ? (
            <p className="flex items-start gap-2 rounded-lg border border-error/30 bg-subtle p-3 text-sm text-error">
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{status.message}</span>
            </p>
          ) : null}
          {status.state === "success" ? (
            <p className="rounded-lg border border-success/30 bg-subtle p-3 text-sm text-success">
              {status.message}
            </p>
          ) : null}
        </div>
      </form>
    </Card>
  );
}
