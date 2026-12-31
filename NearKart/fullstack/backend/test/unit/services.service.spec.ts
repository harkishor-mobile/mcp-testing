import { ForbiddenException } from '@nestjs/common';
import { BusinessStatus } from '@prisma/client';
import { ServicesService } from '../../src/modules/services/services.service';
import type { CloudinaryService } from '../../src/modules/uploads/cloudinary.service';
import type { PrismaService } from '../../src/prisma/prisma.service';

describe('ServicesService', () => {
  const cloudinaryMock = {
    replaceImage: jest.fn(),
    getOwnerPrefix: jest.fn((_p: string, id: string) => `nearkart/services/${id}/`),
    assertOwnershipPrefix: jest.fn(),
    deleteAssetSafely: jest.fn(),
  } as unknown as CloudinaryService;

  it('rejects cross-owner service mutation with 403 Forbidden', async () => {
    const prisma = {
      business: {
        findUnique: jest.fn().mockResolvedValue({ id: 'biz-1', status: BusinessStatus.ACTIVE }),
      },
      service: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'svc-other',
          businessId: 'biz-2',
          isActive: true,
          imagePublicId: null,
        }),
      },
    } as unknown as PrismaService;
    const service = new ServicesService(prisma, cloudinaryMock);
    await expect(service.deactivateService('owner-1', 'svc-other')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('auto-pauses ACTIVE business and returns warning when deactivating the last active service', async () => {
    const txMock = {
      service: {
        update: jest.fn().mockResolvedValue({
          id: 'svc-1',
          businessId: 'biz-1',
          categoryId: 'cat-1',
          category: { id: 'cat-1', name: 'Hair', slug: 'hair' },
          name: 'Haircut',
          description: null,
          durationMinutes: 45,
          priceCents: 5000,
          currency: 'USD',
          imageUrl: null,
          isActive: false,
          displayOrder: 0,
          createdAt: new Date(),
          updatedAt: new Date(),
        }),
        count: jest.fn().mockResolvedValue(0),
      },
      business: {
        update: jest.fn().mockResolvedValue({ status: BusinessStatus.PAUSED }),
      },
    };
    const prisma = {
      business: {
        findUnique: jest.fn().mockResolvedValue({ id: 'biz-1', status: BusinessStatus.ACTIVE }),
      },
      service: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'svc-1',
          businessId: 'biz-1',
          isActive: true,
          imagePublicId: null,
        }),
      },
      $transaction: jest.fn(async (cb: (tx: typeof txMock) => Promise<unknown>) => cb(txMock)),
    } as unknown as PrismaService;

    const service = new ServicesService(prisma, cloudinaryMock);
    const result = await service.deactivateService('owner-1', 'svc-1');

    expect(result.businessAutoPaused).toBe(true);
    expect(result.warning).toMatch(/automatically paused/i);
    expect(txMock.business.update).toHaveBeenCalledWith({
      where: { id: 'biz-1' },
      data: { status: BusinessStatus.PAUSED },
    });
  });
});
