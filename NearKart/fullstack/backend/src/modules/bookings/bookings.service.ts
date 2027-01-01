import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  BookingStatus,
  BusinessStatus,
  PaymentStatus,
  Prisma,
  RefundReason,
  RefundStatus,
} from '@prisma/client';
import type { PaginatedData } from '../../common/dto/api-response.dto';
import {
  diffLocalCalendarDays,
  formatLocalDate,
  formatLocalDisplayTime,
  getDayOfWeekForLocalDate,
  getLocalDateParts,
  resolveLocalDateTimeToUtc,
} from '../../common/utils/timezone.util';
import type { ValidatedEnv } from '../../config/env.validation';
import { PrismaService } from '../../prisma/prisma.service';
import { computeAvailableSlots } from '../availability/availability.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PushNotificationsService } from '../notifications/push-notifications.service';
import { PaymentsWebhookService } from '../payments/payments-webhook.service';
import { PricingService } from '../payments/pricing.service';
import { StripeService } from '../payments/stripe.service';
import type {
  BookingResponseView,
  CancelBookingDto,
  CreateBookingDto,
  ListBookingsQueryDto,
} from './bookings.dto';

export interface CreateBookingOutcome {
  booking: BookingResponseView;
  checkoutUrl: string;
  replayed: boolean;
}

export interface CancelBookingOutcome {
  statusCode: 200 | 202;
  booking: BookingResponseView;
  paymentStatus: string;
  message: string;
}

const IN_FLIGHT_CHECKOUT_GRACE_MS = 30_000;
const NO_SHOW_GRACE_MS = 15 * 60_000;

const bookingInclude = {
  business: {
    select: {
      id: true,
      ownerId: true,
      name: true,
      slug: true,
      owner: { select: { id: true, email: true, firstName: true, isActive: true } },
    },
  },
  customer: {
    select: { id: true, email: true, firstName: true },
  },
  payment: {
    include: {
      refunds: { orderBy: { createdAt: 'desc' as const } },
    },
  },
};

type BookingWithRelations = Prisma.BookingGetPayload<{ include: typeof bookingInclude }>;

function isPrismaErrorCode(error: unknown, code: string): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === code
  );
}

/**
 * Core Bookings lifecycle & concurrency service (SYSTEM_DESIGN.md §10 & §12, ADR-08–12, ADR-15, HIGH-3, NEW-1, NEW-11).
 * - Never trusts client-supplied price, duration, tax, or total.
 * - Uses 64-bit PostgreSQL advisory lock (pg_advisory_xact_lock(hashtextextended(...))) + btree_gist defense-in-depth.
 * - Reuses computeAvailableSlots from AvailabilityModule (zero duplicated slot logic).
 * - Idempotency-Key replays existing unexpired checkout URLs (200) and blocks in-flight duplicates (409 Retry-After: 2).
 */
