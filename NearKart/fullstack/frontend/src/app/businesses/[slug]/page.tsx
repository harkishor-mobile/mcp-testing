import type { Metadata } from 'next';
import { BusinessProfileView } from '@/components/business/business-profile-view';
import { siteConfig } from '@/config/site';
import { strings } from '@/config/strings';
import { fetchServerBusinessBySlug } from '@/lib/api/discovery';
import { buildLocalBusinessJsonLd, safeJsonLdString } from '@/lib/business-helpers';

export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const business = await fetchServerBusinessBySlug(slug);
  if (!business) {
    return {
      title: strings.meta.businessNotFound,
    };
  }
  const cover = business.images.find((img) => img.isCover) ?? business.images[0] ?? null;
  return {
    title: `${business.name} — ${business.city}, ${business.state}`,
    description: business.description.slice(0, 160),
    openGraph: {
      title: `${business.name} | ${siteConfig.name}`,
      description: business.description.slice(0, 160),
      type: 'website',
      ...(cover ? { images: [{ url: cover.imageUrl, alt: cover.altText ?? business.name }] } : {}),
    },
  };
}

export default async function BusinessProfilePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const business = await fetchServerBusinessBySlug(slug);
  const jsonLd = business ? buildLocalBusinessJsonLd(business, siteConfig.appUrl) : null;

  return (
    <>
      {jsonLd ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLdString(jsonLd) }}
        />
      ) : null}
      <BusinessProfileView slug={slug} initialProfile={business} />
    </>
  );
}
