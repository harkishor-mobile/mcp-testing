"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { isPlaceholderValue } from "@/lib/utils";

export interface CopyEmailButtonProps {
  email: string;
}

export function CopyEmailButton({ email }: CopyEmailButtonProps) {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  const timerRef = useRef<number | null>(null);
  const isPlaceholder = isPlaceholderValue(email);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleCopy = async () => {
    setFailed(false);
    try {
      await navigator.clipboard.writeText(email);
      setCopied(true);
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      timerRef.current = window.setTimeout(() => {
        setCopied(false);
        timerRef.current = null;
      }, 2000);
    } catch {
      setFailed(true);
    }
  };

  return (
    <div className="inline-flex items-center gap-2">
      <Button
        variant="secondary"
        size="sm"
        onClick={handleCopy}
        disabled={isPlaceholder}
        aria-label={
          isPlaceholder
            ? "Email placeholder — not yet configured"
            : copied
              ? "Email address copied"
              : "Copy email address"
        }
      >
        {copied ? (
          <>
            <Check className="size-3.5 text-success" aria-hidden="true" />
            <span>Copied</span>
          </>
        ) : (
          <>
            <Copy className="size-3.5" aria-hidden="true" />
            <span>Copy</span>
          </>
        )}
      </Button>
      {failed ? (
        <span className="text-xs text-error" role="status" aria-live="polite">
          Copy unavailable
        </span>
      ) : null}
    </div>
  );
}
