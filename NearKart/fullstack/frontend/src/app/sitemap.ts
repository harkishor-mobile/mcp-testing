import type { MetadataRoute } from 'next';
import { siteConfig } from '@/config/site';
import { isRouteAvailable } from '@/lib/route-availability';

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const entries: MetadataRoute.Sitemap = [
    { url: `${siteConfig.appUrl}/`, lastModified: now, changeFrequency: 'daily', priority: 1 },
    {
      url: `${siteConfig.appUrl}/search`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${siteConfig.appUrl}/categories`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: `${siteConfig.appUrl}/how-it-works`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.6,
    },
  ];
  // Only advertise pages that exist; planned pages appear once they are implemented.
  return entries.filter(({ url }) => isRouteAvailable(new URL(url).pathname));
}
