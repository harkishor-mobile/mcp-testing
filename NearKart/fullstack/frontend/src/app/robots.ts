import type { MetadataRoute } from 'next';
import { siteConfig } from '@/config/site';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [
        '/dashboard',
        '/owner',
        '/book',
        '/checkout',
        '/reset-password',
        '/verify-email',
      ],
    },
    sitemap: `${siteConfig.appUrl}/sitemap.xml`,
  };
}
