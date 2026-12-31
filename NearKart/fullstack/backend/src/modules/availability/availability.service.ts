import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BookingStatus, BusinessStatus, type Prisma } from '@prisma/client';
import { buildPaginatedData } from '../../common/dto/pagination-query.dto';
import {
  diffLocalCalendarDays,
  formatLocalDate,
  formatLocalDisplayTime,
  formatMinutesToTime,
  getDayOfWeekForLocalDate,
  getLocalDateParts,
  parseLocalDate,
  parseTimeToMinutes,
  resolveLocalDateTimeToUtc,
} from '../../common/utils/timezone.util';
import { PrismaService } from '../../prisma/prisma.service';
import type {
  AvailabilityResponseDto,
  AvailableSlotDto,
  CreateBlockedTimeDto,
  ImpactedBookingWarningDto,
  ListBlockedTimesQueryDto,
  ReplaceBusinessHoursDto,
} from './availability.dto';

export interface BusyBookingInterval {
  startAt: Date;
  endAt: Date;
  bufferMinutesSnapshot: number;
}

export interface BlockedTimeInterval {
  startAt: Date;
  endAt: Date;
}

export interface ComputeSlotsInput {
  date: string;
  timeZone: string;
  openTime: string;
  closeTime: string;
  serviceDurationMinutes: number;
  slotIntervalMinutes: number;
  minLeadTimeMinutes: number;
  bufferMinutes: number;
  nowUtc: Date;
  blockedTimes: BlockedTimeInterval[];
  busyBookings: BusyBookingInterval[];
}

/**
 * Pure, DST-safe slot generator shared between AvailabilityService and future NK-7 BookingsService.
 * - Skips nonexistent spring-forward wall-clock times (America/Chicago Mar).
 * - Resolves ambiguous fall-back times deterministically to the first (CDT) occurrence (Nov).
 * - Enforces trailing buffer overlap symmetrically against existing bookings' bufferMinutesSnapshot.
 */
export function computeAvailableSlots(input: ComputeSlotsInput): AvailableSlotDto[] {
  const openMinutes = parseTimeToMinutes(input.openTime);
  const closeMinutes = parseTimeToMinutes(input.closeTime);
  if (openMinutes === null || closeMinutes === null || openMinutes >= closeMinutes) {
    return [];
  }

  const windowEndUtc = resolveLocalDateTimeToUtc(input.date, input.closeTime, input.timeZone);
  if (!windowEndUtc) {
    return [];
  }

  const minStartMs = input.nowUtc.getTime() + input.minLeadTimeMinutes * 60_000;
  const durationMs = input.serviceDurationMinutes * 60_000;
  const newBufferMs = input.bufferMinutes * 60_000;

  const seenStartMs = new Set<number>();
  const slots: AvailableSlotDto[] = [];

  for (
    let minuteOfDay = openMinutes;
    minuteOfDay < closeMinutes;
    minuteOfDay += input.slotIntervalMinutes
  ) {
    const timeStr = formatMinutesToTime(minuteOfDay);
    const slotStartUtc = resolveLocalDateTimeToUtc(input.date, timeStr, input.timeZone);

    // Skip nonexistent local times during spring-forward DST gap.
    if (!slotStartUtc) {
      continue;
    }

    const slotStartMs = slotStartUtc.getTime();
    if (seenStartMs.has(slotStartMs)) {
      continue;
    }

    const slotEndMs = slotStartMs + durationMs;
    if (slotEndMs > windowEndUtc.getTime()) {
      continue;
    }

    if (slotStartMs < minStartMs) {
      continue;
    }

    const slotEndWithBufferMs = slotEndMs + newBufferMs;

    const overlapsBlock = input.blockedTimes.some(
      (block) => block.startAt.getTime() < slotEndMs && block.endAt.getTime() > slotStartMs,
    );
    if (overlapsBlock) {
      continue;
    }

    const overlapsBooking = input.busyBookings.some((booking) => {
      const existingStartMs = booking.startAt.getTime();
      const existingEndWithBufferMs =
        booking.endAt.getTime() + booking.bufferMinutesSnapshot * 60_000;
      return existingStartMs < slotEndWithBufferMs && existingEndWithBufferMs > slotStartMs;
    });
    if (overlapsBooking) {
      continue;
    }

    seenStartMs.add(slotStartMs);
    slots.push({
      startAtUtc: slotStartUtc.toISOString(),
      endAtUtc: new Date(slotEndMs).toISOString(),
      displayTime: formatLocalDisplayTime(slotStartUtc, input.timeZone),
    });
  }

  slots.sort((a, b) => a.startAtUtc.localeCompare(b.startAtUtc));
  return slots;
}

