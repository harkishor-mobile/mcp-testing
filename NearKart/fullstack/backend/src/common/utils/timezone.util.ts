export interface LocalDateParts {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
  hour: number; // 0-23
  minute: number; // 0-59
  second: number; // 0-59
  dayOfWeek: number; // 0=Sunday ... 6=Saturday
}

const WEEKDAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

/**
 * Validates and parses a strict calendar date string ("YYYY-MM-DD").
 * Rejects impossible dates such as "2026-02-30" or "2026-13-01".
 */
export function parseLocalDate(
  dateStr: string,
): { year: number; month: number; day: number } | null {
  const match = dateStr.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

/**
 * Parses a 24-hour "HH:mm" wall-clock time string into minutes since midnight.
 */
export function parseTimeToMinutes(timeStr: string): number | null {
  const match = timeStr.trim().match(/^(\d{2}):(\d{2})$/);
  if (!match) {
    return null;
  }
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    return null;
  }
  return hour * 60 + minute;
}

export function formatMinutesToTime(totalMinutes: number): string {
  const hour = Math.floor(totalMinutes / 60);
  const minute = totalMinutes % 60;
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export function formatLocalDate(parts: { year: number; month: number; day: number }): string {
  return `${String(parts.year).padStart(4, '0')}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}`;
}

/**
 * Computes local date/time parts for a UTC instant in the given IANA timezone.
 * Never depends on the host server's local timezone.
 */
export function getLocalDateParts(instant: Date, timeZone: string): LocalDateParts {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });

  const parts = formatter.formatToParts(instant);
  const getNum = (type: string): number =>
    Number(parts.find((p) => p.type === type)?.value ?? '0');
  const weekday = parts.find((p) => p.type === 'weekday')?.value ?? 'Sun';

  return {
    year: getNum('year'),
    month: getNum('month'),
    day: getNum('day'),
    hour: getNum('hour') === 24 ? 0 : getNum('hour'),
    minute: getNum('minute'),
    second: getNum('second'),
    dayOfWeek: WEEKDAY_MAP[weekday] ?? 0,
  };
}

/**
 * Computes the signed timezone offset in minutes (UTC -> local) at the given instant.
 * Example: America/Chicago CST = -360, CDT = -300.
 */
export function getTimeZoneOffsetMinutes(instant: Date, timeZone: string): number {
  const local = getLocalDateParts(instant, timeZone);
  const localAsUtc = Date.UTC(
    local.year,
    local.month - 1,
    local.day,
    local.hour,
    local.minute,
    local.second,
  );
  // Truncate input instant to whole seconds for exact minute comparison.
  const utcSecondsMs = Math.floor(instant.getTime() / 1000) * 1000;
  return Math.round((localAsUtc - utcSecondsMs) / 60_000);
}

/**
 * Resolves a local wall-clock date ("YYYY-MM-DD") and time ("HH:mm") in `timeZone`
 * to its UTC Date instant:
 * - Spring-forward nonexistent gap (e.g., 2026-03-08 02:30 America/Chicago) -> returns null.
 * - Fall-back ambiguous overlap (e.g., 2026-11-01 01:30 America/Chicago) -> deterministically
 *   resolves to the FIRST (earlier / CDT) occurrence.
 */
export function resolveLocalDateTimeToUtc(
  dateStr: string,
  timeStr: string,
  timeZone: string,
): Date | null {
  const date = parseLocalDate(dateStr);
  const minutes = parseTimeToMinutes(timeStr);
  if (!date || minutes === null) {
    return null;
  }

  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  const naiveUtcMs = Date.UTC(date.year, date.month - 1, date.day, hour, minute, 0, 0);

  const offsets = new Set<number>([
    getTimeZoneOffsetMinutes(new Date(naiveUtcMs - 6 * 3_600_000), timeZone),
    getTimeZoneOffsetMinutes(new Date(naiveUtcMs), timeZone),
    getTimeZoneOffsetMinutes(new Date(naiveUtcMs + 6 * 3_600_000), timeZone),
  ]);

  const matches: number[] = [];
  for (const offsetMinutes of offsets) {
    const candidateMs = naiveUtcMs - offsetMinutes * 60_000;
    const local = getLocalDateParts(new Date(candidateMs), timeZone);
    if (
      local.year === date.year &&
      local.month === date.month &&
      local.day === date.day &&
      local.hour === hour &&
      local.minute === minute
    ) {
      matches.push(candidateMs);
    }
  }

  if (matches.length === 0) {
    return null; // Nonexistent spring-forward gap time.
  }

  matches.sort((a, b) => a - b);
  return new Date(matches[0]);
}

/**
 * Computes day-of-week (0=Sun...6=Sat) for a strict local calendar date string.
 */
export function getDayOfWeekForLocalDate(dateStr: string): number {
  const parsed = parseLocalDate(dateStr);
  if (!parsed) {
    return 0;
  }
  return new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day)).getUTCDay();
}

/**
 * Whole-day calendar difference (targetDate - baseDate) ignoring DST clock shifts.
 */
export function diffLocalCalendarDays(baseDateStr: string, targetDateStr: string): number {
  const base = parseLocalDate(baseDateStr);
  const target = parseLocalDate(targetDateStr);
  if (!base || !target) {
    return Number.NaN;
  }
  const baseMs = Date.UTC(base.year, base.month - 1, base.day);
  const targetMs = Date.UTC(target.year, target.month - 1, target.day);
  return Math.round((targetMs - baseMs) / 86_400_000);
}

/**
 * Formats a UTC instant as a 12-hour local time label (e.g., "09:30 AM").
 */
export function formatLocalDisplayTime(instant: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(instant);
}
