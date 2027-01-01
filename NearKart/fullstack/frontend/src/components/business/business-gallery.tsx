'use client';

import { ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import Image from 'next/image';
import * as React from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import { strings } from '@/config/strings';
import type { BusinessImage } from '@/types/discovery';

export function BusinessGallery({
  businessName,
  images,
}: {
  businessName: string;
  images: readonly BusinessImage[];
}) {
  const [selectedIndex, setSelectedIndex] = React.useState<number | null>(null);
  const [failedThumbIds, setFailedThumbIds] = React.useState<Record<string, boolean>>({});

  const total = images.length;
  const activeImage = selectedIndex !== null ? images[selectedIndex] ?? null : null;

  const goPrev = React.useCallback(() => {
    setSelectedIndex((prev) => (prev === null ? null : (prev - 1 + total) % total));
  }, [total]);

  const goNext = React.useCallback(() => {
    setSelectedIndex((prev) => (prev === null ? null : (prev + 1) % total));
  }, [total]);

  React.useEffect(() => {
    if (selectedIndex === null || total <= 1) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft') goPrev();
      if (event.key === 'ArrowRight') goNext();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedIndex, total, goPrev, goNext]);

  if (total === 0) {
    return (
      <div className="flex aspect-[16/7] w-full flex-col items-center justify-center gap-2 rounded-2xl border border-border bg-gradient-to-br from-brand-soft via-surface-muted to-accent-soft text-brand/70">
        <Sparkles className="h-10 w-10" aria-hidden="true" />
        <p className="text-sm font-medium text-secondary">{strings.business.noPhotos}</p>
      </div>
    );
  }

  const cover = images[0];
  const sideImages = images.slice(1, 5);

  return (
    <>
      <div
        className={
          sideImages.length > 0
            ? 'grid gap-3 md:grid-cols-[2fr_1fr]'
            : 'grid gap-3'
        }
      >
        {cover ? (
          <button
            type="button"
            onClick={() => setSelectedIndex(0)}
            aria-label={strings.business.openPhoto(1, total)}
            className="group relative aspect-[16/10] w-full overflow-hidden rounded-2xl bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
          >
            <Image
              src={cover.imageUrl}
              alt={cover.altText ?? businessName}
              fill
              priority
              sizes="(max-width: 768px) 100vw, 66vw"
              className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
            />
          </button>
        ) : null}

        {sideImages.length > 0 ? (
          <div className="grid grid-cols-2 gap-3">
            {sideImages.map((img, idx) => {
              const shouldSpan =
                sideImages.length === 1 || (sideImages.length === 3 && idx === 2);
              const thumbSrc =
                failedThumbIds[img.id] || !img.thumbnailUrl
                  ? img.imageUrl
                  : img.thumbnailUrl;
              return (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setSelectedIndex(idx + 1)}
                  aria-label={strings.business.openPhoto(idx + 2, total)}
                  className={`group relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 md:aspect-auto md:h-full${shouldSpan ? ' col-span-2' : ''}`}
                >
                  <Image
                    src={thumbSrc}
                    alt={img.altText ?? businessName}
                    fill
                    sizes={
                      shouldSpan
                        ? '(max-width: 768px) 100vw, 33vw'
                        : '(max-width: 768px) 50vw, 18vw'
                    }
                    className="object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                    onError={() => {
                      if (!failedThumbIds[img.id] && img.thumbnailUrl && img.thumbnailUrl !== img.imageUrl) {
                        setFailedThumbIds((prev) => ({ ...prev, [img.id]: true }));
                      }
                    }}
                  />
                </button>
              );
            })}
          </div>
        ) : null}
      </div>

      <Dialog
        open={selectedIndex !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedIndex(null);
        }}
      >
        <DialogContent className="max-w-4xl border-border bg-surface p-4 sm:p-6">
          <DialogTitle className="font-display text-lg text-foreground">
            {businessName}
          </DialogTitle>
          <DialogDescription className="text-xs text-secondary">
            {selectedIndex !== null
              ? strings.business.photoCounter(selectedIndex + 1, total)
              : ''}
          </DialogDescription>

          {activeImage ? (
            <div className="relative mt-2 aspect-[4/3] w-full overflow-hidden rounded-xl bg-surface-muted">
              <Image
                src={activeImage.imageUrl}
                alt={activeImage.altText ?? businessName}
                fill
                sizes="(max-width: 1024px) 100vw, 896px"
                className="object-contain"
              />
              {total > 1 ? (
                <>
                  <button
                    type="button"
                    aria-label={strings.business.prevPhoto}
                    onClick={goPrev}
                    className="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-surface/90 text-foreground shadow-nk-md transition-colors hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                  >
                    <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={strings.business.nextPhoto}
                    onClick={goNext}
                    className="absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-surface/90 text-foreground shadow-nk-md transition-colors hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                  >
                    <ChevronRight className="h-5 w-5" aria-hidden="true" />
                  </button>
                </>
              ) : null}
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
