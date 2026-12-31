import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';

const MVP_CATEGORIES = [
  {
    name: 'Hair Salon & Styling',
    slug: 'hair-salon-styling',
    description: 'Haircuts, blowouts, coloring, balayage, and hair treatments.',
    icon: 'scissors',
    displayOrder: 1,
  },
  {
    name: 'Barber Shop & Grooming',
    slug: 'barber-shop-grooming',
    description: 'Classic cuts, fades, beard trims, and hot towel shaves.',
    icon: 'razor',
    displayOrder: 2,
  },
  {
    name: 'Nail Care & Manicure',
    slug: 'nail-care-manicure',
    description: 'Manicures, pedicures, gel polish, and nail art.',
    icon: 'sparkles',
    displayOrder: 3,
  },
  {
    name: 'Skincare & Facials',
    slug: 'skincare-facials',
    description: 'Deep cleansing facials, peels, and hydrating treatments.',
    icon: 'droplets',
    displayOrder: 4,
  },
  {
    name: 'Massage & Bodywork',
    slug: 'massage-bodywork',
    description: 'Swedish, deep tissue, sports, and prenatal massage.',
    icon: 'hand-heart',
    displayOrder: 5,
  },
  {
    name: 'Spa & Wellness',
    slug: 'spa-wellness',
    description: 'Day spa packages, body scrubs, saunas, and hydrotherapy.',
    icon: 'flower',
    displayOrder: 6,
  },
  {
    name: 'Brows & Lashes',
    slug: 'brows-lashes',
    description: 'Brow shaping, lamination, tinting, lash lifts, and extensions.',
    icon: 'eye',
    displayOrder: 7,
  },
  {
    name: 'Makeup & Bridal',
    slug: 'makeup-bridal',
    description: 'Event makeup, bridal trials, and glam sessions.',
    icon: 'palette',
    displayOrder: 8,
  },
  {
    name: 'Waxing & Hair Removal',
    slug: 'waxing-hair-removal',
    description: 'Waxing, sugaring, and threading services.',
    icon: 'feather',
    displayOrder: 9,
  },
  {
    name: 'Holistic & Wellness Therapy',
    slug: 'holistic-wellness-therapy',
    description: 'Aromatherapy, reflexology, sound baths, and breathwork.',
    icon: 'sun',
    displayOrder: 10,
  },
] as const;

async function main(): Promise<void> {
  const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DIRECT_URL or DATABASE_URL is required to run prisma/seed.ts.');
  }

  const adapter = new PrismaPg({ connectionString });
  const prisma = new PrismaClient({ adapter });

  try {
    for (const category of MVP_CATEGORIES) {
      await prisma.category.upsert({
        where: { slug: category.slug },
        update: {
          name: category.name,
          description: category.description,
          icon: category.icon,
          displayOrder: category.displayOrder,
          isActive: true,
        },
        create: {
          ...category,
          isActive: true,
        },
      });
    }

    const total = await prisma.category.count();
    console.log(`Seeded ${MVP_CATEGORIES.length} MVP categories (total in DB: ${total}).`);
  } finally {
    await prisma.$disconnect();
  }
}

void main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`Prisma seed failed: ${message}`);
  process.exit(1);
});
