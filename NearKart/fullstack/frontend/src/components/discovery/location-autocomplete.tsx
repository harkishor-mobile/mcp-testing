'use client';

import { useQuery } from '@tanstack/react-query';
import { Loader2, MapPin, X } from 'lucide-react';
import * as React from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { strings } from '@/config/strings';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { discoveryApi } from '@/lib/api/discovery';
import { cn } from '@/lib/cn';
import type { NormalizedAddress } from '@/types/discovery';

export interface LocationAutocompleteProps {
  label?: string;
  value: string;
  onChangeText: (value: string) => void;
  onSelect: (address: NormalizedAddress) => void;
  onClear: () => void;
  placeholder?: string;
  className?: string;
}

/**
 * Debounced (300ms, min 3 chars) Greater Austin address autocomplete via backend Geoapify proxy.
 * Zero GEOAPIFY_API_KEY exposed to browser.
 */
export function LocationAutocomplete({
  label,
  value,
  onChangeText,
  onSelect,
  onClear,
  placeholder = strings.discovery.locationPlaceholder,
  className,
}: LocationAutocompleteProps) {
  const inputId = React.useId();
  const listId = React.useId();
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [open, setOpen] = React.useState(false);
  const [activeIndex, setActiveIndex] = React.useState(-1);

  const trimmed = value.trim();
  const debounced = useDebouncedValue(trimmed, 300);
  const shouldFetch = open && debounced.length >= 3;

  const query = useQuery({
    queryKey: ['location-autocomplete', debounced],
    queryFn: ({ signal }) => discoveryApi.autocompleteAddress(debounced, 5, signal),
    enabled: shouldFetch,
    staleTime: 5 * 60 * 1000,
  });

  const suggestions = query.data ?? [];

  React.useEffect(() => {
    const handleOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const choose = (item: NormalizedAddress) => {
    onSelect(item);
    setOpen(false);
    setActiveIndex(-1);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open || suggestions.length === 0) {
      if (event.key === 'Escape') setOpen(false);
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % suggestions.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (event.key === 'Enter' && activeIndex >= 0) {
      const selected = suggestions[activeIndex];
      if (selected) {
        event.preventDefault();
        choose(selected);
      }
    } else if (event.key === 'Escape') {
      setOpen(false);
      setActiveIndex(-1);
    }
  };

  const showDropdown = open && trimmed.length >= 3;

  return (
    <div ref={containerRef} className={cn('relative flex flex-col gap-1.5', className)}>
      {label ? <Label htmlFor={inputId}>{label}</Label> : null}
      <div className="relative">
        <MapPin
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
          aria-hidden="true"
        />
        <Input
          id={inputId}
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showDropdown}
          aria-controls={listId}
          aria-activedescendant={
            activeIndex >= 0 && suggestions[activeIndex] ? `${listId}-opt-${activeIndex}` : undefined
          }
          value={value}
          placeholder={placeholder}
          onFocus={() => setOpen(true)}
          onKeyDown={handleKeyDown}
          onChange={(event) => {
            onChangeText(event.target.value);
            setOpen(true);
            setActiveIndex(-1);
          }}
          className="pl-9 pr-9 text-base sm:text-sm"
          autoComplete="off"
        />
        {value.length > 0 ? (
          <button
            type="button"
            aria-label={strings.discovery.locationClear}
            onClick={() => {
              onClear();
              setOpen(false);
              setActiveIndex(-1);
            }}
            className="absolute right-1 top-1/2 flex h-9 w-9 pointer-coarse:right-0 pointer-coarse:h-11 pointer-coarse:w-11 -translate-y-1/2 items-center justify-center rounded-md text-muted transition-colors hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {showDropdown ? (
        <ul
          id={listId}
          role="listbox"
          className="nk-animate-message absolute left-0 right-0 top-full z-40 mt-1.5 overflow-hidden rounded-xl border border-border-strong bg-surface p-1 shadow-nk-lg"
        >
          {query.isFetching && suggestions.length === 0 ? (
            <li className="flex items-center gap-2 px-3 py-2.5 text-sm text-secondary">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              {strings.discovery.locationLoading}
            </li>
          ) : query.isError ? (
            <li className="px-3 py-2.5 text-sm text-danger">
              {strings.discovery.locationError}
            </li>
          ) : suggestions.length === 0 ? (
            <li className="px-3 py-2.5 text-sm text-secondary">
              {strings.discovery.locationNoResults}
            </li>
          ) : (
            suggestions.map((item, idx) => (
              <li
                key={item.placeId ?? `${item.latitude}-${item.longitude}-${idx}`}
                id={`${listId}-opt-${idx}`}
                role="option"
                aria-selected={idx === activeIndex}
                onMouseEnter={() => setActiveIndex(idx)}
                onMouseDown={(event) => {
                  event.preventDefault();
                  choose(item);
                }}
                className={cn(
                  'flex cursor-pointer items-start gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors',
                  idx === activeIndex ? 'bg-brand-soft text-foreground' : 'text-secondary hover:bg-surface-muted',
                )}
              >
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                <span className="line-clamp-2">{item.formattedAddress}</span>
              </li>
            ))
          )}
        </ul>
      ) : null}
    </div>
  );
}
