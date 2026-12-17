import Link from 'next/link';
import type { Video } from 'lucide-react';

import { TierIcon } from '@/components/astrologers/tier-icon';
import { tierLabel, tierStyle } from '@/lib/astrologers/profile';

// The app's SuccessCard look, shared by the client's My Consultations and the astrologer's Home.
// Phones: the app's sizes (8px padding, 12px lines, 14px icons, dashed divider, 40px buttons).
// Desktop: Figma's row, buttons on the right.
export const cardClass =
  'relative h-full rounded-lg border border-app-primary-400 bg-app-secondary p-2 lg:flex lg:flex-wrap lg:items-center lg:gap-4 lg:rounded-2xl lg:px-3 lg:py-2.5';
export const detailsClass =
  'flex gap-2 lg:min-w-0 lg:flex-1 lg:items-center lg:gap-3 lg:self-stretch lg:border-r lg:border-dashed lg:border-app-primary-400 lg:pr-4';
// A long name slides sideways on one line (boss, 2026-12-16) instead of being cut off or pushing the card wider.
export const nameClass =
  'mb-1 block min-w-0 overflow-x-auto whitespace-nowrap font-app text-[16px] font-semibold leading-[22px] text-primary [scrollbar-width:none] [&::-webkit-scrollbar]:hidden';
export const linesClass = 'flex flex-col gap-1 lg:flex-row lg:flex-wrap lg:gap-x-4';
export const actionsClass =
  'mt-2 flex gap-2 border-t border-dashed border-app-primary-400 pt-2 lg:mt-0 lg:w-[290px] lg:shrink-0 xl:w-[340px] lg:border-0 lg:pt-0';
export const chipClass =
  'whitespace-nowrap rounded-full bg-primary px-2.5 py-1 font-app font-semibold text-app-secondary';
export const outlineButton =
  'flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full border border-primary font-raleway text-[14px] font-medium text-primary disabled:opacity-50 lg:h-9';
export const solidButton =
  'flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-primary font-raleway text-[14px] font-medium text-app-secondary disabled:opacity-50 lg:h-9';

/** The one separator inside a card line (boss, 2026-12-16): "3 Months ✦ Ends 22 Jan 2027". */
export function Sep() {
  return (
    <span aria-hidden className="mx-1 text-[9px] leading-none text-app-primary-400">
      ✦
    </span>
  );
}

export function CardAvatar({
  name,
  photo,
  href,
  tier,
}: {
  name: string;
  photo: string | null;
  href: string | null;
  /** The astrologer's tier: its badge sits on the photo's lower edge, like the Astro Connect cards. */
  tier?: string | null;
}) {
  // 64px under 375px wide (360px Androids): at 80px "30 minutes consultation" wraps onto two lines.
  const body = (
    <span className="flex h-16 w-16 min-[375px]:h-20 min-[375px]:w-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-app-primary-100 font-app text-2xl font-semibold text-primary">
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element -- backend media URLs
        <img src={photo} alt="" className="h-full w-full object-cover" />
      ) : (
        name.charAt(0).toUpperCase()
      )}
    </span>
  );
  const label = tierLabel(tier);
  const style = tierStyle(tier);
  const withTier = label ? (
    <span className="relative block shrink-0 pb-2">
      {body}
      <span
        className="absolute bottom-0 left-1/2 flex -translate-x-1/2 items-center gap-0.5 whitespace-nowrap rounded-full px-2 py-px font-app text-[10px] font-semibold"
        style={{ backgroundColor: style.bg, color: style.text }}
      >
        <TierIcon name={tier} className="h-3 w-3 shrink-0" />
        {label}
      </span>
    </span>
  ) : (
    body
  );
  return href ? (
    <Link href={href} aria-label={`View ${name}'s profile`} className="shrink-0">
      {withTier}
    </Link>
  ) : (
    withTier
  );
}

export function CardLine({
  icon: Icon,
  children,
}: {
  icon: typeof Video;
  children: React.ReactNode;
}) {
  return (
    <span className="flex items-center gap-1 font-app text-[12px] font-bold leading-4 text-app-dark lg:gap-1.5 lg:whitespace-nowrap lg:text-[13px] lg:leading-normal">
      <Icon className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
      {/* One run of text, so a line with separators wraps as a sentence, not as stacked pieces. */}
      <span className="min-w-0">{children}</span>
    </span>
  );
}
