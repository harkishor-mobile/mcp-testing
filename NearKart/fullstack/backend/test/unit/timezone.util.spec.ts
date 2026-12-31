import {
  diffLocalCalendarDays,
  formatLocalDisplayTime,
  getDayOfWeekForLocalDate,
  getLocalDateParts,
  getTimeZoneOffsetMinutes,
  parseLocalDate,
  parseTimeToMinutes,
  resolveLocalDateTimeToUtc,
} from "../../src/common/utils/timezone.util";

const CHICAGO = "America/Chicago";

describe("timezone.util (America/Chicago DST safety)", () => {
  it("validates strict calendar dates and rejects impossible ones", () => {
    expect(parseLocalDate("2026-03-08")).toEqual({
      year: 2026,
      month: 3,
      day: 8,
    });
    expect(parseLocalDate("2024-02-29")).toEqual({
      year: 2024,
      month: 2,
      day: 29,
    });
    expect(parseLocalDate("2026-02-29")).toBeNull();
    expect(parseLocalDate("2026-13-01")).toBeNull();
    expect(parseLocalDate("03/08/2026")).toBeNull();
  });

  it("parses valid 24h HH:mm strings and rejects invalid times", () => {
    expect(parseTimeToMinutes("09:30")).toBe(570);
    expect(parseTimeToMinutes("23:59")).toBe(1439);
    expect(parseTimeToMinutes("24:00")).toBeNull();
    expect(parseTimeToMinutes("09:60")).toBeNull();
  });

  it("computes CST (-360) and CDT (-300) offsets accurately", () => {
    expect(
      getTimeZoneOffsetMinutes(new Date("2026-01-15T18:00:00.000Z"), CHICAGO),
    ).toBe(-360);
    expect(
      getTimeZoneOffsetMinutes(new Date("2026-07-15T18:00:00.000Z"), CHICAGO),
    ).toBe(-300);
  });

  it("returns null for nonexistent spring-forward DST gap times (2026-03-08 02:30)", () => {
    expect(
      resolveLocalDateTimeToUtc("2026-03-08", "01:30", CHICAGO)?.toISOString(),
    ).toBe(
      "2026-03-08T07:30:00.000Z", // 01:30 CST (UTC-6)
    );
    expect(
      resolveLocalDateTimeToUtc("2026-03-08", "02:00", CHICAGO),
    ).toBeNull();
    expect(
      resolveLocalDateTimeToUtc("2026-03-08", "02:30", CHICAGO),
    ).toBeNull();
    expect(
      resolveLocalDateTimeToUtc("2026-03-08", "03:00", CHICAGO)?.toISOString(),
    ).toBe(
      "2026-03-08T08:00:00.000Z", // 03:00 CDT (UTC-5)
    );
  });

  it("resolves ambiguous fall-back DST overlap deterministically to first (CDT) occurrence (2026-11-01 01:30)", () => {
    expect(
      resolveLocalDateTimeToUtc("2026-11-01", "01:30", CHICAGO)?.toISOString(),
    ).toBe(
      "2026-11-01T06:30:00.000Z", // FIRST occurrence = CDT (UTC-5)
    );
    expect(
      resolveLocalDateTimeToUtc("2026-11-01", "02:00", CHICAGO)?.toISOString(),
    ).toBe(
      "2026-11-01T08:00:00.000Z", // 02:00 CST (UTC-6)
    );
  });

  it("computes day-of-week, calendar day diff, and local display formatting independently of server TZ", () => {
    expect(getDayOfWeekForLocalDate("2026-03-08")).toBe(0); // Sunday
    expect(diffLocalCalendarDays("2026-03-07", "2026-03-09")).toBe(2);
    const local = getLocalDateParts(
      new Date("2026-01-15T15:30:00.000Z"),
      CHICAGO,
    );
    expect(local.hour).toBe(9);
    expect(local.minute).toBe(30);
    expect(
      formatLocalDisplayTime(new Date("2026-01-15T15:30:00.000Z"), CHICAGO),
    ).toMatch(/09:30 AM/i);
  });
});
