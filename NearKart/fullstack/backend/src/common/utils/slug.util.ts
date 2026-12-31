import { randomBytes } from 'node:crypto';

export function slugify(input: string, maxLength = 160): string {
  const base = input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLength)
    .replace(/-+$/g, '');

  return base.length > 0 ? base : 'business';
}

export async function generateUniqueSlug(
  name: string,
  exists: (candidate: string) => Promise<boolean>,
): Promise<string> {
  const base = slugify(name, 160);
  if (!(await exists(base))) {
    return base;
  }

  for (let i = 2; i <= 10; i += 1) {
    const candidate = `${base}-${i}`.slice(0, 180);
    if (!(await exists(candidate))) {
      return candidate;
    }
  }

  const suffix = randomBytes(3).toString('hex');
  return `${base.slice(0, 170)}-${suffix}`;
}
