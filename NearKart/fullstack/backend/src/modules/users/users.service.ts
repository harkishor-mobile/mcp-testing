import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type { AuthUserResponseDto } from '../auth/auth.dto';
import { CloudinaryService } from '../uploads/cloudinary.service';
import type { UpdateProfileDto } from './users.dto';

export interface UploadedFilePayload {
  buffer: Buffer;
  mimetype: string;
  size: number;
}

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cloudinaryService: CloudinaryService,
  ) {}

  async getMyProfile(userId: string): Promise<AuthUserResponseDto> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { business: { select: { id: true } } },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException('Account is inactive or unavailable.');
    }

    return this.toDto(user);
  }

  async updateMyProfile(
    userId: string,
    dto: UpdateProfileDto,
  ): Promise<AuthUserResponseDto> {
    const existing = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, isActive: true },
    });
    if (!existing || !existing.isActive) {
      throw new UnauthorizedException('Account is inactive or unavailable.');
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(dto.firstName !== undefined ? { firstName: dto.firstName } : {}),
        ...(dto.lastName !== undefined ? { lastName: dto.lastName } : {}),
        ...(dto.phone !== undefined ? { phone: dto.phone } : {}),
      },
      include: { business: { select: { id: true } } },
    });

    return this.toDto(updated);
  }

  async uploadMyAvatar(
    userId: string,
    file: UploadedFilePayload | undefined,
  ): Promise<AuthUserResponseDto> {
    const existing = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, isActive: true, avatarPublicId: true },
    });
    if (!existing || !existing.isActive) {
      throw new UnauthorizedException('Account is inactive or unavailable.');
    }

    const { persisted } = await this.cloudinaryService.replaceImage({
      upload: {
        buffer: file?.buffer,
        mimeType: file?.mimetype,
        profile: 'AVATAR',
        ownerScopeId: userId,
      },
      oldPublicId: existing.avatarPublicId,
      persist: (uploaded) =>
        this.prisma.user.update({
          where: { id: userId },
          data: {
            avatarUrl: uploaded.url,
            avatarPublicId: uploaded.publicId,
          },
          include: { business: { select: { id: true } } },
        }),
    });

    return this.toDto(persisted);
  }

  async deleteMyAvatar(userId: string): Promise<AuthUserResponseDto> {
    const existing = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, isActive: true, avatarPublicId: true },
    });
    if (!existing || !existing.isActive) {
      throw new UnauthorizedException('Account is inactive or unavailable.');
    }

    if (existing.avatarPublicId) {
      const prefix = this.cloudinaryService.getOwnerPrefix('AVATAR', userId);
      this.cloudinaryService.assertOwnershipPrefix(existing.avatarPublicId, prefix);
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        avatarUrl: null,
        avatarPublicId: null,
      },
      include: { business: { select: { id: true } } },
    });

    if (existing.avatarPublicId) {
      const prefix = this.cloudinaryService.getOwnerPrefix('AVATAR', userId);
      await this.cloudinaryService.deleteAssetSafely(existing.avatarPublicId, prefix);
    }

    return this.toDto(updated);
  }

  private toDto(user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    phone: string | null;
    role: AuthUserResponseDto['role'];
    avatarUrl: string | null;
    emailVerified: boolean;
    createdAt: Date;
    business: { id: string } | null;
  }): AuthUserResponseDto {
    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      phone: user.phone,
      role: user.role,
      avatarUrl: user.avatarUrl,
      emailVerified: user.emailVerified,
      hasBusiness: user.business !== null,
      createdAt: user.createdAt,
    };
  }
}
