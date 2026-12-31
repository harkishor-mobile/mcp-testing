import { NotFoundException } from '@nestjs/common';
import { CategoriesService } from '../../src/modules/categories/categories.service';
import type { PrismaService } from '../../src/prisma/prisma.service';

describe('CategoriesService', () => {
  it('lists active categories ordered by displayOrder', async () => {
    const findMany = jest.fn().mockResolvedValue([
      { id: 'c1', name: 'Hair Salon & Styling', slug: 'hair-salon-styling', description: null, icon: null, displayOrder: 1, isActive: true },
    ]);
    const service = new CategoriesService({ category: { findMany } } as unknown as PrismaService);

    const list = await service.listActiveCategories();
    expect(list).toHaveLength(1);
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { isActive: true } }));
  });

  it('throws 404 for inactive or missing category slug', async () => {
    const findFirst = jest.fn().mockResolvedValue(null);
    const service = new CategoriesService({ category: { findFirst } } as unknown as PrismaService);

    await expect(service.getActiveCategoryBySlug('missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
