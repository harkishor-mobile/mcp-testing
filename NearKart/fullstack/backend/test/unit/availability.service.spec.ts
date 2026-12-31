import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { BusinessStatus } from '@prisma/client';
import {
  AvailabilityService,
  computeAvailableSlots,
} from '../../src/modules/availability/availability.service';
import type { PrismaService } from '../../src/prisma/prisma.service';

const CHICAGO = 'America/Chicago';

describe('computeAvailableSlots & AvailabilityService', () => {
  it('generates slots respecting service duration, slot interval, and operating hours boundaries', () => {
    const slots = computeAvailableSlots({
      date: '2026-01-15',
      timeZone: CHICAGO,
      openTime: '09:00',
      closeTime: '11:00',
      serviceDurationMinutes: 60,
      slotIntervalMinutes: 30,
      minLeadTimeMinutes: 0,
      bufferMinutes: 0,
      nowUtc: new Date('2026-01-15T00:00:00.000Z'),
      blockedTimes: [],
      busyBookings: [],
    });

    // 09:00, 09:30, 10:00 fit within 09:00-11:00; 10:30 would end at 11:30.
    expect(slots.map((s) => s.startAtUtc)).toEqual([
      '2026-01-15T15:00:00.000Z',
      '2026-01-15T15:30:00.000Z',
      '2026-01-15T16:00:00.000Z',
    ]);
  });

  it('skips nonexistent spring-forward gap slots (2026-03-08 America/Chicago)', () => {
    const slots = computeAvailableSlots({
      date: '2026-03-08',
      timeZone: CHICAGO,
      openTime: '01:00',
      closeTime: '04:00',
      serviceDurationMinutes: 30,
      slotIntervalMinutes: 30,
      minLeadTimeMinutes: 0,
      bufferMinutes: 0,
      nowUtc: new Date('2026-03-08T00:00:00.000Z'),
      blockedTimes: [],
      busyBookings: [],
    });

    // 02:00 and 02:30 do not exist in America/Chicago on 2026-03-08 and must be skipped.
    expect(slots.map((s) => s.startAtUtc)).toEqual([
      '2026-03-08T07:00:00.000Z', // 01:00 CST
      '2026-03-08T07:30:00.000Z', // 01:30 CST (ends 03:00 CDT)
      '2026-03-08T08:00:00.000Z', // 03:00 CDT
      '2026-03-08T08:30:00.000Z', // 03:30 CDT
    ]);
  });

  it('resolves fall-back ambiguous DST overlap deterministically to unique CDT instants (2026-11-01)', () => {
    const slots = computeAvailableSlots({
      date: '2026-11-01',
      timeZone: CHICAGO,
      openTime: '00:30',
      closeTime: '03:00',
      serviceDurationMinutes: 30,
      slotIntervalMinutes: 30,
      minLeadTimeMinutes: 0,
      bufferMinutes: 0,
      nowUtc: new Date('2026-11-01T00:00:00.000Z'),
      blockedTimes: [],
      busyBookings: [],
    });

    expect(slots.map((s) => s.startAtUtc)).toEqual([
      '2026-11-01T05:30:00.000Z', // 00:30 CDT
      '2026-11-01T06:00:00.000Z', // 01:00 CDT (first occurrence)
      '2026-11-01T06:30:00.000Z', // 01:30 CDT (first occurrence)
      '2026-11-01T08:00:00.000Z', // 02:00 CST
      '2026-11-01T08:30:00.000Z', // 02:30 CST
    ]);
  });

  it('enforces minimum lead time, blocked times, and trailing buffer overlaps in both directions', () => {
    const slots = computeAvailableSlots({
      date: '2026-01-15',
      timeZone: CHICAGO,
      openTime: '09:00',
      closeTime: '13:00',
      serviceDurationMinutes: 30,
      slotIntervalMinutes: 30,
      minLeadTimeMinutes: 60,
      bufferMinutes: 15,
      // Now = 08:15 CST (14:15Z) -> earliest allowed start = 09:15 CST -> 09:30 slot
      nowUtc: new Date('2026-01-15T14:15:00.000Z'),
      blockedTimes: [
        {
          startAt: new Date('2026-01-15T18:00:00.000Z'), // 12:00 CST
          endAt: new Date('2026-01-15T19:00:00.000Z'), // 13:00 CST
        },
      ],
      busyBookings: [
        {
          startAt: new Date('2026-01-15T16:30:00.000Z'), // 10:30 CST
          endAt: new Date('2026-01-15T17:00:00.000Z'), // 11:00 CST
          bufferMinutesSnapshot: 15, // occupied through 11:15 CST
        },
      ],
    });

    // 09:00 excluded (lead time)
    // 09:30 -> 10:00 (+15m buffer = 10:15 <= 10:30) OK
    // 10:00 -> 10:30 (+15m buffer = 10:45 > 10:30) EXCLUDED
    // 10:30 -> 11:00 overlaps booking EXCLUDED
    // 11:00 -> 11:30 overlaps existing trailing buffer (11:15) EXCLUDED
    // 11:30 -> 12:00 (+15m buffer = 12:15; does not overlap booking) OK
    // 12:00, 12:30 blocked EXCLUDED
    expect(slots.map((s) => s.startAtUtc)).toEqual([
      '2026-01-15T15:30:00.000Z',
      '2026-01-15T17:30:00.000Z',
    ]);
  });

  it('rejects past dates, invalid dates, and out-of-window dates with 400; returns [] for closed days', async () => {
    const prisma = {
      business: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'biz-1',
          status: BusinessStatus.ACTIVE,
          timezone: CHICAGO,
          maxAdvanceDays: 90,
          slotIntervalMinutes: 15,
          minLeadTimeMinutes: 60,
          bufferMinutes: 0,
          owner: { isActive: true },
        }),
      },
      service: {
        findFirst: jest.fn().mockResolvedValue({ id: 'svc-1', durationMinutes: 30 }),
      },
      businessHours: {
        findUnique: jest.fn().mockResolvedValue({ isClosed: true, openTime: null, closeTime: null }),
      },
    } as unknown as PrismaService;

    const svc = new AvailabilityService(prisma);
    const now = new Date('2026-01-15T15:00:00.000Z');

    await expect(
      svc.getPublicAvailability('glow', 'svc-1', '2026-02-30', now),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      svc.getPublicAvailability('glow', 'svc-1', '2026-01-14', now),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      svc.getPublicAvailability('glow', 'svc-1', '2026-05-01', now),
    ).rejects.toBeInstanceOf(BadRequestException);

    const closed = await svc.getPublicAvailability('glow', 'svc-1', '2026-01-18', now);
    expect(closed.slots).toEqual([]);
  });

  it('hides inactive owner business (404), warns on overlapping blocked time, and blocks cross-owner delete (403)', async () => {
    const prismaInactive = {
      business: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'biz-1',
          status: BusinessStatus.ACTIVE,
          owner: { isActive: false },
        }),
      },
    } as unknown as PrismaService;
    const svcInactive = new AvailabilityService(prismaInactive);
    await expect(
      svcInactive.getPublicAvailability('glow', 'svc-1', '2026-01-20', new Date('2026-01-15T00:00:00Z')),
    ).rejects.toBeInstanceOf(NotFoundException);

    const prismaOwner = {
      business: { findUnique: jest.fn().mockResolvedValue({ id: 'biz-1', timezone: CHICAGO }) },
      businessBlockedTime: {
        create: jest.fn().mockResolvedValue({ id: 'blk-1' }),
        findUnique: jest.fn().mockResolvedValue({ id: 'blk-other', businessId: 'other-biz' }),
      },
      booking: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'b-1',
            bookingNumber: 'NK-2026-000001',
            startAt: new Date('2026-01-20T16:00:00Z'),
            endAt: new Date('2026-01-20T17:00:00Z'),
          },
        ]),
      },
    } as unknown as PrismaService;

    const svcOwner = new AvailabilityService(prismaOwner);
    const created = await svcOwner.createBlockedTime('owner-1', {
      startAt: '2026-01-20T15:00:00.000Z',
      endAt: '2026-01-20T18:00:00.000Z',
      reason: 'Holiday',
    });
    expect(created.impactedBookings).toHaveLength(1);
    expect(created.warning).toMatch(/not auto-cancelled/i);

    await expect(
      svcOwner.deleteBlockedTime('owner-1', 'blk-other'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
