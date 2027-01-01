'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { strings } from '@/config/strings';
import {
  ALLOWED_MIN_RATINGS,
  ALLOWED_RADII_MILES,
  type SearchFilterState,
} from '@/lib/search-params';
import type { CategoryItem } from '@/types/discovery';

export interface SearchFiltersProps {
  filters: SearchFilterState;
  categories: readonly CategoryItem[];
  onChange: (patch: Partial<SearchFilterState>) => void;
  onReset: () => void;
  onDone?: () => void;
}

export function SearchFilters({
  filters,
  categories,
  onChange,
  onReset,
  onDone,
}: SearchFiltersProps) {
  const minPriceId = React.useId();
  const maxPriceId = React.useId();
  const hasLocation = filters.lat !== undefined && filters.lng !== undefined;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Label>{strings.discovery.filterCategory}</Label>
        <Select
          value={filters.category || '__all__'}
          onValueChange={(value) =>
            onChange({ category: value === '__all__' ? '' : value, page: 1 })
          }
        >
          <SelectTrigger aria-label={strings.discovery.filterCategory}>
            <SelectValue placeholder={strings.discovery.allCategories} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__all__">{strings.discovery.allCategories}</SelectItem>
            {categories.map((cat) => (
              <SelectItem key={cat.id} value={cat.slug}>
                {cat.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-col gap-2">
        <Label>{strings.discovery.filterRadius}</Label>
        <Select
          value={String(filters.radiusMiles)}
          disabled={!hasLocation}
          onValueChange={(value) => onChange({ radiusMiles: Number(value), page: 1 })}
        >
          <SelectTrigger aria-label={strings.discovery.filterRadius}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ALLOWED_RADII_MILES.map((miles) => (
              <SelectItem key={miles} value={String(miles)}>
                {strings.discovery.radiusOption(miles)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {!hasLocation ? (
          <p className="text-xs leading-relaxed text-muted">
            {strings.discovery.radiusNeedsLocation}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium text-foreground">
          {strings.discovery.filterPriceRange}
        </span>
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <Label htmlFor={minPriceId} className="text-xs text-secondary">
              {strings.discovery.minPriceLabel}
            </Label>
            <Input
              id={minPriceId}
              type="number"
              min={0}
              step={5}
              inputMode="numeric"
              placeholder={strings.discovery.minPricePlaceholder}
              value={filters.minPriceDollars}
              onChange={(event) => onChange({ minPriceDollars: event.target.value, page: 1 })}
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor={maxPriceId} className="text-xs text-secondary">
              {strings.discovery.maxPriceLabel}
            </Label>
            <Input
              id={maxPriceId}
              type="number"
              min={1}
              step={5}
              inputMode="numeric"
              placeholder={strings.discovery.maxPricePlaceholder}
              value={filters.maxPriceDollars}
              onChange={(event) => onChange({ maxPriceDollars: event.target.value, page: 1 })}
            />
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <Label>{strings.discovery.filterMinRating}</Label>
        <Select
          value={filters.minRating !== undefined ? String(filters.minRating) : '__any__'}
          onValueChange={(value) =>
            onChange({
              minRating: value === '__any__' ? undefined : Number(value),
              page: 1,
            })
          }
        >
          <SelectTrigger aria-label={strings.discovery.filterMinRating}>
            <SelectValue placeholder={strings.discovery.anyRating} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__any__">{strings.discovery.anyRating}</SelectItem>
            {ALLOWED_MIN_RATINGS.map((rating) => (
              <SelectItem key={rating} value={String(rating)}>
                {strings.discovery.ratingOption(rating)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-col gap-2 pt-2">
        {onDone ? (
          <Button type="button" onClick={onDone}>
            {strings.discovery.applyFilters}
          </Button>
        ) : null}
        <Button type="button" variant="outline" onClick={onReset}>
          {strings.discovery.clearFilters}
        </Button>
      </div>
    </div>
  );
}
