'use client';

import { Check, Copy } from 'lucide-react';
import * as React from 'react';
import { strings } from '@/config/strings';
import {
  clearOtpDigitAt,
  OTP_LENGTH,
  sanitizeOtpDigits,
  splitOtpDigits,
  updateOtpDigitAt,
} from '@/lib/otp';
import { cn } from '@/lib/cn';

export interface OtpInputProps {
  id?: string;
  label: string;
  value: string;
  onChange: (nextValue: string) => void;
  error?: string;
  hint?: string;
  disabled?: boolean;
  /** Optional copy-code control (never logs or stores the OTP in Web Storage). */
  allowCopy?: boolean;
}

/**
 * Accessible 6-digit numeric OTP input:
 * - Separate visual boxes matching NearKart brand tokens
 * - Preserves leading zeros (e.g. "004291")
 * - Full paste support (including text snippets containing 6 digits)
 * - ArrowLeft / ArrowRight / Home / End / Backspace / Delete keyboard navigation
 * - Optional Copy OTP action using Clipboard API without logging or persisting values
 */
export function OtpInput({
  id,
  label,
  value,
  onChange,
  error,
  hint,
  disabled = false,
  allowCopy = true,
}: OtpInputProps) {
  const generatedId = React.useId();
  const groupId = id ?? generatedId;
  const errorId = `${groupId}-error`;
  const hintId = `${groupId}-hint`;
  const inputRefs = React.useRef<Array<HTMLInputElement | null>>([]);
  const [copied, setCopied] = React.useState(false);
  const [copyError, setCopyError] = React.useState(false);
  const digits = splitOtpDigits(value, OTP_LENGTH);
  const complete = sanitizeOtpDigits(value, OTP_LENGTH).length === OTP_LENGTH;

  React.useEffect(() => {
    if (!copied && !copyError) return;
    const timer = setTimeout(() => {
      setCopied(false);
      setCopyError(false);
    }, 2500);
    return () => clearTimeout(timer);
  }, [copied, copyError]);

  const focusIndex = (index: number) => {
    const clamped = Math.max(0, Math.min(OTP_LENGTH - 1, index));
    inputRefs.current[clamped]?.focus();
    inputRefs.current[clamped]?.select();
  };

  const handleDigitChange = (index: number, raw: string) => {
    const numeric = sanitizeOtpDigits(raw, OTP_LENGTH);
    if (!numeric) {
      onChange(clearOtpDigitAt(value, index, OTP_LENGTH));
      return;
    }
    const next = updateOtpDigitAt(value, index, numeric, OTP_LENGTH);
    onChange(next);
    const advanceTo = Math.min(OTP_LENGTH - 1, index + numeric.length);
    focusIndex(advanceTo);
  };

  const handlePaste = (index: number, event: React.ClipboardEvent<HTMLInputElement>) => {
    event.preventDefault();
    const pasted = sanitizeOtpDigits(event.clipboardData.getData('text'), OTP_LENGTH);
    if (!pasted) return;
    // If a full 6-digit code is pasted anywhere, populate from box 0.
    const startIndex = pasted.length === OTP_LENGTH ? 0 : index;
    const next = updateOtpDigitAt(value, startIndex, pasted, OTP_LENGTH);
    onChange(next);
    focusIndex(Math.min(OTP_LENGTH - 1, startIndex + pasted.length - 1));
  };

  const handleKeyDown = (index: number, event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      focusIndex(index - 1);
      return;
    }
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      focusIndex(index + 1);
      return;
    }
    if (event.key === 'Home') {
      event.preventDefault();
      focusIndex(0);
      return;
    }
    if (event.key === 'End') {
      event.preventDefault();
      focusIndex(OTP_LENGTH - 1);
      return;
    }
    if (event.key === 'Backspace') {
      event.preventDefault();
      if (digits[index]) {
        onChange(clearOtpDigitAt(value, index, OTP_LENGTH));
      } else if (index > 0) {
        onChange(clearOtpDigitAt(value, index - 1, OTP_LENGTH));
        focusIndex(index - 1);
      }
      return;
    }
    if (event.key === 'Delete') {
      event.preventDefault();
      onChange(clearOtpDigitAt(value, index, OTP_LENGTH));
    }
  };

  const handleCopy = async () => {
    const clean = sanitizeOtpDigits(value, OTP_LENGTH);
    if (!clean || typeof document === 'undefined') {
      return;
    }
    setCopyError(false);
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(clean);
        setCopied(true);
        return;
      }
    } catch {
      // Fall through to legacy textarea selection copy fallback.
    }
    try {
      const textarea = document.createElement('textarea');
      textarea.value = clean;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const succeeded = document.execCommand('copy');
      document.body.removeChild(textarea);
      if (succeeded) {
        setCopied(true);
        return;
      }
    } catch {
      // Fall through to honest visible error state without logging OTP.
    }
    setCopyError(true);
  };

  const describedBy = error ? errorId : hint ? hintId : undefined;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <label id={`${groupId}-label`} htmlFor={`${groupId}-0`} className="text-sm font-medium text-foreground">
          {label}
        </label>
        {allowCopy && complete ? (
          <button
            type="button"
            onClick={() => void handleCopy()}
            disabled={disabled}
            aria-label={copied ? strings.auth.otpCopied : strings.auth.otpCopy}
            className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-brand transition-colors hover:bg-brand-soft pointer-coarse:min-h-11 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-50"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{copied ? strings.auth.otpCopied : strings.auth.otpCopy}</span>
          </button>
        ) : null}
      </div>

      <div
        role="group"
        aria-labelledby={`${groupId}-label`}
        aria-describedby={describedBy}
        className="grid grid-cols-6 gap-2 sm:gap-2.5"
      >
        {digits.map((digit, index) => (
          <input
            key={index}
            ref={(el) => {
              inputRefs.current[index] = el;
            }}
            id={`${groupId}-${index}`}
            type="text"
            inputMode="numeric"
            pattern="\d*"
            autoComplete={index === 0 ? 'one-time-code' : 'off'}
            maxLength={OTP_LENGTH}
            value={digit}
            disabled={disabled}
            aria-label={strings.auth.otpDigitAria(index + 1, OTP_LENGTH)}
            aria-invalid={error ? 'true' : undefined}
            aria-describedby={describedBy}
            onFocus={(event) => event.currentTarget.select()}
            onChange={(event) => handleDigitChange(index, event.target.value)}
            onPaste={(event) => handlePaste(index, event)}
            onKeyDown={(event) => handleKeyDown(index, event)}
            className={cn(
              'h-12 w-full rounded-xl border bg-background text-center font-mono text-xl font-bold tabular-nums text-foreground transition-colors sm:h-14 sm:text-2xl',
              'focus-visible:border-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
              'disabled:cursor-not-allowed disabled:opacity-60',
              error
                ? 'border-danger focus-visible:border-danger focus-visible:ring-danger'
                : digit
                  ? 'border-brand bg-brand-soft'
                  : 'border-border-field',
            )}
          />
        ))}
      </div>

      {error ? (
        <p id={errorId} role="alert" className="nk-animate-message text-xs font-medium text-danger">
          {error}
        </p>
      ) : copyError ? (
        <p role="alert" className="nk-animate-message text-xs font-medium text-danger">
          {strings.auth.otpCopyFailed}
        </p>
      ) : hint ? (
        <p id={hintId} className="text-xs text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