@Injectable()
export class AvailabilityService {
  constructor(private readonly prisma: PrismaService) {}

  async getPublicAvailability(
    slug: string,
    serviceId: string,
    date: string,
    nowUtc: Date = new Date(),
  ): Promise<AvailabilityResponseDto> {
    if (!parseLocalDate(date)) {
      throw new BadRequestException('Invalid date. Expected a valid YYYY-MM-DD calendar date.');
    }

    const business = await this.prisma.business.findUnique({
      where: { slug: slug.trim().toLowerCase() },
      include: {
        owner: { select: { isActive: true } },
      },
    });

    if (
      !business ||
      business.status !== BusinessStatus.ACTIVE ||
      !business.owner.isActive
    ) {
      throw new NotFoundException('Business not found.');
    }

    const service = await this.prisma.service.findFirst({
      where: { id: serviceId, businessId: business.id, isActive: true },
      select: { id: true, durationMinutes: true },
    });
    if (!service) {
      throw new NotFoundException('Active service not found for this business.');
    }

    const timeZone = business.timezone || 'America/Chicago';
    const todayLocalStr = formatLocalDate(getLocalDateParts(nowUtc, timeZone));
    const dayDiff = diffLocalCalendarDays(todayLocalStr, date);

    if (dayDiff < 0) {
      throw new BadRequestException('Cannot request availability for a past date.');
    }
    if (dayDiff > business.maxAdvanceDays) {
      throw new BadRequestException(
        `Date exceeds the maximum advance booking window of ${business.maxAdvanceDays} days.`,
      );
    }

    const dayOfWeek = getDayOfWeekForLocalDate(date);
    const hours = await this.prisma.businessHours.findUnique({
      where: { businessId_dayOfWeek: { businessId: business.id, dayOfWeek } },
    });

    if (!hours || hours.isClosed || !hours.openTime || !hours.closeTime) {
      return { timezone: timeZone, date, slots: [] };
    }

    const dayWindowStart =
      resolveLocalDateTimeToUtc(date, '00:00', timeZone) ??
      resolveLocalDateTimeToUtc(date, hours.openTime, timeZone);
    const dayWindowEnd = resolveLocalDateTimeToUtc(date, '23:59', timeZone);
    if (!dayWindowStart || !dayWindowEnd) {
      return { timezone: timeZone, date, slots: [] };
    }
    const queryEnd = new Date(dayWindowEnd.getTime() + 60_000);

    const [blockedTimes, busyBookings] = await Promise.all([
      this.prisma.businessBlockedTime.findMany({
        where: {
          businessId: business.id,
          startAt: { lt: queryEnd },
          endAt: { gt: dayWindowStart },
        },
        select: { startAt: true, endAt: true },
      }),
      this.prisma.booking.findMany({
        where: {
          businessId: business.id,
          startAt: { lt: queryEnd },
          endAt: { gt: new Date(dayWindowStart.getTime() - 120 * 60_000) },
          OR: [
            { status: BookingStatus.CONFIRMED },
            { status: BookingStatus.PENDING_PAYMENT, expiresAt: { gt: nowUtc } },
          ],
        },
        select: {
          startAt: true,
          endAt: true,
          bufferMinutesSnapshot: true,
        },
      }),
    ]);

    const slots = computeAvailableSlots({
      date,
      timeZone,
      openTime: hours.openTime,
      closeTime: hours.closeTime,
      serviceDurationMinutes: service.durationMinutes,
      slotIntervalMinutes: business.slotIntervalMinutes,
      minLeadTimeMinutes: business.minLeadTimeMinutes,
      bufferMinutes: business.bufferMinutes,
      nowUtc,
      blockedTimes,
      busyBookings,
    });

    return { timezone: timeZone, date, slots };
  }

