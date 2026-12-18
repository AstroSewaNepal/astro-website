'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, PackageX, X } from 'lucide-react';

import { useBackendClient } from '@/hooks/use-backend-client';
import { useBuyerCountry } from '@/hooks/use-buyer-country';
import { BackendError } from '@/lib/backend/client';
import { remedyDetailPath, type Remedy, type RemedyMedia } from '@/lib/remedies/catalogue';
import { descriptionHtml } from '@/lib/remedies/description';

import { PhoneDetail } from './remedy-detail-phone';
import { useRemedyPaths } from './remedy-paths';

/**
 * A product page, the Remedies design (boss's Figma "Ganesh Puja details", 2026-12-18) at every width: see
 * remedy-detail-phone.tsx. This file loads the product and holds the full-screen picture viewer.
 */
export function RemedyDetail({ remedyId }: { remedyId: string }) {
  const backend = useBackendClient();
  const { countryCode, isResolved } = useBuyerCountry();
  const paths = useRemedyPaths();
  const remedy = useQuery({
    queryKey: ['remedies', 'detail', remedyId, countryCode],
    queryFn: () => backend.get<Remedy>(remedyDetailPath(remedyId, countryCode)),
    enabled: isResolved,
    retry: (count, error) => !(error instanceof BackendError && error.status < 500) && count < 2,
  });

  if (!isResolved || remedy.isPending) return <DetailSkeleton />;
  // The backend also returns switched-off products; they can't be bought, so treat them as gone.
  if (remedy.isError || !remedy.data || remedy.data.isActive === false) {
    const missing = remedy.isError
      ? remedy.error instanceof BackendError && remedy.error.status < 500
      : true;
    return (
      <div className="flex flex-col items-center gap-3 py-16 text-center">
        <PackageX className="h-14 w-14 text-primary/60" aria-hidden />
        <p className="text-[17px] text-[#4a1a1a]">
          {missing ? 'This remedy is no longer available.' : 'We could not load this remedy.'}
        </p>
        {missing ? (
          <Link
            href={paths.home}
            className="rounded-full bg-primary px-6 py-2.5 text-[16px] text-white"
          >
            Browse Remedies
          </Link>
        ) : (
          <button type="button" onClick={() => remedy.refetch()} className="text-primary underline">
            Try again
          </button>
        )}
      </div>
    );
  }
  return <Detail remedy={remedy.data} />;
}

function Detail({ remedy }: { remedy: Remedy }) {
  const descriptionText = useMemo(
    () => plainText(descriptionHtml(remedy.description)),
    [remedy.description],
  );
  // The subtitle is often the description again ("new test" twice): show it only when it says something else.
  const subtitle =
    remedy.subtitle && remedy.subtitle.trim().toLowerCase() !== descriptionText.trim().toLowerCase()
      ? remedy.subtitle.trim()
      : null;

  return (
    <>
      {/* Phones and tablets: the Remedies design (boss's Figma, 2026-12-18). */}
      <PhoneDetail remedy={remedy} subtitle={subtitle} hasDescription={!!descriptionText} />
    </>
  );
}

/** The text of the description, for comparing it with the subtitle and knowing whether there is one. */
function plainText(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** A product's pictures full screen, with arrows between them. */
export function GalleryLightbox({
  media,
  name,
  zoom,
  setZoom,
}: {
  media: RemedyMedia[];
  name: string;
  zoom: number | null;
  setZoom: (index: number | null) => void;
}) {
  return (
    <DialogPrimitive.Root open={zoom !== null} onOpenChange={open => !open && setZoom(null)}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[90] bg-black/95" />
        <DialogPrimitive.Content className="fixed inset-0 z-[91] flex items-center justify-center outline-none">
          <DialogPrimitive.Title className="sr-only">{name}</DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">
            Full screen image
          </DialogPrimitive.Description>
          {zoom !== null && media[zoom] ? (
            // eslint-disable-next-line @next/next/no-img-element -- backend media URLs
            <img src={media[zoom].url} alt="" className="max-h-[85dvh] max-w-full object-contain" />
          ) : null}
          {media.length > 1 && zoom !== null ? (
            <>
              <button
                type="button"
                onClick={() => setZoom((zoom - 1 + media.length) % media.length)}
                aria-label="Previous image"
                className="absolute left-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white"
              >
                <ChevronLeft className="h-6 w-6" />
              </button>
              <button
                type="button"
                onClick={() => setZoom((zoom + 1) % media.length)}
                aria-label="Next image"
                className="absolute right-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white"
              >
                <ChevronRight className="h-6 w-6" />
              </button>
            </>
          ) : null}
          <DialogPrimitive.Close
            aria-label="Close"
            className="absolute right-4 top-[max(1rem,env(safe-area-inset-top))] flex h-10 w-10 items-center justify-center rounded-full bg-black/50 text-white"
          >
            <X className="h-5 w-5" />
          </DialogPrimitive.Close>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function DetailSkeleton() {
  return (
    <div aria-hidden className="grid gap-5 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-10">
      <div className="-mx-4 aspect-square animate-pulse bg-[#efe6da] lg:mx-0 lg:rounded-2xl" />
      <div className="flex flex-col gap-3">
        <div className="h-8 w-1/3 animate-pulse rounded bg-[#efe6da]" />
        <div className="h-7 w-3/4 animate-pulse rounded bg-[#efe6da]" />
        <div className="h-5 w-1/2 animate-pulse rounded bg-[#efe6da]" />
        <div className="mt-4 h-24 w-full animate-pulse rounded bg-[#efe6da]" />
      </div>
    </div>
  );
}
