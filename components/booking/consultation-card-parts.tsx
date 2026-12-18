import Link from 'next/link';

import { TierIcon } from '@/components/astrologers/tier-icon';
import { tierLabel, tierStyle } from '@/lib/astrologers/profile';

// The app's SuccessCard look, shared by the client's My Consultations and the astrologer's Home.
// Phones: the app's values (8px padding, 16/22 name, 12/16 bold lines with 14px icons 4px away, dashed divider,
// 40px buttons with 18px icons 4px away, Raleway 14/20). Desktop: Figma's row, buttons on the right.
export const cardClass =
  'relative h-full rounded-[8px] border border-app-primary-400 bg-app-secondary p-2 lg:flex lg:flex-wrap lg:items-center lg:gap-4 lg:rounded-2xl lg:px-3 lg:py-2.5';
export const detailsClass =
  'flex gap-2 lg:min-w-0 lg:flex-1 lg:items-center lg:gap-3 lg:self-stretch lg:border-r lg:border-dashed lg:border-app-primary-400 lg:pr-4';
// A long name slides sideways on one line (boss, 2026-12-16) instead of being cut off or pushing the card wider.
export const nameClass =
  'mb-1 block min-w-0 overflow-x-auto whitespace-nowrap font-app text-[16px] font-semibold leading-[22px] text-app-primary-800 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden';
export const linesClass = 'flex flex-col gap-1 lg:flex-row lg:flex-wrap lg:gap-x-4';
export const actionsClass =
  'mt-2 flex gap-2 border-t border-dashed border-app-primary-400 pt-2 lg:mt-0 lg:w-[290px] lg:shrink-0 xl:w-[340px] lg:border-0 lg:pt-0';
export const chipClass =
  'whitespace-nowrap rounded-full bg-app-primary-800 px-2.5 py-1 font-app font-semibold text-app-secondary';
/** "Subscription #2" over a session's lines: the app's 12/16 bold maroon. */
export const planRefClass =
  'font-app text-[12px] font-bold leading-4 text-app-primary-800 lg:text-[13px] lg:leading-normal';
export const outlineButton =
  'flex h-10 flex-1 items-center justify-center gap-1 rounded-full border border-app-primary-800 px-2.5 font-raleway text-[14px] font-medium leading-5 text-app-primary-800 disabled:opacity-50 lg:h-9 lg:gap-1.5';
export const solidButton =
  'flex h-10 flex-1 items-center justify-center gap-1 rounded-full bg-app-primary-800 px-2.5 font-raleway text-[14px] font-medium leading-5 text-app-secondary disabled:opacity-50 lg:h-9 lg:gap-1.5';
/** A button's icon: the app draws them at 18px. */
export const buttonIcon = 'h-[18px] w-[18px] shrink-0';

/** The app's initials (AstrologerAvatar): the first letters of up to two words. */
const initials = (fullName: string) =>
  fullName
    .split(' ')
    .filter(Boolean)
    .map(word => word[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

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
    <span className="flex h-16 w-16 min-[375px]:h-20 min-[375px]:w-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-app-neutral-300 font-app text-[24px] font-bold leading-8 text-app-neutral-800">
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element -- backend media URLs
        <img src={photo} alt="" className="h-full w-full object-cover" />
      ) : (
        // The app's fallback: two initials on its grey disc.
        initials(name)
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
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  children: React.ReactNode;
}) {
  return (
    <span className="flex items-center gap-1 font-app text-[12px] font-bold leading-4 text-app-dark lg:gap-1.5 lg:whitespace-nowrap lg:text-[13px] lg:leading-normal">
      <Icon className="h-3.5 w-3.5 shrink-0 text-app-primary-800" aria-hidden />
      {/* One run of text, so a line with separators wraps as a sentence, not as stacked pieces. */}
      <span className="min-w-0">{children}</span>
    </span>
  );
}