  async getOwnerHours(ownerId: string) {
    const business = await this.requireOwnerBusiness(ownerId);
    return this.prisma.businessHours.findMany({
      where: { businessId: business.id },
      orderBy: { dayOfWeek: 'asc' },
    });
  }

  async replaceOwnerHours(ownerId: string, dto: ReplaceBusinessHoursDto) {
    const business = await this.requireOwnerBusiness(ownerId);

    const seenDays = new Set<number>();
    for (const day of dto.hours) {
      if (seenDays.has(day.dayOfWeek)) {
        throw new BadRequestException(`Duplicate dayOfWeek entry: ${day.dayOfWeek}.`);
      }
      seenDays.add(day.dayOfWeek);

      if (!day.isClosed) {
        if (!day.openTime || !day.closeTime) {
          throw new BadRequestException(
            `openTime and closeTime are required for open weekday ${day.dayOfWeek}.`,
          );
        }
        const openMin = parseTimeToMinutes(day.openTime);
        const closeMin = parseTimeToMinutes(day.closeTime);
        if (openMin === null || closeMin === null || openMin >= closeMin) {
          throw new BadRequestException(
            `openTime must be strictly earlier than closeTime for weekday ${day.dayOfWeek}.`,
          );
        }
      }
    }

    const updatedHours = await this.prisma.$transaction(async (tx) => {
      await tx.businessHours.deleteMany({ where: { businessId: business.id } });
      await tx.businessHours.createMany({
        data: dto.hours.map((day) => ({
          businessId: business.id,
          dayOfWeek: day.dayOfWeek,
          isClosed: day.isClosed,
          openTime: day.isClosed ? null : (day.openTime ?? null),
          closeTime: day.isClosed ? null : (day.closeTime ?? null),
        })),
      });
      return tx.businessHours.findMany({
        where: { businessId: business.id },
        orderBy: { dayOfWeek: 'asc' },
      });
    });

    // Warn owner about future CONFIRMED bookings that now fall outside configured hours (no auto-cancel).
    const timeZone = business.timezone || 'America/Chicago';
    const futureConfirmed = await this.prisma.booking.findMany({
      where: {
        businessId: business.id,
        status: BookingStatus.CONFIRMED,
        endAt: { gt: new Date() },
      },
      select: { id: true, bookingNumber: true, startAt: true, endAt: true },
    });

    const hoursByDay = new Map(updatedHours.map((h) => [h.dayOfWeek, h]));
    const impactedBookings: ImpactedBookingWarningDto[] = [];
    for (const booking of futureConfirmed) {
      const startLocal = getLocalDateParts(booking.startAt, timeZone);
      const endLocal = getLocalDateParts(booking.endAt, timeZone);
      const dayRule = hoursByDay.get(startLocal.dayOfWeek);
      if (!dayRule || dayRule.isClosed || !dayRule.openTime || !dayRule.closeTime) {
        impactedBookings.push(booking);
        continue;
      }
      const openMin = parseTimeToMinutes(dayRule.openTime) ?? 0;
      const closeMin = parseTimeToMinutes(dayRule.closeTime) ?? 0;
      const bookingStartMin = startLocal.hour * 60 + startLocal.minute;
      const bookingEndMin = endLocal.hour * 60 + endLocal.minute;
      if (bookingStartMin < openMin || bookingEndMin > closeMin) {
        impactedBookings.push(booking);
      }
    }

    return {
      hours: updatedHours,
      impactedBookings,
      ...(impactedBookings.length > 0
        ? {
            warning: `${impactedBookings.length} upcoming confirmed booking(s) fall outside the updated hours and were not auto-cancelled.`,
          }
        : {}),
    };
  }

