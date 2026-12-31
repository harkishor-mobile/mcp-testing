import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BookingStatus, BusinessStatus, type Prisma } from '@prisma/client';
import type { PaginatedData } from '../../common/dto/api-response.dto';
import { PrismaService } from '../../prisma/prisma.service';
import type {
  CreateReviewDto,
  ListReviewsQueryDto,
  PublicReviewDto,
} from './reviews.dto';

function toLastInitial(lastName: string): string {
  const trimmed = lastName.trim();
  return trimmed.length > 0 ? `${trimmed[0].toUpperCase()}.` : '';
}

@Injectable()
export class ReviewsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Creates a verified review for a COMPLETED booking (ADR-12, HIGH-4, HIGH-5):
   * - Caller must be booking.customerId.
   * - Business owner cannot review their own business (403).
   * - One review per booking (409 duplicate).
   * - Atomically recalculates Business.averageRating and Business.reviewCount inside transaction.
   */
  async createReview(
    bookingId: string,
    userId: string,
    dto: CreateReviewDto,
  ): Promise<PublicReviewDto> {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        business: { select: { id: true, ownerId: true } },
        review: { select: { id: true } },
      },
    });

    if (!booking) {
      throw new NotFoundException('Booking not found.');
    }

    if (booking.customerId !== userId) {
      throw new ForbiddenException('Only the booking customer can leave a review.');
    }

    if (booking.business.ownerId === userId) {
      throw new ForbiddenException('Business owners cannot review their own business.');
    }

    if (booking.status !== BookingStatus.COMPLETED) {
      throw new BadRequestException('Only completed bookings can be reviewed.');
    }

    if (booking.review) {
      throw new ConflictException('A review has already been submitted for this booking.');
    }

    const created = await this.prisma.$transaction(async (tx) => {
      const review = await tx.review.create({
        data: {
          bookingId: booking.id,
          customerId: userId,
          businessId: booking.business.id,
          rating: dto.rating,
          comment: dto.comment ?? null,
          isVisible: true,
        },
        include: {
          customer: { select: { firstName: true, lastName: true } },
        },
      });

      const stats = await tx.review.aggregate({
        where: { businessId: booking.business.id, isVisible: true },
        _avg: { rating: true },
        _count: { _all: true },
      });

      const avg = stats._avg.rating ? Number(stats._avg.rating.toFixed(2)) : 0;
      const count = stats._count._all;

      await tx.business.update({
        where: { id: booking.business.id },
        data: {
          averageRating: avg,
          reviewCount: count,
        },
      });

      return review;
    });

    return {
      id: created.id,
      rating: created.rating,
      comment: created.comment,
      createdAt: created.createdAt,
      author: {
        firstName: created.customer.firstName,
        lastInitial: toLastInitial(created.customer.lastName),
      },
    };
  }

  /**
   * Public paginated business reviews with zero private PII
   * (exposes only firstName + lastInitial).
   */
  async listPublicReviews(
    slug: string,
    query: ListReviewsQueryDto,
  ): Promise<PaginatedData<PublicReviewDto>> {
    const business = await this.prisma.business.findUnique({
      where: { slug: slug.trim().toLowerCase() },
      include: { owner: { select: { isActive: true } } },
    });

    if (
      !business ||
      business.status !== BusinessStatus.ACTIVE ||
      !business.owner.isActive
    ) {
      throw new NotFoundException('Business not found.');
    }

    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;

    let orderBy: Prisma.ReviewOrderByWithRelationInput[];
    switch (query.sort) {
      case 'highest':
        orderBy = [{ rating: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }];
        break;
      case 'lowest':
        orderBy = [{ rating: 'asc' }, { createdAt: 'desc' }, { id: 'desc' }];
        break;
      default:
        orderBy = [{ createdAt: 'desc' }, { id: 'desc' }];
        break;
    }

    const where: Prisma.ReviewWhereInput = {
      businessId: business.id,
      isVisible: true,
      ...(typeof query.minRating === 'number' ? { rating: { gte: query.minRating } } : {}),
      ...(query.search && query.search.trim().length > 0
        ? {
            comment: {
              contains: query.search.trim(),
              mode: 'insensitive',
            },
          }
        : {}),
    };

    const [total, rows] = await Promise.all([
      this.prisma.review.count({ where }),
      this.prisma.review.findMany({
        where,
        orderBy,
        skip,
        take: limit,
        select: {
          id: true,
          rating: true,
          comment: true,
          createdAt: true,
          customer: {
            select: { firstName: true, lastName: true },
          },
        },
      }),
    ]);

    const items: PublicReviewDto[] = rows.map((r) => ({
      id: r.id,
      rating: r.rating,
      comment: r.comment,
      createdAt: r.createdAt,
      author: {
        firstName: r.customer.firstName,
        lastInitial: toLastInitial(r.customer.lastName),
      },
    }));

    return {
      items,
      page,
      limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / limit),
    };
  }
}
