'use client';

import * as React from 'react';

/** Current time refreshed every 30 seconds; null until mounted so server and client markup match. */
export function useNow(): number | null {
  const [nowMs, setNowMs] = React.useState<number | null>(null);

  React.useEffect(() => {
    const initial = window.setTimeout(() => setNowMs(Date.now()), 0);
    const timer = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(timer);
    };
  }, []);

  return nowMs;
}