  async listOwnerBlockedTimes(
    ownerId: string,
    query: ListBlockedTimesQueryDto = {},
  ) {
    const business = await this.requireOwnerBusiness(ownerId);
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const search = query.search?.trim();

    const andConditions: Prisma.BusinessBlockedTimeWhereInput[] = [];
    if (!query.includePast) {
      andConditions.push({ endAt: { gte: new Date() } });
    }
    if (query.fromDate) {
      andConditions.push({ endAt: { gte: new Date(query.fromDate) } });
    }
    if (query.toDate) {
      andConditions.push({ startAt: { lte: new Date(query.toDate) } });
    }
    if (search && search.length > 0) {
      andConditions.push({ reason: { contains: search, mode: 'insensitive' } });
    }

    const where: Prisma.BusinessBlockedTimeWhereInput = {
      businessId: business.id,
      ...(andConditions.length > 0 ? { AND: andConditions } : {}),
    };

    const dir = query.sortOrder === 'desc' ? 'desc' : 'asc';
    const orderBy: Prisma.BusinessBlockedTimeOrderByWithRelationInput[] =
      query.sortBy === 'createdAt'
        ? [{ createdAt: dir }, { id: 'asc' }]
        : query.sortBy === 'endAt'
          ? [{ endAt: dir }, { id: 'asc' }]
          : [{ startAt: dir }, { id: 'asc' }];

    const [total, items] = await Promise.all([
      this.prisma.businessBlockedTime.count({ where }),
      this.prisma.businessBlockedTime.findMany({
        where,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return buildPaginatedData(items, total, page, limit);
  }

  async createBlockedTime(ownerId: string, dto: CreateBlockedTimeDto) {
    const business = await this.requireOwnerBusiness(ownerId);
    const startAt = new Date(dto.startAt);
    const endAt = new Date(dto.endAt);

    if (Number.isNaN(startAt.getTime()) || Number.isNaN(endAt.getTime())) {
      throw new BadRequestException('Invalid startAt or endAt timestamp.');
    }
    if (startAt.getTime() >= endAt.getTime()) {
      throw new BadRequestException('startAt must be strictly earlier than endAt.');
    }

    const created = await this.prisma.businessBlockedTime.create({
      data: {
        businessId: business.id,
        startAt,
        endAt,
        reason: dto.reason ?? null,
      },
    });

    const impactedBookings = await this.prisma.booking.findMany({
      where: {
        businessId: business.id,
        status: BookingStatus.CONFIRMED,
        startAt: { lt: endAt },
        endAt: { gt: startAt },
      },
      select: { id: true, bookingNumber: true, startAt: true, endAt: true },
    });

    return {
      blockedTime: created,
      impactedBookings,
      ...(impactedBookings.length > 0
        ? {
            warning: `${impactedBookings.length} confirmed booking(s) overlap this blocked time and were not auto-cancelled.`,
          }
        : {}),
    };
  }

  async deleteBlockedTime(
    ownerId: string,
    blockedTimeId: string,
  ): Promise<{ deletedId: string }> {
    const business = await this.requireOwnerBusiness(ownerId);
    const existing = await this.prisma.businessBlockedTime.findUnique({
      where: { id: blockedTimeId },
      select: { id: true, businessId: true },
    });
    if (!existing) {
      throw new NotFoundException('Blocked time not found.');
    }
    if (existing.businessId !== business.id) {
      throw new ForbiddenException('You do not have permission to delete this blocked time.');
    }

    await this.prisma.businessBlockedTime.delete({ where: { id: existing.id } });
    return { deletedId: existing.id };
  }

  private async requireOwnerBusiness(ownerId: string) {
    const business = await this.prisma.business.findUnique({
      where: { ownerId },
      select: { id: true, timezone: true },
    });
    if (!business) {
      throw new NotFoundException('Create your business profile before managing availability.');
    }
    return business;
  }
}
