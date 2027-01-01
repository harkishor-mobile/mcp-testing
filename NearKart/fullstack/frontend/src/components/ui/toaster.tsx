'use client';

import { useTheme } from 'next-themes';
import * as React from 'react';
import { Toaster as SonnerToaster } from 'sonner';

/** Maps the toast library's own color variables to the NearKart tokens. */
const toastColors = Object.fromEntries([
  ['--normal-bg', 'var(--nk-surface-elevated)'],
  ['--normal-border', 'var(--nk-border-strong)'],
  ['--normal-text', 'var(--nk-text-primary)'],
  ...(['success', 'warning', 'info'] as const).flatMap((tone) => toneColors(tone, tone)),
  ...toneColors('error', 'danger'),
]) as React.CSSProperties;

function toneColors(name: string, token: string): Array<[string, string]> {
  return [
    [`--${name}-bg`, `var(--nk-${token}-soft)`],
    [`--${name}-border`, `color-mix(in srgb, var(--nk-${token}) 35%, transparent)`],
    [`--${name}-text`, `var(--nk-${token})`],
  ];
}

/** Toast messages in the brand colors, following the active light or dark theme. */
export function Toaster() {
  const { resolvedTheme } = useTheme();
  return (
    <SonnerToaster
      theme={resolvedTheme === 'dark' ? 'dark' : 'light'}
      position="bottom-right"
      richColors
      closeButton
      style={toastColors}
      toastOptions={{ className: 'font-sans' }}
    />
  );
}
