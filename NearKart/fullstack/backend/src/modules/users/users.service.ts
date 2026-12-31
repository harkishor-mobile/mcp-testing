import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type { AuthUserResponseDto } from '../auth/auth.dto';
import type { UpdateProfileDto } from './users.dto';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async getMyProfile(userId: string): Promise<AuthUserResponseDto> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { business: { select: { id: true } } },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException('Account is inactive or unavailable.');
    }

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

    return {
      id: updated.id,
      email: updated.email,
      firstName: updated.firstName,
      lastName: updated.lastName,
      phone: updated.phone,
      role: updated.role,
      avatarUrl: updated.avatarUrl,
      emailVerified: updated.emailVerified,
      hasBusiness: updated.business !== null,
      createdAt: updated.createdAt,
    };
  }
}
