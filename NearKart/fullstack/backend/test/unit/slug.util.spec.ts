import { generateUniqueSlug, slugify } from '../../src/common/utils/slug.util';

describe('slug.util', () => {
  it('slugifies business names cleanly and falls back when empty', () => {
    expect(slugify('Austin Glow Studio & Spa!')).toBe('austin-glow-studio-spa');
    expect(slugify('   ')).toBe('business');
  });

  it('appends numeric suffix on slug collision', async () => {
    const taken = new Set(['austin-glow', 'austin-glow-2']);
    const unique = await generateUniqueSlug('Austin Glow', async (s) => taken.has(s));
    expect(unique).toBe('austin-glow-3');
  });
});
