import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { BookingStatus, BusinessStatus } from '@prisma/client';
import { ReviewsService } from '../../src/modules/reviews/reviews.service';
import type { PrismaService } from '../../src/prisma/prisma.service';

describe('ReviewsService', () => {
  it('creates a review for a COMPLETED non-self booking and updates rating aggregation atomically', async () => {
    const txMock = {
      review: {
        create: jest.fn().mockResolvedValue({
          id: 'rev-1',
          rating: 5,
          comment: 'Wonderful!',
          createdAt: new Date(),
          customer: { firstName: 'Alice', lastName: 'Smith' },
        }),
        aggregate: jest.fn().mockResolvedValue({
          _avg: { rating: 4.6667 },
          _count: { _all: 3 },
        }),
      },
      business: {
        update: jest.fn().mockResolvedValue({}),
      },
    };
    const prisma = {
      booking: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'b-1',
          customerId: 'cust-1',
          status: BookingStatus.COMPLETED,
          business: { id: 'biz-1', ownerId: 'owner-1' },
          review: null,
        }),
      },
      $transaction: jest.fn(async (cb: (tx: typeof txMock) => Promise<unknown>) => cb(txMock)),
    } as unknown as PrismaService;

    const service = new ReviewsService(prisma);
    const created = await service.createReview('b-1', 'cust-1', {
      rating: 5,
      comment: 'Wonderful!',
    });

    expect(created.author).toEqual({ firstName: 'Alice', lastInitial: 'S.' });
    expect(txMock.business.update).toHaveBeenCalledWith({
      where: { id: 'biz-1' },
      data: { averageRating: 4.67, reviewCount: 3 },
    });
  });

  it('rejects self-reviews (403), other customer (403), non-completed (400), duplicate (409), and missing booking (404)', async () => {
    const makeService = (booking: unknown) =>
      new ReviewsService({
        booking: { findUnique: jest.fn().mockResolvedValue(booking) },
      } as unknown as PrismaService);

    await expect(
      makeService(null).createReview('missing', 'u-1', { rating: 5 }),
    ).rejects.toBeInstanceOf(NotFoundException);

    await expect(
      makeService({
        id: 'b-1',
        customerId: 'other-user',
        status: BookingStatus.COMPLETED,
        business: { id: 'biz-1', ownerId: 'owner-1' },
        review: null,
      }).createReview('b-1', 'u-1', { rating: 5 }),
    ).rejects.toBeInstanceOf(ForbiddenException);

    await expect(
      makeService({
        id: 'b-1',
        customerId: 'owner-1',
        status: BookingStatus.COMPLETED,
        business: { id: 'biz-1', ownerId: 'owner-1' },
        review: null,
      }).createReview('b-1', 'owner-1', { rating: 5 }),
    ).rejects.toBeInstanceOf(ForbiddenException);

    await expect(
      makeService({
        id: 'b-1',
        customerId: 'cust-1',
        status: BookingStatus.CONFIRMED,
        business: { id: 'biz-1', ownerId: 'owner-1' },
        review: null,
      }).createReview('b-1', 'cust-1', { rating: 5 }),
    ).rejects.toBeInstanceOf(BadRequestException);

    await expect(
      makeService({
        id: 'b-1',
        customerId: 'cust-1',
        status: BookingStatus.COMPLETED,
        business: { id: 'biz-1', ownerId: 'owner-1' },
        review: { id: 'existing-rev' },
      }).createReview('b-1', 'cust-1', { rating: 5 }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('lists paginated public reviews without leaking private PII', async () => {
    const prisma = {
      business: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'biz-1',
          status: BusinessStatus.ACTIVE,
          owner: { isActive: true },
        }),
      },
      review: {
        count: jest.fn().mockResolvedValue(1),
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'rev-1',
            rating: 5,
            comment: 'Great!',
            createdAt: new Date('2026-12-01T12:00:00Z'),
            customer: { firstName: 'Maya', lastName: 'Patel' },
          },
        ]),
      },
    } as unknown as PrismaService;

    const service = new ReviewsService(prisma);
    const page = await service.listPublicReviews('austin-glow', { page: 1, limit: 10, sort: 'newest' });

    expect(page.total).toBe(1);
    expect(page.totalPages).toBe(1);
    expect(page.items[0].author).toEqual({ firstName: 'Maya', lastInitial: 'P.' });
    expect(JSON.stringify(page)).not.toContain('Patel');
    expect(JSON.stringify(page)).not.toContain('email');
  });
});
