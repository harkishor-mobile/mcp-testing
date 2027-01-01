const LOCAL_DATE_TIME = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

/** Wall-clock time of `instantMs` in `timeZone`, expressed as if it were UTC. */
function wallClockMs(instantMs: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(new Date(instantMs));
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value ?? 0);
  return Date.UTC(read('year'), read('month') - 1, read('day'), read('hour'), read('minute'));
}

/**
 * Converts a `datetime-local` value typed in the studio's timezone to a UTC ISO string, regardless
 * of the browser's own timezone. Returns null for invalid input and for times skipped by DST.
 */
export function zonedLocalToUtcIso(value: string, timeZone: string): string | null {
  const match = LOCAL_DATE_TIME.exec(value);
  if (!match) return null;
  const [year = 0, month = 0, day = 0, hour = 0, minute = 0] = match.slice(1).map(Number);
  const target = Date.UTC(year, month - 1, day, hour, minute);
  if (new Date(target).toISOString().slice(0, 16) !== value) return null;

  let instant = target;
  for (let pass = 0; pass < 2; pass += 1) {
    instant += target - wallClockMs(instant, timeZone);
  }
  return wallClockMs(instant, timeZone) === target ? new Date(instant).toISOString() : null;
}