@Injectable()
export class BookingsService {
  private readonly logger = new Logger(BookingsService.name);
  private readonly holdMinutes: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService<ValidatedEnv, true>,
    private readonly pricingService: PricingService,
    private readonly stripeService: StripeService,
    private readonly notificationsService: NotificationsService,
    @Optional() private readonly pushNotifications?: PushNotificationsService,
    @Optional() private readonly paymentsWebhookService?: PaymentsWebhookService,
  ) {
    this.holdMinutes = this.configService.get('BOOKING_HOLD_MINUTES', { infer: true });
  }

  async createBooking(
    customerId: string,
    dto: CreateBookingDto,
    rawIdempotencyKey?: string,
  ): Promise<CreateBookingOutcome> {
    const idempotencyKey = rawIdempotencyKey?.trim() || undefined;
    if (idempotencyKey && idempotencyKey.length > 100) {
      throw new BadRequestException('Idempotency-Key header must be at most 100 characters.');
    }

    const requestedStartAt = new Date(dto.startAt);
    if (Number.isNaN(requestedStartAt.getTime())) {
      throw new BadRequestException('Invalid startAt timestamp.');
    }

    const now = new Date();

    // Step 1: Idempotency-Key replay & active-hold resume check (NEW-11).
    const replayCheck = await this.checkExistingHoldOrIdempotency({
      customerId,
      businessId: dto.businessId,
      serviceId: dto.serviceId,
      startAt: requestedStartAt,
      idempotencyKey,
      now,
    });
    if (replayCheck) {
      return replayCheck;
    }

    // Step 2: Validate business, owner active, service active, and non-self-booking (ADR-12, HIGH-4).
    const business = await this.prisma.business.findUnique({
      where: { id: dto.businessId },
      include: {
        owner: { select: { id: true, email: true, firstName: true, isActive: true } },
      },
    });
    if (!business) {
      throw new NotFoundException('Business not found.');
    }
    if (business.ownerId === customerId) {
      throw new ForbiddenException('Business owners cannot book their own business.');
    }
    if (business.status !== BusinessStatus.ACTIVE || !business.owner.isActive) {
      throw new ConflictException('This business is not currently accepting bookings.');
    }

    const service = await this.prisma.service.findFirst({
      where: { id: dto.serviceId, businessId: business.id },
    });
    if (!service) {
      throw new NotFoundException('Service not found for this business.');
    }
    if (!service.isActive) {
      throw new ConflictException('This service is not currently available for booking.');
    }

    const customer = await this.prisma.user.findUnique({
      where: { id: customerId },
      select: { id: true, email: true, firstName: true, isActive: true },
    });
    if (!customer || !customer.isActive) {
      throw new ForbiddenException('Account is inactive.');
    }

    // Step 3: Authoritative server-side pricing (ADR-02, integer cents).
    const pricing = this.pricingService.calculateBookingTotals(service.priceCents);
    const timeZone = business.timezone || 'America/Chicago';
    const localDate = formatLocalDate(getLocalDateParts(requestedStartAt, timeZone));
    const todayLocalStr = formatLocalDate(getLocalDateParts(now, timeZone));
    const dayDiff = diffLocalCalendarDays(todayLocalStr, localDate);

    if (dayDiff < 0) {
      throw new BadRequestException('Cannot create a booking in the past.');
    }
    if (dayDiff > business.maxAdvanceDays) {
      throw new BadRequestException(
        `Booking date exceeds the maximum advance window of ${business.maxAdvanceDays} days.`,
      );
    }

    const dayOfWeek = getDayOfWeekForLocalDate(localDate);
    const expiresAt = new Date(now.getTime() + this.holdMinutes * 60_000);
    const endAt = new Date(requestedStartAt.getTime() + service.durationMinutes * 60_000);

    let createdBooking: BookingWithRelations;

    try {
      createdBooking = await this.prisma.$transaction(async (tx) => {
        // 64-bit PostgreSQL advisory lock scoped to this businessId for the transaction.
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${business.id}::text, 0))`;

        // Re-check Idempotency-Key inside lock against concurrent identical requests.
        if (idempotencyKey) {
          const dupByKey = await tx.booking.findUnique({
            where: { customerId_idempotencyKey: { customerId, idempotencyKey } },
            include: bookingInclude,
          });
          if (dupByKey) {
            throw { __idempotencyReplay: dupByKey };
          }
        }

        // Re-validate availability using NK-6's exact computeAvailableSlots helper.
        const hours = await tx.businessHours.findUnique({
          where: { businessId_dayOfWeek: { businessId: business.id, dayOfWeek } },
        });
        if (!hours || hours.isClosed || !hours.openTime || !hours.closeTime) {
          throw new ConflictException('The business is closed on the selected date.');
        }

        const dayWindowStart =
          resolveLocalDateTimeToUtc(localDate, '00:00', timeZone) ??
          resolveLocalDateTimeToUtc(localDate, hours.openTime, timeZone);
        const dayWindowEnd = resolveLocalDateTimeToUtc(localDate, '23:59', timeZone);
        if (!dayWindowStart || !dayWindowEnd) {
          throw new ConflictException('Selected time slot is unavailable.');
        }
        const queryEnd = new Date(dayWindowEnd.getTime() + 60_000);

        const [blockedTimes, busyBookings] = await Promise.all([
          tx.businessBlockedTime.findMany({
            where: {
              businessId: business.id,
              startAt: { lt: queryEnd },
              endAt: { gt: dayWindowStart },
            },
            select: { startAt: true, endAt: true },
          }),
          tx.booking.findMany({
            where: {
              businessId: business.id,
              startAt: { lt: queryEnd },
              endAt: { gt: new Date(dayWindowStart.getTime() - 120 * 60_000) },
              OR: [
                { status: BookingStatus.CONFIRMED },
                { status: BookingStatus.PENDING_PAYMENT, expiresAt: { gt: now } },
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
          date: localDate,
          timeZone,
          openTime: hours.openTime,
          closeTime: hours.closeTime,
          serviceDurationMinutes: service.durationMinutes,
          slotIntervalMinutes: business.slotIntervalMinutes,
          minLeadTimeMinutes: business.minLeadTimeMinutes,
          bufferMinutes: business.bufferMinutes,
          nowUtc: now,
          blockedTimes,
          busyBookings,
        });

        const targetIso = requestedStartAt.toISOString();
        const isAvailable = slots.some((slot) => slot.startAtUtc === targetIso);
        if (!isAvailable) {
          throw new ConflictException('Selected time slot is no longer available.');
        }

        // Generate human-readable booking number from PostgreSQL sequence.
        const seqRows = await tx.$queryRaw<Array<{ num: string }>>`
          SELECT nextval('booking_number_seq')::text AS num
        `;
        const bookingNumber = `NK-${seqRows[0].num.padStart(6, '0')}`;

        return tx.booking.create({
          data: {
            bookingNumber,
            idempotencyKey: idempotencyKey ?? null,
            customerId,
            businessId: business.id,
            serviceId: service.id,
            serviceNameSnapshot: service.name,
            serviceDurationMinutesSnapshot: service.durationMinutes,
            cancellationHoursSnapshot: business.cancellationHours,
            bufferMinutesSnapshot: business.bufferMinutes,
            startAt: requestedStartAt,
            endAt,
            timezone: timeZone,
            subtotalCents: pricing.subtotalCents,
            taxCents: pricing.taxCents,
            platformFeeCents: pricing.platformFeeCents,
            totalCents: pricing.totalCents,
            currency: pricing.currency,
            status: BookingStatus.PENDING_PAYMENT,
            customerNotes: dto.customerNotes ?? null,
            expiresAt,
            payment: {
              create: {
                amountCents: pricing.totalCents,
                currency: pricing.currency,
                status: PaymentStatus.PENDING,
              },
            },
          },
          include: bookingInclude,
        });
      });
    } catch (error) {
      if (
        error &&
        typeof error === 'object' &&
        '__idempotencyReplay' in error
      ) {
        const dup = (error as { __idempotencyReplay: BookingWithRelations }).__idempotencyReplay;
        return this.resolveReplayOutcome(dup, now);
      }
      if (isPrismaErrorCode(error, 'P2002') && idempotencyKey) {
        const dup = await this.prisma.booking.findUnique({
          where: { customerId_idempotencyKey: { customerId, idempotencyKey } },
          include: bookingInclude,
        });
        if (dup) {
          return this.resolveReplayOutcome(dup, now);
        }
      }
      if (isPrismaErrorCode(error, '23P01')) {
        throw new ConflictException('Selected time slot is no longer available.');
      }
      throw error;
    }

    // Step 4: Create Stripe Checkout Session OUTSIDE the DB transaction.
    try {
      const checkout = await this.stripeService.createCheckoutSession({
        bookingId: createdBooking.id,
        bookingNumber: createdBooking.bookingNumber,
        businessId: business.id,
        businessName: business.name,
        serviceName: service.name,
        customerId: customer.id,
        customerEmail: customer.email,
        amountCents: pricing.totalCents,
        currency: pricing.currency,
        expiresAt,
      });

      const updated = await this.prisma.booking.update({
        where: { id: createdBooking.id },
        data: {
          payment: {
            update: {
              stripeCheckoutSessionId: checkout.sessionId,
              stripeCheckoutUrl: checkout.checkoutUrl,
            },
          },
        },
        include: bookingInclude,
      });

      return {
        booking: this.toView(updated, true, now),
        checkoutUrl: checkout.checkoutUrl,
        replayed: false,
      };
    } catch (error) {
      // Release the slot immediately if Stripe Checkout Session creation fails.
      try {
        await this.prisma.$transaction([
          this.prisma.booking.updateMany({
            where: {
              id: createdBooking.id,
              status: BookingStatus.PENDING_PAYMENT,
            },
            data: { status: BookingStatus.EXPIRED },
          }),
          this.prisma.payment.updateMany({
            where: {
              bookingId: createdBooking.id,
              status: PaymentStatus.PENDING,
            },
            data: {
              status: PaymentStatus.FAILED,
              failureReason: this.stripeService.sanitizeErrorMessage(error),
            },
          }),
        ]);
      } catch {
        this.logger.error(
          JSON.stringify({
            event: 'booking_hold_release_failed',
            bookingId: createdBooking.id,
          }),
        );
      }
      throw error;
    }
  }

  async resumeCheckoutSession(
    bookingId: string,
    userId: string,
  ): Promise<{ booking: BookingResponseView; checkoutUrl: string }> {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: bookingInclude,
    });
    if (!booking) {
      throw new NotFoundException('Booking not found.');
    }
    if (booking.customerId !== userId) {
      throw new ForbiddenException('Only the booking customer can resume checkout.');
    }

    const now = new Date();
    if (
      booking.status !== BookingStatus.PENDING_PAYMENT ||
      !booking.expiresAt ||
      booking.expiresAt <= now
    ) {
      throw new ConflictException('Booking is no longer awaiting payment.');
    }

    if (booking.payment?.stripeCheckoutUrl) {
      return {
        booking: this.toView(booking, true, now),
        checkoutUrl: booking.payment.stripeCheckoutUrl,
      };
    }

    throw new ConflictException({
      code: 'CHECKOUT_IN_PROGRESS',
      bookingId: booking.id,
      message: 'Checkout session creation is still in progress. Please retry shortly.',
    });
  }

  async listCustomerBookings(
    customerId: string,
    query: ListBookingsQueryDto,
  ): Promise<PaginatedData<BookingResponseView>> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const search = query.search?.trim();
    const where: Prisma.BookingWhereInput = {
      customerId,
      ...(query.status ? { status: query.status } : {}),
      ...(query.serviceId ? { serviceId: query.serviceId } : {}),
      ...(search && search.length > 0
        ? {
            OR: [
              { bookingNumber: { contains: search, mode: 'insensitive' } },
              { serviceNameSnapshot: { contains: search, mode: 'insensitive' } },
              { business: { name: { contains: search, mode: 'insensitive' } } },
            ],
          }
        : {}),
      ...(query.fromDate || query.toDate
        ? {
            startAt: {
              ...(query.fromDate ? { gte: new Date(query.fromDate) } : {}),
              ...(query.toDate ? { lte: new Date(query.toDate) } : {}),
            },
          }
        : {}),
    };

    await this.syncPendingPayments({ customerId });

    const orderBy = this.buildBookingOrderBy(query.sortBy, query.sortOrder);
    const now = new Date();
    const [total, rows] = await Promise.all([
      this.prisma.booking.count({ where }),
      this.prisma.booking.findMany({
        where,
        include: bookingInclude,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return {
      items: rows.map((row) => this.toView(row, true, now)),
      page,
      limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / limit),
    };
  }

  async listOwnerBookings(
    ownerId: string,
    query: ListBookingsQueryDto,
  ): Promise<PaginatedData<BookingResponseView>> {
    const business = await this.prisma.business.findUnique({
      where: { ownerId },
      select: { id: true },
    });
    if (!business) {
      throw new NotFoundException('Business profile not found.');
    }

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const search = query.search?.trim();
    const where: Prisma.BookingWhereInput = {
      businessId: business.id,
      ...(query.status ? { status: query.status } : {}),
      ...(query.serviceId ? { serviceId: query.serviceId } : {}),
      ...(search && search.length > 0
        ? {
            OR: [
              { bookingNumber: { contains: search, mode: 'insensitive' } },
              { serviceNameSnapshot: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
      ...(query.fromDate || query.toDate
        ? {
            startAt: {
              ...(query.fromDate ? { gte: new Date(query.fromDate) } : {}),
              ...(query.toDate ? { lte: new Date(query.toDate) } : {}),
            },
          }
        : {}),
    };

    const orderBy = this.buildBookingOrderBy(query.sortBy, query.sortOrder);
    const now = new Date();
    const [total, rows] = await Promise.all([
      this.prisma.booking.count({ where }),
      this.prisma.booking.findMany({
        where,
        include: bookingInclude,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return {
      items: rows.map((row) => this.toView(row, false, now)),
      page,
      limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / limit),
    };
  }

  private buildBookingOrderBy(
    sortBy: ListBookingsQueryDto['sortBy'] = 'startAt',
    sortOrder: ListBookingsQueryDto['sortOrder'] = 'desc',
  ): Prisma.BookingOrderByWithRelationInput[] {
    const dir = sortOrder === 'asc' ? 'asc' : 'desc';
    switch (sortBy) {
      case 'createdAt':
        return [{ createdAt: dir }, { id: 'desc' }];
      case 'endAt':
        return [{ endAt: dir }, { id: 'desc' }];
      case 'bookingNumber':
        return [{ bookingNumber: dir }, { id: 'desc' }];
      case 'status':
        return [{ status: dir }, { startAt: 'desc' }, { id: 'desc' }];
      default:
        return [{ startAt: dir }, { id: 'desc' }];
    }
  }

  async getBookingById(bookingId: string, userId: string): Promise<BookingResponseView> {
    let booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: bookingInclude,
    });
    if (!booking) {
      throw new NotFoundException('Booking not found.');
    }

    const isCustomer = booking.customerId === userId;
    const isOwner = booking.business.ownerId === userId;
    if (!isCustomer && !isOwner) {
      throw new ForbiddenException('You do not have access to this booking.');
    }

    if (await this.syncPendingPayments({ id: booking.id })) {
      booking =
        (await this.prisma.booking.findUnique({
          where: { id: bookingId },
          include: bookingInclude,
        })) ?? booking;
    }

    return this.toView(booking, isCustomer, new Date());
  }

  /**
   * Asks Stripe about bookings still awaiting payment, so a paid one never looks unpaid because its
   * webhook is late. Returns true when one of them was paid.
   */
  private async syncPendingPayments(where: Prisma.BookingWhereInput): Promise<boolean> {
    const reconciler = this.paymentsWebhookService;
    if (!reconciler) {
      return false;
    }
    const pending = await this.prisma.booking.findMany({
      where: {
        ...where,
        status: BookingStatus.PENDING_PAYMENT,
        payment: { is: { stripeCheckoutSessionId: { not: null } } },
      },
      select: { payment: { select: { stripeCheckoutSessionId: true } } },
      orderBy: { createdAt: 'desc' },
      take: 5,
    });
    const paid = await Promise.all(
      pending.map(({ payment }) =>
        payment?.stripeCheckoutSessionId
          ? reconciler.reconcileCheckoutSession(payment.stripeCheckoutSessionId)
          : false,
      ),
    );
    return paid.includes(true);
  }

  async cancelByCustomer(
    bookingId: string,
    userId: string,
    dto: CancelBookingDto,
  ): Promise<CancelBookingOutcome> {
    return this.cancelBookingInternal({
      bookingId,
      actorUserId: userId,
      actorRole: 'CUSTOMER',
      reason: dto.reason,
    });
  }

  async cancelByOwner(
    bookingId: string,
    ownerId: string,
    dto: CancelBookingDto,
  ): Promise<CancelBookingOutcome> {
    return this.cancelBookingInternal({
      bookingId,
      actorUserId: ownerId,
      actorRole: 'OWNER',
      reason: dto.reason,
    });
  }

  async markCompleted(bookingId: string, ownerId: string): Promise<BookingResponseView> {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: bookingInclude,
    });
    if (!booking) {
      throw new NotFoundException('Booking not found.');
    }
    if (booking.business.ownerId !== ownerId) {
      throw new ForbiddenException('Only the business owner can complete this booking.');
    }
    if (booking.status !== BookingStatus.CONFIRMED) {
      throw new ConflictException('Only confirmed bookings can be marked completed.');
    }
    const now = new Date();
    if (now.getTime() < booking.endAt.getTime()) {
      throw new BadRequestException(
        'A booking can only be marked completed at or after its scheduled end time.',
      );
    }

    const updated = await this.prisma.booking.updateMany({
      where: { id: booking.id, status: BookingStatus.CONFIRMED },
      data: {
        status: BookingStatus.COMPLETED,
        completedAt: now,
        autoCompleted: false,
      },
    });
    if (updated.count === 0) {
      throw new ConflictException('Booking status changed concurrently.');
    }

    const fresh = await this.prisma.booking.findUniqueOrThrow({
      where: { id: booking.id },
      include: bookingInclude,
    });
    await this.pushNotifications?.sendPushToUser({
      userId: fresh.customer.id,
      bookingId: fresh.id,
      eventType: 'PUSH_BOOKING_COMPLETED',
      sourceEventId: `booking:${fresh.id}:completed`,
      title: 'Visit Completed',
      body: `Thanks for visiting ${fresh.business.name}. You can now leave a verified review.`,
      path: `/dashboard/bookings/${encodeURIComponent(fresh.id)}`,
      data: { bookingNumber: fresh.bookingNumber },
    });
    return this.toView(fresh, false, now);
  }

  async markNoShow(bookingId: string, ownerId: string): Promise<BookingResponseView> {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: bookingInclude,
    });
    if (!booking) {
      throw new NotFoundException('Booking not found.');
    }
    if (booking.business.ownerId !== ownerId) {
      throw new ForbiddenException('Only the business owner can mark a booking as no-show.');
    }
    if (booking.status !== BookingStatus.CONFIRMED) {
      throw new ConflictException('Only confirmed bookings can be marked as no-show.');
    }
    const now = new Date();
    if (now.getTime() < booking.startAt.getTime() + NO_SHOW_GRACE_MS) {
      throw new BadRequestException(
        'A booking can only be marked NO_SHOW at least 15 minutes after its start time.',
      );
    }

    const updated = await this.prisma.booking.updateMany({
      where: { id: booking.id, status: BookingStatus.CONFIRMED },
      data: {
        status: BookingStatus.NO_SHOW,
        noShowMarkedAt: now,
      },
    });
    if (updated.count === 0) {
      throw new ConflictException('Booking status changed concurrently.');
    }

    const fresh = await this.prisma.booking.findUniqueOrThrow({
      where: { id: booking.id },
      include: bookingInclude,
    });
    await this.pushNotifications?.sendPushToUser({
      userId: fresh.customer.id,
      bookingId: fresh.id,
      eventType: 'PUSH_BOOKING_COMPLETED',
      sourceEventId: `booking:${fresh.id}:completed`,
      title: 'Visit Completed',
      body: `Thanks for visiting ${fresh.business.name}. You can now leave a verified review.`,
      path: `/dashboard/bookings/${encodeURIComponent(fresh.id)}`,
      data: { bookingNumber: fresh.bookingNumber },
    });
    return this.toView(fresh, false, now);
  }

  private async cancelBookingInternal(params: {
    bookingId: string;
    actorUserId: string;
    actorRole: 'CUSTOMER' | 'OWNER';
    reason?: string;
  }): Promise<CancelBookingOutcome> {
    const existing = await this.prisma.booking.findUnique({
      where: { id: params.bookingId },
      include: bookingInclude,
    });
    if (!existing) {
      throw new NotFoundException('Booking not found.');
    }

    if (params.actorRole === 'CUSTOMER' && existing.customerId !== params.actorUserId) {
      throw new ForbiddenException('You can only cancel your own bookings.');
    }
    if (params.actorRole === 'OWNER' && existing.business.ownerId !== params.actorUserId) {
      throw new ForbiddenException('Only the business owner can cancel this booking.');
    }

    const now = new Date();
    if (params.actorRole === 'CUSTOMER' && now.getTime() >= existing.startAt.getTime()) {
      throw new BadRequestException(
        'Customers cannot cancel a booking at or after its scheduled start time.',
      );
    }

    const targetStatus =
      params.actorRole === 'CUSTOMER'
        ? BookingStatus.CANCELLED_BY_CUSTOMER
        : BookingStatus.CANCELLED_BY_BUSINESS;

    const txResult = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.booking.updateMany({
        where: {
          id: existing.id,
          status: { in: [BookingStatus.PENDING_PAYMENT, BookingStatus.CONFIRMED] },
        },
        data: {
          status: targetStatus,
          cancellationReason: params.reason ?? null,
          cancelledAt: now,
          cancelledByUserId: params.actorUserId,
        },
      });
      if (updated.count === 0) {
        throw new ConflictException('Booking cannot be cancelled in its current state.');
      }

      let refundToExecute: {
        id: string;
        idempotencyKey: string;
        amountCents: number;
        reason: RefundReason;
        paymentIntentId: string | null;
      } | null = null;

      if (existing.status === BookingStatus.CONFIRMED && existing.payment) {
        const hoursUntilStart =
          (existing.startAt.getTime() - now.getTime()) / 3_600_000;
        const isRefundable =
          params.actorRole === 'OWNER' ||
          hoursUntilStart >= existing.cancellationHoursSnapshot;

        if (isRefundable) {
          const reason =
            params.actorRole === 'OWNER'
              ? RefundReason.BUSINESS_CANCEL
              : RefundReason.CUSTOMER_CANCEL;
          const idempotencyKey = `refund-${existing.id}`;

          let refundRow = await tx.refund.findUnique({ where: { idempotencyKey } });
          if (!refundRow) {
            refundRow = await tx.refund.create({
              data: {
                paymentId: existing.payment.id,
                idempotencyKey,
                amountCents: existing.payment.amountCents,
                currency: existing.payment.currency,
                reason,
                status: RefundStatus.PENDING,
              },
            });
          }

          await tx.payment.update({
            where: { id: existing.payment.id },
            data: { status: PaymentStatus.REFUND_PENDING },
          });

          refundToExecute = {
            id: refundRow.id,
            idempotencyKey,
            amountCents: refundRow.amountCents,
            reason,
            paymentIntentId: existing.payment.stripePaymentIntentId,
          };
        }
      }

      return { previousStatus: existing.status, refundToExecute };
    });

    // Outside DB transaction: handle unpaid session expiry (NEW-1 cancel-vs-paid race).
    let statusCode: 200 | 202 = 200;
    let paymentStatusLabel = existing.payment?.status ?? 'NONE';
    let message = 'Booking cancelled successfully.';

    if (txResult.previousStatus === BookingStatus.PENDING_PAYMENT) {
      const sessionId = existing.payment?.stripeCheckoutSessionId;
      if (sessionId) {
        try {
          const expireRes = await this.stripeService.expireCheckoutSession(sessionId);
          if (expireRes.outcome === 'already_completed') {
            statusCode = 202;
            paymentStatusLabel = 'FINALIZING_AUTO_REFUND';
            message =
              'Booking cancelled. Your payment completed just before cancellation; an automatic full refund is being processed.';
          } else {
            await this.prisma.payment.updateMany({
              where: {
                bookingId: existing.id,
                status: { in: [PaymentStatus.PENDING, PaymentStatus.FAILED] },
              },
              data: { status: PaymentStatus.EXPIRED },
            });
            paymentStatusLabel = PaymentStatus.EXPIRED;
          }
        } catch {
          this.logger.warn(
            JSON.stringify({
              event: 'cancel_pending_session_expire_failed',
              bookingId: existing.id,
            }),
          );
        }
      } else {
        await this.prisma.payment.updateMany({
          where: {
            bookingId: existing.id,
            status: { in: [PaymentStatus.PENDING, PaymentStatus.FAILED] },
          },
          data: { status: PaymentStatus.EXPIRED },
        });
        paymentStatusLabel = PaymentStatus.EXPIRED;
      }
    }

    // Outside DB transaction: call Stripe Refund API safely (failures handled by Refund Retry Sweeper).
    if (txResult.refundToExecute?.paymentIntentId) {
      paymentStatusLabel = PaymentStatus.REFUND_PENDING;
      try {
        const created = await this.stripeService.createRefund({
          paymentIntentId: txResult.refundToExecute.paymentIntentId,
          amountCents: txResult.refundToExecute.amountCents,
          refundId: txResult.refundToExecute.id,
          bookingId: existing.id,
          reason: txResult.refundToExecute.reason,
          idempotencyKey: txResult.refundToExecute.idempotencyKey,
        });
        await this.prisma.refund.update({
          where: { id: txResult.refundToExecute.id },
          data: {
            stripeRefundId: created.refundId,
            attemptCount: { increment: 1 },
            errorMessage: null,
          },
        });
      } catch (error) {
        await this.prisma.refund.update({
          where: { id: txResult.refundToExecute.id },
          data: {
            attemptCount: { increment: 1 },
            errorMessage: this.stripeService.sanitizeErrorMessage(error),
          },
        });
        this.logger.warn(
          JSON.stringify({
            event: 'booking_cancel_refund_failed_will_retry',
            bookingId: existing.id,
            refundId: txResult.refundToExecute.id,
          }),
        );
      }
    }

    const fresh = await this.prisma.booking.findUniqueOrThrow({
      where: { id: existing.id },
      include: bookingInclude,
    });

    // Post-commit emails (customer + owner, idempotent).
    const appt = formatLocalDisplayTime(fresh.startAt, fresh.timezone);
    const total = this.pricingService.formatUsdCents(fresh.totalCents);
    const refundFormatted = txResult.refundToExecute
      ? this.pricingService.formatUsdCents(txResult.refundToExecute.amountCents)
      : undefined;

    await this.notificationsService.sendBookingCancelled({
      bookingId: fresh.id,
      sourceEventId: `booking:${fresh.id}:cancelled:${targetStatus}`,
      customerUserId: fresh.customer.id,
      customerEmail: fresh.customer.email,
      customerContext: {
        recipientName: fresh.customer.firstName,
        businessName: fresh.business.name,
        serviceName: fresh.serviceNameSnapshot,
        bookingNumber: fresh.bookingNumber,
        appointmentLocalTime: appt,
        totalFormatted: total,
        refundFormatted,
        reason: params.reason,
      },
      ownerUserId: fresh.business.owner.id,
      ownerEmail: fresh.business.owner.email,
      ownerContext: {
        recipientName: fresh.business.owner.firstName,
        businessName: fresh.business.name,
        serviceName: fresh.serviceNameSnapshot,
        bookingNumber: fresh.bookingNumber,
        appointmentLocalTime: appt,
        totalFormatted: total,
        refundFormatted,
        reason: params.reason,
      },
    });
    const cancelSourceEventId = `booking:${fresh.id}:cancelled:${targetStatus}`;
    await this.pushNotifications?.sendPushToUser({
      userId: fresh.customer.id,
      bookingId: fresh.id,
      eventType: 'PUSH_BOOKING_CANCELLED_CUSTOMER',
      sourceEventId: cancelSourceEventId,
      title: 'Booking Cancelled',
      body: `Your ${fresh.serviceNameSnapshot} appointment at ${fresh.business.name} (${fresh.bookingNumber}) was cancelled.`,
      path: `/dashboard/bookings/${encodeURIComponent(fresh.id)}`,
      data: { bookingNumber: fresh.bookingNumber },
    });
    await this.pushNotifications?.sendPushToUser({
      userId: fresh.business.owner.id,
      bookingId: fresh.id,
      eventType: 'PUSH_BOOKING_CANCELLED_OWNER',
      sourceEventId: cancelSourceEventId,
      title: 'Booking Cancelled',
      body: `${fresh.serviceNameSnapshot} (${fresh.bookingNumber}) was cancelled and released.`,
      path: '/owner/bookings',
      data: { bookingNumber: fresh.bookingNumber },
    });

    return {
      statusCode,
      booking: this.toView(fresh, params.actorRole === 'CUSTOMER', now),
      paymentStatus: paymentStatusLabel,
      message,
    };
  }

  private async checkExistingHoldOrIdempotency(params: {
    customerId: string;
    businessId: string;
    serviceId: string;
    startAt: Date;
    idempotencyKey?: string;
    now: Date;
  }): Promise<CreateBookingOutcome | null> {
    if (params.idempotencyKey) {
      const byKey = await this.prisma.booking.findUnique({
        where: {
          customerId_idempotencyKey: {
            customerId: params.customerId,
            idempotencyKey: params.idempotencyKey,
          },
        },
        include: bookingInclude,
      });
      if (byKey) {
        return this.resolveReplayOutcome(byKey, params.now);
      }
    }

    const activeHold = await this.prisma.booking.findFirst({
      where: {
        customerId: params.customerId,
        businessId: params.businessId,
        serviceId: params.serviceId,
        startAt: params.startAt,
        status: BookingStatus.PENDING_PAYMENT,
        expiresAt: { gt: params.now },
      },
      include: bookingInclude,
      orderBy: { createdAt: 'desc' },
    });

    if (activeHold) {
      return this.resolveReplayOutcome(activeHold, params.now);
    }
    return null;
  }

  private resolveReplayOutcome(
    existing: BookingWithRelations,
    now: Date,
  ): CreateBookingOutcome {
    const url = existing.payment?.stripeCheckoutUrl;
    const isUnexpiredHold =
      existing.status === BookingStatus.PENDING_PAYMENT &&
      Boolean(existing.expiresAt && existing.expiresAt > now);

    if (url && isUnexpiredHold) {
      return {
        booking: this.toView(existing, true, now),
        checkoutUrl: url,
        replayed: true,
      };
    }

    if (!url && existing.status === BookingStatus.PENDING_PAYMENT) {
      const ageMs = now.getTime() - existing.createdAt.getTime();
      if (ageMs <= IN_FLIGHT_CHECKOUT_GRACE_MS) {
        throw new ConflictException({
          code: 'CHECKOUT_IN_PROGRESS',
          bookingId: existing.id,
          retryAfterSeconds: 2,
          message: 'Checkout session creation is already in progress. Please retry in 2 seconds.',
        });
      }
      throw new ConflictException({
        code: 'CHECKOUT_HOLD_STALE',
        bookingId: existing.id,
        message: 'Previous checkout attempt did not complete. Please wait for hold expiration or select another slot.',
      });
    }

    throw new ConflictException(
      'This Idempotency-Key has already been used for a booking that is no longer awaiting payment.',
    );
  }

  private toView(
    booking: BookingWithRelations,
    includeCheckoutUrl: boolean,
    now: Date,
  ): BookingResponseView {
    const hasActiveCheckout =
      includeCheckoutUrl &&
      booking.status === BookingStatus.PENDING_PAYMENT &&
      Boolean(booking.expiresAt && booking.expiresAt > now) &&
      Boolean(booking.payment?.stripeCheckoutUrl);

    return {
      id: booking.id,
      bookingNumber: booking.bookingNumber,
      businessId: booking.businessId,
      businessName: booking.business.name,
      businessSlug: booking.business.slug,
      serviceId: booking.serviceId,
      customerId: booking.customerId,
      serviceNameSnapshot: booking.serviceNameSnapshot,
      serviceDurationMinutesSnapshot: booking.serviceDurationMinutesSnapshot,
      cancellationHoursSnapshot: booking.cancellationHoursSnapshot,
      bufferMinutesSnapshot: booking.bufferMinutesSnapshot,
      startAt: booking.startAt,
      endAt: booking.endAt,
      timezone: booking.timezone,
      subtotalCents: booking.subtotalCents,
      taxCents: booking.taxCents,
      platformFeeCents: booking.platformFeeCents,
      totalCents: booking.totalCents,
      currency: booking.currency,
      status: booking.status,
      customerNotes: booking.customerNotes,
      cancellationReason: booking.cancellationReason,
      cancelledAt: booking.cancelledAt,
      completedAt: booking.completedAt,
      noShowMarkedAt: booking.noShowMarkedAt,
      autoCompleted: booking.autoCompleted,
      expiresAt: booking.expiresAt,
      createdAt: booking.createdAt,
      updatedAt: booking.updatedAt,
      payment: booking.payment
        ? {
            id: booking.payment.id,
            status: booking.payment.status,
            amountCents: booking.payment.amountCents,
            refundedAmountCents: booking.payment.refundedAmountCents,
            currency: booking.payment.currency,
            paidAt: booking.payment.paidAt,
            refundedAt: booking.payment.refundedAt,
            failureReason: booking.payment.failureReason,
            anomalyFlag: booking.payment.anomalyFlag,
          }
        : null,
      refunds: (booking.payment?.refunds ?? []).map((r) => ({
        id: r.id,
        amountCents: r.amountCents,
        currency: r.currency,
        reason: r.reason,
        status: r.status,
        succeededAt: r.succeededAt,
        createdAt: r.createdAt,
      })),
      ...(hasActiveCheckout && booking.payment?.stripeCheckoutUrl
        ? { checkoutUrl: booking.payment.stripeCheckoutUrl }
        : {}),
    };
  }
}
