import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { BusinessStatus } from '@prisma/client';
import { BusinessesService } from '../../src/modules/businesses/businesses.service';
import type { GeoapifyService } from '../../src/modules/location/geoapify.service';
import type { CloudinaryService } from '../../src/modules/uploads/cloudinary.service';
import type { PrismaService } from '../../src/prisma/prisma.service';

const baseDto = {
  name: 'Austin Glow Studio',
  description: 'Full-service beauty studio in South Congress Austin.',
  categoryIds: ['11111111-1111-4111-8111-111111111111'],
  phone: '+15125550101',
  email: 'hello@austinglow.example',
  addressLine1: '1200 S Congress Ave',
  city: 'Austin',
  state: 'TX',
  postalCode: '78704',
  country: 'US',
};

function makeGeoMock() {
  return {
    geocodeAddress: jest.fn().mockResolvedValue({
      formattedAddress: '1200 S Congress Ave, Austin, TX 78704, US',
      addressLine1: '1200 S Congress Ave',
      city: 'Austin',
      state: 'TX',
      postalCode: '78704',
      country: 'US',
      latitude: 30.2512,
      longitude: -97.7495,
      withinGreaterAustin: true,
    }),
    isWithinAustinBounds: jest.fn().mockReturnValue(true),
    assertValidCoordinates: jest.fn(),
  } as unknown as jest.Mocked<GeoapifyService>;
}

function makeCloudinaryMock() {
  return {
    uploadImage: jest.fn().mockResolvedValue({
      publicId: 'nearkart/businesses/biz-1/img-1',
      url: 'https://cdn.example/biz-1/img-1',
      format: 'png',
      width: 1600,
      height: 1200,
      bytes: 1200,
    }),
    buildOptimizedUrl: jest.fn((id: string) => `https://cdn.example/thumb/${id}`),
    getOwnerPrefix: jest.fn((_p: string, id: string) => `nearkart/businesses/${id}/`),
    deleteAssetSafely: jest.fn().mockResolvedValue(undefined),
  } as unknown as jest.Mocked<CloudinaryService>;
}

describe('BusinessesService', () => {
  it('enforces one business per owner (409) and creates DRAFT business with Greater Austin geocode', async () => {
    const prisma = {
      business: {
        findUnique: jest.fn().mockResolvedValueOnce({ id: 'existing-biz' }),
        create: jest.fn(),
      },
      category: { findMany: jest.fn() },
    } as unknown as PrismaService;
    const service = new BusinessesService(prisma, makeGeoMock(), makeCloudinaryMock());

    await expect(service.createBusiness('owner-1', baseDto)).rejects.toBeInstanceOf(
      ConflictException,
    );

    const geo = makeGeoMock();
    const prismaCreate = {
      business: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({
          id: 'biz-1',
          ownerId: 'owner-1',
          ...baseDto,
          addressLine2: null,
          slug: 'austin-glow-studio',
          latitude: 30.2512,
          longitude: -97.7495,
          timezone: 'America/Chicago',
          status: BusinessStatus.DRAFT,
          isVerified: false,
          submittedForReviewAt: null,
          approvedAt: null,
          cancellationHours: 24,
          slotIntervalMinutes: 15,
          minLeadTimeMinutes: 60,
          bufferMinutes: 0,
          maxAdvanceDays: 90,
          averageRating: 0,
          reviewCount: 0,
          categories: [],
          images: [],
          services: [],
          hours: [],
        }),
      },
      category: {
        findMany: jest.fn().mockResolvedValue([{ id: baseDto.categoryIds[0] }]),
      },
    } as unknown as PrismaService;

    const svc2 = new BusinessesService(prismaCreate, geo, makeCloudinaryMock());
    const created = await svc2.createBusiness('owner-1', baseDto);
    expect(created.status).toBe(BusinessStatus.DRAFT);
    expect(created.isVerified).toBe(false);
    expect(geo.geocodeAddress).toHaveBeenCalledTimes(1);
  });

  it('rejects submit-for-review when readiness checklist is incomplete', async () => {
    const prisma = {
      business: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'biz-1',
          status: BusinessStatus.DRAFT,
          latitude: 30.25,
          longitude: -97.75,
          services: [],
          hours: [],
        }),
      },
    } as unknown as PrismaService;
    const service = new BusinessesService(prisma, makeGeoMock(), makeCloudinaryMock());
    await expect(service.submitForReview('owner-1')).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('hides inactive owner or zero-service businesses from public profile GET /businesses/:slug', async () => {
    const prisma = {
      business: {
        findUnique: jest.fn().mockResolvedValueOnce({
          id: 'biz-1',
          status: BusinessStatus.ACTIVE,
          owner: { isActive: false },
          services: [{ id: 's-1' }],
          categories: [],
          images: [],
          hours: [],
        }),
      },
    } as unknown as PrismaService;
    const service = new BusinessesService(prisma, makeGeoMock(), makeCloudinaryMock());
    await expect(service.getPublicBusinessBySlug('austin-glow')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('enforces max 15 gallery images and promotes next cover when deleting cover image', async () => {
    const prismaFull = {
      business: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'biz-1',
          images: Array.from({ length: 15 }, (_, i) => ({ id: `img-${i}`, displayOrder: i })),
        }),
      },
    } as unknown as PrismaService;
    const svcFull = new BusinessesService(prismaFull, makeGeoMock(), makeCloudinaryMock());
    await expect(
      svcFull.uploadGalleryImage('owner-1', { buffer: Buffer.from('x'), mimetype: 'image/png', size: 1 }),
    ).rejects.toThrow(/15/);

    const cloudinaryMock = makeCloudinaryMock();
    const txMock = {
      businessImage: {
        delete: jest.fn().mockResolvedValue({}),
        findFirst: jest.fn().mockResolvedValue({ id: 'img-2' }),
        update: jest.fn().mockResolvedValue({}),
      },
    };
    const prismaDel = {
      business: { findUnique: jest.fn().mockResolvedValue({ id: 'biz-1' }) },
      businessImage: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'img-1',
          businessId: 'biz-1',
          isCover: true,
          publicId: 'nearkart/businesses/biz-1/img-1',
        }),
      },
      $transaction: jest.fn(async (cb: (tx: typeof txMock) => Promise<unknown>) => cb(txMock)),
    } as unknown as PrismaService;

    const svcDel = new BusinessesService(prismaDel, makeGeoMock(), cloudinaryMock);
    const out = await svcDel.deleteGalleryImage('owner-1', 'img-1');
    expect(out.promotedCoverImageId).toBe('img-2');
    expect(txMock.businessImage.update).toHaveBeenCalledWith({
      where: { id: 'img-2' },
      data: { isCover: true },
    });
    expect(cloudinaryMock.deleteAssetSafely).toHaveBeenCalledTimes(1);
  });

  it('blocks deleting another owner image (403) and rejects unpaired lat/lng on search', async () => {
    const prisma = {
      business: { findUnique: jest.fn().mockResolvedValue({ id: 'biz-1' }) },
      businessImage: {
        findUnique: jest.fn().mockResolvedValue({ id: 'img-9', businessId: 'other-biz' }),
      },
    } as unknown as PrismaService;
    const service = new BusinessesService(prisma, makeGeoMock(), makeCloudinaryMock());
    await expect(service.deleteGalleryImage('owner-1', 'img-9')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    await expect(service.searchPublicBusinesses({ lat: 30.26 })).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });
});
