'use client';

import { ArrowRight, Search } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import * as React from 'react';
import { LocationAutocomplete } from '@/components/discovery/location-autocomplete';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { strings } from '@/config/strings';
import { routes } from '@/lib/routes';
import {
  DEFAULT_RADIUS_MILES,
  serializeSearchFilterState,
} from '@/lib/search-params';
import type { NormalizedAddress } from '@/types/discovery';

export function HomeSearchBar() {
  const router = useRouter();
  const [keyword, setKeyword] = React.useState('');
  const [locationText, setLocationText] = React.useState('');
  const [selectedAddress, setSelectedAddress] = React.useState<NormalizedAddress | null>(null);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const qs = serializeSearchFilterState({
      q: keyword.trim(),
      category: '',
      locationLabel: selectedAddress ? `${selectedAddress.city}, ${selectedAddress.state}` : '',
      lat: selectedAddress?.latitude,
      lng: selectedAddress?.longitude,
      radiusMiles: DEFAULT_RADIUS_MILES,
      minPriceDollars: '',
      maxPriceDollars: '',
      sort: selectedAddress ? 'distance' : 'relevance',
      page: 1,
    });
    router.push(`${routes.search}${qs}`);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-8 grid max-w-3xl gap-3 rounded-2xl border border-border-strong/70 bg-surface/95 p-3 shadow-nk-md backdrop-blur-sm md:grid-cols-[1.2fr_1fr_auto]"
    >
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
          aria-hidden="true"
        />
        <Input
          type="search"
          aria-label={strings.discovery.keywordLabel}
          placeholder={strings.discovery.quickSearchPlaceholder}
          value={keyword}
          onChange={(event) => setKeyword(event.target.value)}
          className="pl-9 text-base sm:text-sm"
        />
      </div>

      <LocationAutocomplete
        value={locationText}
        placeholder={strings.discovery.quickLocationPlaceholder}
        onChangeText={(next) => {
          setLocationText(next);
          if (selectedAddress) setSelectedAddress(null);
        }}
        onSelect={(address) => {
          setSelectedAddress(address);
          setLocationText(address.formattedAddress);
        }}
        onClear={() => {
          setSelectedAddress(null);
          setLocationText('');
        }}
      />

      <Button type="submit" size="lg" className="w-full md:w-auto">
        {strings.discovery.quickSearchAction}
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Button>
    </form>
  );
}

export function HomeOwnerCta() {
  return (
    <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
      <div className="overflow-hidden rounded-3xl border border-brand/20 bg-gradient-to-br from-brand via-brand to-brand-hover p-8 text-brand-foreground shadow-nk-lg sm:p-12">
        <p className="text-xs font-semibold uppercase tracking-widest text-brand-foreground/80">
          {strings.discovery.ownerCtaBadge}
        </p>
        <h2 className="mt-3 max-w-2xl font-display text-3xl font-semibold tracking-tight sm:text-4xl">
          {strings.discovery.ownerCtaTitle}
        </h2>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-brand-foreground/85 sm:text-base">
          {strings.discovery.ownerCtaText}
        </p>
        <div className="mt-7">
          <Button
            size="lg"
            variant="secondary"
            className="bg-surface text-foreground hover:bg-surface-muted"
            asChild
          >
            <Link href={routes.auth.registerBusiness}>
              {strings.discovery.ownerCtaAction}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
