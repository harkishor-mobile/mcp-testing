import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BookingStatus, BusinessStatus, Prisma } from '@prisma/client';
import type { PaginatedData } from '../../common/dto/api-response.dto';
import { generateUniqueSlug } from '../../common/utils/slug.util';
import { PrismaService } from '../../prisma/prisma.service';
import { GeoapifyService } from '../location/geoapify.service';
import { CloudinaryService } from '../uploads/cloudinary.service';
import type {
  BusinessImageDto,
  CreateBusinessDto,
  OwnerBusinessResponseDto,
  PublicBusinessCardDto,
  ReorderBusinessImagesDto,
  SearchBusinessesQueryDto,
  UpdateBusinessDto,
} from './businesses.dto';

export interface UploadedFileInput {
  buffer: Buffer;
  mimetype: string;
  size: number;
}

const MAX_GALLERY_IMAGES = 15;
const EARTH_RADIUS_MILES = 3958.8;

interface SearchIdRow {
  id: string;
  distance_miles: number | null;
  starting_price_cents: number | null;
}

interface SearchCountRow {
  total: bigint | number;
}

@Injectable()
export class BusinessesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly geoapifyService: GeoapifyService,
    private readonly cloudinaryService: CloudinaryService,
  ) {}

  /**
   * Public Greater Austin search using parameterized SQL, pg_trgm keyword matching,
   * Haversine distance in miles, and matching COUNT(*) pagination (ADR-13, ADR-17, HIGH-4).
   * Explicitly excludes nextAvailableSlot per ADR-13.
   */
  async searchPublicBusinesses(
    query: SearchBusinessesQueryDto,
  ): Promise<PaginatedData<PublicBusinessCardDto>> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 12;
    const offset = (page - 1) * limit;

    const hasLat = typeof query.lat === 'number';
    const hasLng = typeof query.lng === 'number';
    if (hasLat !== hasLng) {
      throw new BadRequestException('Both lat and lng must be provided together.');
    }

    const useGeo = hasLat && hasLng;
    const lat = query.lat ?? 0;
    const lng = query.lng ?? 0;
    const radiusMiles = query.radiusMiles ?? 15;

    if (useGeo) {
      this.geoapifyService.assertValidCoordinates(lat, lng, false);
    }

    const conditions: Prisma.Sql[] = [
      Prisma.sql`b."status" = 'ACTIVE'`,
      Prisma.sql`u."isActive" = true`,
      Prisma.sql`EXISTS (SELECT 1 FROM "Service" s_any WHERE s_any."businessId" = b."id" AND s_any."isActive" = true)`,
    ];

    const keyword = (query.q?.trim() || query.search?.trim() || '');
    if (keyword.length > 0) {
      const pattern = `%${keyword}%`;
      conditions.push(
        Prisma.sql`(
          b."name" ILIKE ${pattern}
          OR b."description" ILIKE ${pattern}
          OR b."city" ILIKE ${pattern}
          OR b."addressLine1" ILIKE ${pattern}
          OR similarity(b."name", ${keyword}::text) > 0.2
          OR EXISTS (
            SELECT 1 FROM "Service" sq
            WHERE sq."businessId" = b."id"
              AND sq."isActive" = true
              AND (sq."name" ILIKE ${pattern} OR similarity(sq."name", ${keyword}::text) > 0.2)
          )
        )`,
      );
    }

    if (query.city && query.city.trim().length > 0) {
      conditions.push(Prisma.sql`b."city" ILIKE ${query.city.trim()}`);
    }

    if (query.category) {
      conditions.push(
        Prisma.sql`EXISTS (
          SELECT 1
          FROM "BusinessCategory" bc
          INNER JOIN "Category" c ON c."id" = bc."categoryId"
          WHERE bc."businessId" = b."id"
            AND c."slug" = ${query.category.toLowerCase()}
            AND c."isActive" = true
        )`,
      );
    }

    if (typeof query.minRating === 'number') {
      conditions.push(Prisma.sql`b."averageRating" >= ${query.minRating}::numeric`);
    }

    if (typeof query.minPriceCents === 'number' || typeof query.maxPriceCents === 'number') {
      const minP = query.minPriceCents ?? 0;
      const maxP = query.maxPriceCents ?? 10_000_000;
      conditions.push(
        Prisma.sql`EXISTS (
          SELECT 1 FROM "Service" sp
          WHERE sp."businessId" = b."id"
            AND sp."isActive" = true
            AND sp."priceCents" >= ${minP}::int
            AND sp."priceCents" <= ${maxP}::int
        )`,
      );
    }

    const distanceExpr = useGeo
      ? Prisma.sql`(
          ${EARTH_RADIUS_MILES}::float8 * 2.0::float8 * asin(sqrt(
            least(1.0::float8,
              power(sin(radians((b."latitude"::float8 - ${lat}::float8) / 2.0::float8)), 2) +
              cos(radians(${lat}::float8)) * cos(radians(b."latitude"::float8)) *
              power(sin(radians((b."longitude"::float8 - ${lng}::float8) / 2.0::float8)), 2)
            )
          ))
        )`
      : Prisma.sql`NULL::float8`;

    if (useGeo) {
      // Bounding-box pre-filter leverages the (latitude, longitude) index before Haversine.
      const latDelta = radiusMiles / 69.0;
      const cosLat = Math.max(Math.abs(Math.cos((lat * Math.PI) / 180)), 0.01);
      const lngDelta = radiusMiles / (69.0 * cosLat);
      conditions.push(
        Prisma.sql`b."latitude" BETWEEN ${(lat - latDelta)}::numeric AND ${(lat + latDelta)}::numeric`,
        Prisma.sql`b."longitude" BETWEEN ${(lng - lngDelta)}::numeric AND ${(lng + lngDelta)}::numeric`,
        Prisma.sql`${distanceExpr} <= ${radiusMiles}::float8`,
      );
    }

    const whereSql = Prisma.join(conditions, ' AND ');

    const effectiveSort = query.sortBy ?? query.sort ?? 'relevance';
    const isAsc = query.sortOrder === 'asc';

    let orderSql: Prisma.Sql;
    switch (effectiveSort) {
      case 'distance':
        orderSql = useGeo
          ? isAsc || !query.sortOrder
            ? Prisma.sql`distance_miles ASC NULLS LAST, b."averageRating" DESC, b."reviewCount" DESC, b."id" ASC`
            : Prisma.sql`distance_miles DESC NULLS LAST, b."averageRating" DESC, b."reviewCount" DESC, b."id" ASC`
          : Prisma.sql`b."averageRating" DESC, b."reviewCount" DESC, b."id" ASC`;
        break;
      case 'rating':
        orderSql =
          query.sortOrder === 'asc'
            ? Prisma.sql`b."averageRating" ASC, b."reviewCount" ASC, b."name" ASC, b."id" ASC`
            : Prisma.sql`b."averageRating" DESC, b."reviewCount" DESC, b."name" ASC, b."id" ASC`;
        break;
      case 'price':
        orderSql =
          query.sortOrder === 'desc'
            ? Prisma.sql`starting_price_cents DESC NULLS LAST, b."averageRating" DESC, b."id" ASC`
            : Prisma.sql`starting_price_cents ASC NULLS LAST, b."averageRating" DESC, b."id" ASC`;
        break;
      case 'name':
        orderSql =
          query.sortOrder === 'desc'
            ? Prisma.sql`b."name" DESC, b."id" ASC`
            : Prisma.sql`b."name" ASC, b."id" ASC`;
        break;
      case 'createdAt':
        orderSql =
          query.sortOrder === 'asc'
            ? Prisma.sql`b."createdAt" ASC, b."id" ASC`
            : Prisma.sql`b."createdAt" DESC, b."id" ASC`;
        break;
      default:
        orderSql = keyword
          ? Prisma.sql`similarity(b."name", ${keyword}::text) DESC, b."averageRating" DESC, b."reviewCount" DESC, b."id" ASC`
          : Prisma.sql`b."averageRating" DESC, b."reviewCount" DESC, b."createdAt" DESC, b."id" ASC`;
        break;
    }

    const countRows = await this.prisma.$queryRaw<SearchCountRow[]>(Prisma.sql`
      SELECT COUNT(*)::bigint AS total
      FROM "Business" b
      INNER JOIN "User" u ON u."id" = b."ownerId"
      WHERE ${whereSql}
    `);
    const total = Number(countRows[0]?.total ?? 0);

    if (total === 0) {
      return { items: [], page, limit, total: 0, totalPages: 0 };
    }

    const matchedRows = await this.prisma.$queryRaw<SearchIdRow[]>(Prisma.sql`
      SELECT
        b."id",
        ${distanceExpr} AS distance_miles,
        (
          SELECT MIN(s_min."priceCents")
          FROM "Service" s_min
          WHERE s_min."businessId" = b."id" AND s_min."isActive" = true
        ) AS starting_price_cents
      FROM "Business" b
      INNER JOIN "User" u ON u."id" = b."ownerId"
      WHERE ${whereSql}
      ORDER BY ${orderSql}
      LIMIT ${limit} OFFSET ${offset}
    `);

    const ids = matchedRows.map((r) => r.id);
    const metaById = new Map(matchedRows.map((r) => [r.id, r]));

    const businesses = await this.prisma.business.findMany({
      where: { id: { in: ids } },
      include: {
        categories: {
          where: { category: { isActive: true } },
          include: { category: { select: { id: true, name: true, slug: true } } },
        },
        images: {
          where: { isCover: true },
          take: 1,
        },
      },
    });
    const businessById = new Map(businesses.map((b) => [b.id, b]));

    const items: PublicBusinessCardDto[] = [];
    for (const id of ids) {
      const b = businessById.get(id);
      if (!b) continue;
      const meta = metaById.get(id);
      const cover = b.images[0] ?? null;
      items.push({
        id: b.id,
        name: b.name,
        slug: b.slug,
        city: b.city,
        state: b.state,
        latitude: Number(b.latitude),
        longitude: Number(b.longitude),
        isVerified: b.isVerified,
        averageRating: Number(b.averageRating),
        reviewCount: b.reviewCount,
        startingPriceCents: meta?.starting_price_cents ?? null,
        distanceMiles:
          typeof meta?.distance_miles === 'number'
            ? Number(meta.distance_miles.toFixed(2))
            : null,
        coverImage: cover ? this.toImageDto(cover) : null,
        categories: b.categories.map((bc) => bc.category),
      });
    }

    return {
      items,
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * Public business profile by slug.
   * Strictly enforces ACTIVE + active owner + >= 1 active service (HIGH-4, NEW-7).
   */
  async getPublicBusinessBySlug(slug: string) {
    const normalizedSlug = slug.trim().toLowerCase();
    const business = await this.prisma.business.findUnique({
      where: { slug: normalizedSlug },
      include: {
        owner: { select: { isActive: true } },
        categories: {
          where: { category: { isActive: true } },
          include: { category: { select: { id: true, name: true, slug: true } } },
        },
        images: {
          orderBy: [{ isCover: 'desc' }, { displayOrder: 'asc' }, { createdAt: 'asc' }],
        },
        hours: {
          orderBy: { dayOfWeek: 'asc' },
        },
        services: {
          where: { isActive: true },
          orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
          include: { category: { select: { id: true, name: true, slug: true } } },
        },
      },
    });

    if (
      !business ||
      business.status !== BusinessStatus.ACTIVE ||
      !business.owner.isActive ||
      business.services.length === 0
    ) {
      throw new NotFoundException('Business not found.');
    }

    return {
      id: business.id,
      name: business.name,
      slug: business.slug,
      description: business.description,
      phone: business.phone,
      email: business.email,
      addressLine1: business.addressLine1,
      addressLine2: business.addressLine2,
      city: business.city,
      state: business.state,
      postalCode: business.postalCode,
      country: business.country,
      latitude: Number(business.latitude),
      longitude: Number(business.longitude),
      timezone: business.timezone,
      isVerified: business.isVerified,
      cancellationHours: business.cancellationHours,
      slotIntervalMinutes: business.slotIntervalMinutes,
      minLeadTimeMinutes: business.minLeadTimeMinutes,
      bufferMinutes: business.bufferMinutes,
      maxAdvanceDays: business.maxAdvanceDays,
      averageRating: Number(business.averageRating),
      reviewCount: business.reviewCount,
      categories: business.categories.map((bc) => bc.category),
      images: business.images.map((img) => this.toImageDto(img)),
      hours: business.hours.map((h) => ({
        dayOfWeek: h.dayOfWeek,
        openTime: h.openTime,
        closeTime: h.closeTime,
        isClosed: h.isClosed,
      })),
      services: business.services.map((s) => ({
        id: s.id,
        name: s.name,
        description: s.description,
        durationMinutes: s.durationMinutes,
        priceCents: s.priceCents,
        currency: s.currency,
        imageUrl: s.imageUrl,
        displayOrder: s.displayOrder,
        category: s.category,
      })),
    };
  }

  async getMyBusiness(ownerId: string): Promise<OwnerBusinessResponseDto> {
    const business = await this.prisma.business.findUnique({
      where: { ownerId },
      include: {
        categories: {
          include: { category: { select: { id: true, name: true, slug: true } } },
        },
        images: {
          orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
        },
        services: {
          where: { isActive: true },
          select: { id: true },
        },
        hours: {
          select: { id: true },
        },
      },
    });

    if (!business) {
      throw new NotFoundException('Business profile not yet created.');
    }

    return this.toOwnerBusinessDto(business);
  }

  async createBusiness(
    ownerId: string,
    dto: CreateBusinessDto,
  ): Promise<OwnerBusinessResponseDto> {
    const existing = await this.prisma.business.findUnique({
      where: { ownerId },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException('Each business owner may manage only one business.');
    }

    await this.assertActiveCategories(dto.categoryIds);

    const fullAddress = [
      dto.addressLine1,
      dto.addressLine2,
      dto.city,
      dto.state,
      dto.postalCode,
      dto.country ?? 'US',
    ]
      .filter(Boolean)
      .join(', ');
    const geocoded = await this.geoapifyService.geocodeAddress(fullAddress, true);

    const slug = await generateUniqueSlug(dto.name, async (candidate) => {
      const found = await this.prisma.business.findUnique({
        where: { slug: candidate },
        select: { id: true },
      });
      return found !== null;
    });

    const created = await this.prisma.business.create({
      data: {
        ownerId,
        name: dto.name,
        slug,
        description: dto.description,
        phone: dto.phone,
        email: dto.email,
        addressLine1: geocoded.addressLine1 || dto.addressLine1,
        addressLine2: dto.addressLine2 ?? null,
        city: geocoded.city || dto.city,
        state: (geocoded.state || dto.state).toUpperCase(),
        postalCode: geocoded.postalCode || dto.postalCode,
        country: (geocoded.country || dto.country || 'US').toUpperCase(),
        latitude: geocoded.latitude,
        longitude: geocoded.longitude,
        status: BusinessStatus.DRAFT,
        isVerified: false,
        categories: {
          create: dto.categoryIds.map((categoryId) => ({ categoryId })),
        },
      },
      include: {
        categories: {
          include: { category: { select: { id: true, name: true, slug: true } } },
        },
        images: { orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }] },
        services: { where: { isActive: true }, select: { id: true } },
        hours: { select: { id: true } },
      },
    });

    return this.toOwnerBusinessDto(created);
  }

  async updateBusiness(
    ownerId: string,
    dto: UpdateBusinessDto,
  ): Promise<OwnerBusinessResponseDto> {
    const existing = await this.prisma.business.findUnique({
      where: { ownerId },
    });
    if (!existing) {
      throw new NotFoundException('Business profile not found.');
    }

    if (dto.categoryIds) {
      await this.assertActiveCategories(dto.categoryIds);
    }

    let addressPatch: Partial<{
      addressLine1: string;
      addressLine2: string | null;
      city: string;
      state: string;
      postalCode: string;
      country: string;
      latitude: number;
      longitude: number;
    }> = {};

    const addressChanged =
      dto.addressLine1 !== undefined ||
      dto.addressLine2 !== undefined ||
      dto.city !== undefined ||
      dto.state !== undefined ||
      dto.postalCode !== undefined ||
      dto.country !== undefined;

    if (addressChanged) {
      const nextLine1 = dto.addressLine1 ?? existing.addressLine1;
      const nextLine2 = dto.addressLine2 !== undefined ? dto.addressLine2 : existing.addressLine2;
      const nextCity = dto.city ?? existing.city;
      const nextState = dto.state ?? existing.state;
      const nextPostal = dto.postalCode ?? existing.postalCode;
      const nextCountry = dto.country ?? existing.country;

      const fullAddress = [nextLine1, nextLine2, nextCity, nextState, nextPostal, nextCountry]
        .filter(Boolean)
        .join(', ');
      const geocoded = await this.geoapifyService.geocodeAddress(fullAddress, true);

      addressPatch = {
        addressLine1: geocoded.addressLine1 || nextLine1,
        addressLine2: nextLine2 ?? null,
        city: geocoded.city || nextCity,
        state: (geocoded.state || nextState).toUpperCase(),
        postalCode: geocoded.postalCode || nextPostal,
        country: (geocoded.country || nextCountry).toUpperCase(),
        latitude: geocoded.latitude,
        longitude: geocoded.longitude,
      };
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      if (dto.categoryIds) {
        await tx.businessCategory.deleteMany({ where: { businessId: existing.id } });
        await tx.businessCategory.createMany({
          data: dto.categoryIds.map((categoryId) => ({
            businessId: existing.id,
            categoryId,
          })),
        });
      }

      // Slug remains immutable post-approval (ADR-04).
      return tx.business.update({
        where: { id: existing.id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name } : {}),
          ...(dto.description !== undefined ? { description: dto.description } : {}),
          ...(dto.phone !== undefined ? { phone: dto.phone } : {}),
          ...(dto.email !== undefined ? { email: dto.email } : {}),
          ...(dto.cancellationHours !== undefined
            ? { cancellationHours: dto.cancellationHours }
            : {}),
          ...(dto.slotIntervalMinutes !== undefined
            ? { slotIntervalMinutes: dto.slotIntervalMinutes }
            : {}),
          ...(dto.minLeadTimeMinutes !== undefined
            ? { minLeadTimeMinutes: dto.minLeadTimeMinutes }
            : {}),
          ...(dto.bufferMinutes !== undefined ? { bufferMinutes: dto.bufferMinutes } : {}),
          ...(dto.maxAdvanceDays !== undefined ? { maxAdvanceDays: dto.maxAdvanceDays } : {}),
          ...addressPatch,
        },
        include: {
          categories: {
            include: { category: { select: { id: true, name: true, slug: true } } },
          },
          images: { orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }] },
          services: { where: { isActive: true }, select: { id: true } },
          hours: { select: { id: true } },
        },
      });
    });

    return this.toOwnerBusinessDto(updated);
  }

  async submitForReview(ownerId: string): Promise<OwnerBusinessResponseDto> {
    const business = await this.prisma.business.findUnique({
      where: { ownerId },
      include: {
        services: { where: { isActive: true }, select: { id: true } },
        hours: { select: { id: true } },
      },
    });
    if (!business) {
      throw new NotFoundException('Business profile not found.');
    }
    if (business.status !== BusinessStatus.DRAFT) {
      throw new ConflictException(
        `Business cannot be submitted for review from status ${business.status}.`,
      );
    }

    const missing: string[] = [];
    if (!this.geoapifyService.isWithinAustinBounds(Number(business.latitude), Number(business.longitude))) {
      missing.push('a geocoded Greater Austin address');
    }
    if (business.services.length === 0) {
      missing.push('at least one active service');
    }
    if (business.hours.length === 0) {
      missing.push('weekly operating hours');
    }
    if (missing.length > 0) {
      throw new BadRequestException(
        `Business is not ready for review. Missing: ${missing.join(', ')}.`,
      );
    }

    const updated = await this.prisma.business.update({
      where: { id: business.id },
      data: {
        status: BusinessStatus.PENDING_REVIEW,
        submittedForReviewAt: new Date(),
      },
      include: {
        categories: {
          include: { category: { select: { id: true, name: true, slug: true } } },
        },
        images: { orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }] },
        services: { where: { isActive: true }, select: { id: true } },
        hours: { select: { id: true } },
      },
    });

    return this.toOwnerBusinessDto(updated);
  }

  async pauseBusiness(
    ownerId: string,
  ): Promise<{ business: OwnerBusinessResponseDto; upcomingConfirmedBookings: number; warning?: string }> {
    const business = await this.prisma.business.findUnique({
      where: { ownerId },
      select: { id: true, status: true },
    });
    if (!business) {
      throw new NotFoundException('Business profile not found.');
    }
    if (business.status !== BusinessStatus.ACTIVE) {
      throw new ConflictException('Only an ACTIVE business can be paused.');
    }

    const upcomingConfirmedBookings = await this.prisma.booking.count({
      where: {
        businessId: business.id,
        status: BookingStatus.CONFIRMED,
        endAt: { gt: new Date() },
      },
    });

    const updated = await this.prisma.business.update({
      where: { id: business.id },
      data: { status: BusinessStatus.PAUSED },
      include: {
        categories: {
          include: { category: { select: { id: true, name: true, slug: true } } },
        },
        images: { orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }] },
        services: { where: { isActive: true }, select: { id: true } },
        hours: { select: { id: true } },
      },
    });

    return {
      business: this.toOwnerBusinessDto(updated),
      upcomingConfirmedBookings,
      ...(upcomingConfirmedBookings > 0
        ? {
            warning: `Business paused. ${upcomingConfirmedBookings} upcoming confirmed booking(s) remain active and were not cancelled.`,
          }
        : {}),
    };
  }

  async resumeBusiness(ownerId: string): Promise<OwnerBusinessResponseDto> {
    const business = await this.prisma.business.findUnique({
      where: { ownerId },
      include: {
        owner: { select: { isActive: true } },
        services: { where: { isActive: true }, select: { id: true } },
      },
    });
    if (!business) {
      throw new NotFoundException('Business profile not found.');
    }
    if (business.status !== BusinessStatus.PAUSED) {
      throw new ConflictException('Only a PAUSED business can be resumed.');
    }
    if (!business.owner.isActive) {
      throw new ForbiddenException('Cannot resume business while owner account is inactive.');
    }
    if (business.services.length === 0) {
      throw new BadRequestException(
        'Cannot resume business without at least one active service.',
      );
    }

    const updated = await this.prisma.business.update({
      where: { id: business.id },
      data: { status: BusinessStatus.ACTIVE },
      include: {
        categories: {
          include: { category: { select: { id: true, name: true, slug: true } } },
        },
        images: { orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }] },
        services: { where: { isActive: true }, select: { id: true } },
        hours: { select: { id: true } },
      },
    });

    return this.toOwnerBusinessDto(updated);
  }

  async uploadGalleryImage(
    ownerId: string,
    file: UploadedFileInput | undefined,
    altText?: string,
  ): Promise<BusinessImageDto> {
    const business = await this.prisma.business.findUnique({
      where: { ownerId },
      include: { images: { orderBy: { displayOrder: 'asc' } } },
    });
    if (!business) {
      throw new NotFoundException('Business profile not found.');
    }
    if (business.images.length >= MAX_GALLERY_IMAGES) {
      throw new BadRequestException(`A business can have at most ${MAX_GALLERY_IMAGES} gallery images.`);
    }

    const isFirstImage = business.images.length === 0;
    const nextOrder =
      business.images.length === 0
        ? 0
        : Math.max(...business.images.map((i) => i.displayOrder)) + 1;

    const uploaded = await this.cloudinaryService.uploadImage({
      buffer: file?.buffer,
      mimeType: file?.mimetype,
      profile: 'BUSINESS_GALLERY',
      ownerScopeId: business.id,
    });

    try {
      const created = await this.prisma.businessImage.create({
        data: {
          businessId: business.id,
          imageUrl: uploaded.url,
          publicId: uploaded.publicId,
          altText: altText ?? null,
          displayOrder: nextOrder,
          isCover: isFirstImage,
        },
      });
      return this.toImageDto(created);
    } catch (error: unknown) {
      const prefix = this.cloudinaryService.getOwnerPrefix('BUSINESS_GALLERY', business.id);
      await this.cloudinaryService.deleteAssetSafely(uploaded.publicId, prefix);
      throw error;
    }
  }

  async reorderGalleryImages(
    ownerId: string,
    dto: ReorderBusinessImagesDto,
  ): Promise<BusinessImageDto[]> {
    const business = await this.prisma.business.findUnique({
      where: { ownerId },
      include: { images: { select: { id: true, businessId: true } } },
    });
    if (!business) {
      throw new NotFoundException('Business profile not found.');
    }
    if (!dto.imageIds.includes(dto.coverImageId)) {
      throw new BadRequestException('coverImageId must be included in imageIds.');
    }

    const ownedIds = new Set(business.images.map((i) => i.id));
    if (dto.imageIds.length !== ownedIds.size) {
      throw new BadRequestException('imageIds must include every image in the gallery.');
    }
    for (const id of dto.imageIds) {
      if (!ownedIds.has(id)) {
        throw new ForbiddenException('You do not have permission to reorder these images.');
      }
    }

    // Clear all cover flags first to satisfy the partial unique index business_image_single_cover_idx.
    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.businessImage.updateMany({
        where: { businessId: business.id, isCover: true },
        data: { isCover: false },
      });

      for (let i = 0; i < dto.imageIds.length; i += 1) {
        const imageId = dto.imageIds[i];
        await tx.businessImage.update({
          where: { id: imageId },
          data: {
            displayOrder: i,
            isCover: imageId === dto.coverImageId,
          },
        });
      }

      return tx.businessImage.findMany({
        where: { businessId: business.id },
        orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
      });
    });

    return updated.map((img) => this.toImageDto(img));
  }

  async deleteGalleryImage(
    ownerId: string,
    imageId: string,
  ): Promise<{ deletedImageId: string; promotedCoverImageId: string | null }> {
    const business = await this.prisma.business.findUnique({
      where: { ownerId },
      select: { id: true },
    });
    if (!business) {
      throw new NotFoundException('Business profile not found.');
    }

    const target = await this.prisma.businessImage.findUnique({
      where: { id: imageId },
    });
    if (!target) {
      throw new NotFoundException('Image not found.');
    }
    if (target.businessId !== business.id) {
      throw new ForbiddenException('You do not have permission to delete this image.');
    }

    const promotedCoverImageId = await this.prisma.$transaction(async (tx) => {
      await tx.businessImage.delete({ where: { id: target.id } });

      if (!target.isCover) {
        return null;
      }

      const nextCover = await tx.businessImage.findFirst({
        where: { businessId: business.id },
        orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
        select: { id: true },
      });
      if (!nextCover) {
        return null;
      }

      await tx.businessImage.update({
        where: { id: nextCover.id },
        data: { isCover: true },
      });
      return nextCover.id;
    });

    const prefix = this.cloudinaryService.getOwnerPrefix('BUSINESS_GALLERY', business.id);
    await this.cloudinaryService.deleteAssetSafely(target.publicId, prefix);

    return { deletedImageId: target.id, promotedCoverImageId };
  }

  private async assertActiveCategories(categoryIds: string[]): Promise<void> {
    const uniqueIds = [...new Set(categoryIds)];
    const found = await this.prisma.category.findMany({
      where: { id: { in: uniqueIds }, isActive: true },
      select: { id: true },
    });
    if (found.length !== uniqueIds.length) {
      throw new BadRequestException('One or more selected categories are invalid or inactive.');
    }
  }

  private toImageDto(img: {
    id: string;
    imageUrl: string;
    publicId: string;
    altText: string | null;
    displayOrder: number;
    isCover: boolean;
  }): BusinessImageDto {
    return {
      id: img.id,
      imageUrl: img.imageUrl,
      thumbnailUrl: this.cloudinaryService.buildOptimizedUrl(
        img.publicId,
        'BUSINESS_THUMBNAIL',
      ),
      altText: img.altText,
      displayOrder: img.displayOrder,
      isCover: img.isCover,
    };
  }

  private toOwnerBusinessDto(business: {
    id: string;
    name: string;
    slug: string;
    description: string;
    phone: string;
    email: string;
    addressLine1: string;
    addressLine2: string | null;
    city: string;
    state: string;
    postalCode: string;
    country: string;
    latitude: Prisma.Decimal | number;
    longitude: Prisma.Decimal | number;
    timezone: string;
    status: BusinessStatus;
    isVerified: boolean;
    submittedForReviewAt: Date | null;
    approvedAt: Date | null;
    cancellationHours: number;
    slotIntervalMinutes: number;
    minLeadTimeMinutes: number;
    bufferMinutes: number;
    maxAdvanceDays: number;
    averageRating: Prisma.Decimal | number;
    reviewCount: number;
    categories: Array<{ category: { id: string; name: string; slug: string } }>;
    images: Array<{
      id: string;
      imageUrl: string;
      publicId: string;
      altText: string | null;
      displayOrder: number;
      isCover: boolean;
    }>;
    services: Array<{ id: string }>;
    hours: Array<{ id: string }>;
  }): OwnerBusinessResponseDto {
    const lat = Number(business.latitude);
    const lng = Number(business.longitude);
    const hasGeocodedAddress = this.geoapifyService.isWithinAustinBounds(lat, lng);
    const hasActiveService = business.services.length > 0;
    const hasOperatingHours = business.hours.length > 0;

    return {
      id: business.id,
      name: business.name,
      slug: business.slug,
      description: business.description,
      phone: business.phone,
      email: business.email,
      addressLine1: business.addressLine1,
      addressLine2: business.addressLine2,
      city: business.city,
      state: business.state,
      postalCode: business.postalCode,
      country: business.country,
      latitude: lat,
      longitude: lng,
      timezone: business.timezone,
      status: business.status,
      isVerified: business.isVerified,
      submittedForReviewAt: business.submittedForReviewAt,
      approvedAt: business.approvedAt,
      cancellationHours: business.cancellationHours,
      slotIntervalMinutes: business.slotIntervalMinutes,
      minLeadTimeMinutes: business.minLeadTimeMinutes,
      bufferMinutes: business.bufferMinutes,
      maxAdvanceDays: business.maxAdvanceDays,
      averageRating: Number(business.averageRating),
      reviewCount: business.reviewCount,
      categories: business.categories.map((bc) => bc.category),
      images: business.images.map((img) => this.toImageDto(img)),
      readiness: {
        hasGeocodedAddress,
        hasActiveService,
        hasOperatingHours,
        readyForReview: hasGeocodedAddress && hasActiveService && hasOperatingHours,
      },
    };
  }
}
