import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BusinessStatus, type Prisma } from '@prisma/client';
import type { PaginatedData } from '../../common/dto/api-response.dto';
import { buildPaginatedData } from '../../common/dto/pagination-query.dto';
import { PrismaService } from '../../prisma/prisma.service';
import type { UploadedFileInput } from '../businesses/businesses.service';
import { CloudinaryService } from '../uploads/cloudinary.service';
import type {
  CreateServiceDto,
  ListOwnerServicesQueryDto,
  ReorderServicesDto,
  ServiceResponseDto,
  UpdateServiceDto,
} from './services.dto';

export interface ServiceMutationResult {
  service: ServiceResponseDto;
  businessAutoPaused?: boolean;
  warning?: string;
}

@Injectable()
export class ServicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cloudinaryService: CloudinaryService,
  ) {}

  async listOwnerServices(
    ownerId: string,
    query: ListOwnerServicesQueryDto = {},
  ): Promise<PaginatedData<ServiceResponseDto>> {
    const business = await this.requireOwnerBusiness(ownerId);
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const search = query.search?.trim();

    const where: Prisma.ServiceWhereInput = {
      businessId: business.id,
      ...(query.categoryId ? { categoryId: query.categoryId } : {}),
      ...(typeof query.isActive === 'boolean' ? { isActive: query.isActive } : {}),
      ...(search && search.length > 0
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { description: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const dir = query.sortOrder === 'desc' ? 'desc' : 'asc';
    let orderBy: Prisma.ServiceOrderByWithRelationInput[];
    switch (query.sortBy) {
      case 'name':
        orderBy = [{ name: dir }, { id: 'asc' }];
        break;
      case 'price':
        orderBy = [{ priceCents: dir }, { id: 'asc' }];
        break;
      case 'duration':
        orderBy = [{ durationMinutes: dir }, { id: 'asc' }];
        break;
      case 'createdAt':
        orderBy = [{ createdAt: query.sortOrder === 'asc' ? 'asc' : 'desc' }, { id: 'desc' }];
        break;
      default:
        orderBy = [{ displayOrder: dir }, { createdAt: 'asc' }, { id: 'asc' }];
        break;
    }

    const [total, services] = await Promise.all([
      this.prisma.service.count({ where }),
      this.prisma.service.findMany({
        where,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
        include: { category: { select: { id: true, name: true, slug: true } } },
      }),
    ]);

    return buildPaginatedData(
      services.map((s) => this.toDto(s)),
      total,
      page,
      limit,
    );
  }

  async createService(
    ownerId: string,
    dto: CreateServiceDto,
  ): Promise<ServiceResponseDto> {
    const business = await this.requireOwnerBusiness(ownerId);
    await this.assertActiveCategory(dto.categoryId);

    const last = await this.prisma.service.findFirst({
      where: { businessId: business.id },
      orderBy: { displayOrder: 'desc' },
      select: { displayOrder: true },
    });
    const nextOrder = last ? last.displayOrder + 1 : 0;

    const created = await this.prisma.service.create({
      data: {
        businessId: business.id,
        categoryId: dto.categoryId,
        name: dto.name,
        description: dto.description ?? null,
        durationMinutes: dto.durationMinutes,
        priceCents: dto.priceCents,
        currency: 'USD',
        isActive: true,
        displayOrder: nextOrder,
      },
      include: { category: { select: { id: true, name: true, slug: true } } },
    });

    return this.toDto(created);
  }

  async updateService(
    ownerId: string,
    serviceId: string,
    dto: UpdateServiceDto,
  ): Promise<ServiceMutationResult> {
    const business = await this.requireOwnerBusiness(ownerId);
    const existing = await this.requireOwnedService(serviceId, business.id);

    if (dto.categoryId !== undefined) {
      await this.assertActiveCategory(dto.categoryId);
    }

    const deactivatingActive = existing.isActive && dto.isActive === false;

    const result = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.service.update({
        where: { id: existing.id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name } : {}),
          ...(dto.categoryId !== undefined ? { categoryId: dto.categoryId } : {}),
          ...(dto.description !== undefined ? { description: dto.description } : {}),
          ...(dto.durationMinutes !== undefined
            ? { durationMinutes: dto.durationMinutes }
            : {}),
          ...(dto.priceCents !== undefined ? { priceCents: dto.priceCents } : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        },
        include: { category: { select: { id: true, name: true, slug: true } } },
      });

      let businessAutoPaused = false;
      if (deactivatingActive && business.status === BusinessStatus.ACTIVE) {
        const remainingActive = await tx.service.count({
          where: { businessId: business.id, isActive: true },
        });
        if (remainingActive === 0) {
          await tx.business.update({
            where: { id: business.id },
            data: { status: BusinessStatus.PAUSED },
          });
          businessAutoPaused = true;
        }
      }

      return { updated, businessAutoPaused };
    });

    return {
      service: this.toDto(result.updated),
      ...(result.businessAutoPaused
        ? {
            businessAutoPaused: true,
            warning:
              'This was your last active service. Your business has been automatically paused while existing confirmed bookings remain intact.',
          }
        : {}),
    };
  }

  async reorderServices(
    ownerId: string,
    dto: ReorderServicesDto,
  ): Promise<ServiceResponseDto[]> {
    const business = await this.requireOwnerBusiness(ownerId);
    const owned = await this.prisma.service.findMany({
      where: { businessId: business.id },
      select: { id: true },
    });
    const ownedSet = new Set(owned.map((s) => s.id));

    for (const id of dto.serviceIds) {
      if (!ownedSet.has(id)) {
        throw new ForbiddenException('You do not have permission to reorder these services.');
      }
    }
    if (dto.serviceIds.length !== ownedSet.size) {
      throw new BadRequestException('serviceIds must include every service in your business.');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      for (let i = 0; i < dto.serviceIds.length; i += 1) {
        await tx.service.update({
          where: { id: dto.serviceIds[i] },
          data: { displayOrder: i },
        });
      }
      return tx.service.findMany({
        where: { businessId: business.id },
        orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
        include: { category: { select: { id: true, name: true, slug: true } } },
      });
    });

    return updated.map((s) => this.toDto(s));
  }

  async uploadServiceImage(
    ownerId: string,
    serviceId: string,
    file: UploadedFileInput | undefined,
  ): Promise<ServiceResponseDto> {
    const business = await this.requireOwnerBusiness(ownerId);
    const existing = await this.requireOwnedService(serviceId, business.id);

    const { persisted } = await this.cloudinaryService.replaceImage({
      upload: {
        buffer: file?.buffer,
        mimeType: file?.mimetype,
        profile: 'SERVICE_IMAGE',
        ownerScopeId: business.id,
      },
      oldPublicId: existing.imagePublicId,
      persist: (uploaded) =>
        this.prisma.service.update({
          where: { id: existing.id },
          data: {
            imageUrl: uploaded.url,
            imagePublicId: uploaded.publicId,
          },
          include: { category: { select: { id: true, name: true, slug: true } } },
        }),
    });

    return this.toDto(persisted);
  }

  async deleteServiceImage(
    ownerId: string,
    serviceId: string,
  ): Promise<ServiceResponseDto> {
    const business = await this.requireOwnerBusiness(ownerId);
    const existing = await this.requireOwnedService(serviceId, business.id);

    if (existing.imagePublicId) {
      const prefix = this.cloudinaryService.getOwnerPrefix('SERVICE_IMAGE', business.id);
      this.cloudinaryService.assertOwnershipPrefix(existing.imagePublicId, prefix);
    }

    const updated = await this.prisma.service.update({
      where: { id: existing.id },
      data: {
        imageUrl: null,
        imagePublicId: null,
      },
      include: { category: { select: { id: true, name: true, slug: true } } },
    });

    if (existing.imagePublicId) {
      const prefix = this.cloudinaryService.getOwnerPrefix('SERVICE_IMAGE', business.id);
      await this.cloudinaryService.deleteAssetSafely(existing.imagePublicId, prefix);
    }

    return this.toDto(updated);
  }

  /**
   * Soft-deactivate a service (HIGH-4).
   * If this was the last active service of an ACTIVE business, atomically pause
   * the business and return a warning while keeping confirmed bookings intact.
   */
  async deactivateService(
    ownerId: string,
    serviceId: string,
  ): Promise<ServiceMutationResult> {
    return this.updateService(ownerId, serviceId, { isActive: false });
  }

  private async requireOwnerBusiness(ownerId: string) {
    const business = await this.prisma.business.findUnique({
      where: { ownerId },
      select: { id: true, status: true },
    });
    if (!business) {
      throw new NotFoundException('Create your business profile before managing services.');
    }
    return business;
  }

  private async requireOwnedService(serviceId: string, businessId: string) {
    const service = await this.prisma.service.findUnique({
      where: { id: serviceId },
      select: {
        id: true,
        businessId: true,
        isActive: true,
        imagePublicId: true,
      },
    });
    if (!service) {
      throw new NotFoundException('Service not found.');
    }
    if (service.businessId !== businessId) {
      throw new ForbiddenException('You do not have permission to access this service.');
    }
    return service;
  }

  private async assertActiveCategory(categoryId: string): Promise<void> {
    const category = await this.prisma.category.findFirst({
      where: { id: categoryId, isActive: true },
      select: { id: true },
    });
    if (!category) {
      throw new BadRequestException('Selected category is invalid or inactive.');
    }
  }

  private toDto(s: {
    id: string;
    businessId: string;
    categoryId: string;
    category: { id: string; name: string; slug: string };
    name: string;
    description: string | null;
    durationMinutes: number;
    priceCents: number;
    currency: string;
    imageUrl: string | null;
    isActive: boolean;
    displayOrder: number;
    createdAt: Date;
    updatedAt: Date;
  }): ServiceResponseDto {
    return {
      id: s.id,
      businessId: s.businessId,
      categoryId: s.categoryId,
      category: s.category,
      name: s.name,
      description: s.description,
      durationMinutes: s.durationMinutes,
      priceCents: s.priceCents,
      currency: s.currency,
      imageUrl: s.imageUrl,
      isActive: s.isActive,
      displayOrder: s.displayOrder,
      createdAt: s.createdAt,
      updatedAt: s.updatedAt,
    };
  }
}
