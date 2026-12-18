'use client';

import Link from 'next/link';

// The app's quick links for an astrologer (HomeSearchScreen), with its icons (ap assets/svgIcons).
const LINKS = [
  { label: 'Managing Package', href: '/astrologer/packages', icon: 'manage-packages' },
  // The app reuses the package icon for Analytics.
  { label: 'Analytics', href: '/astrologer/analytics', icon: 'manage-packages' },
  { label: 'Customer Support', href: '/astrologer/support', icon: 'customer-support' },
  { label: 'Working Hours', href: '/astrologer/schedule', icon: 'working-hours' },
] as const;

/**
 * What an astrologer's header search shows on pages with no list of their own to search: the app's "Quick Link"
 * screen, under the header. Typing narrows the links by name. Values from the app: 20/26 semibold title 24px above a
 * grid of 72px items (64px cream discs with a 2px white ring, 32px icon, 12/20 medium labels), 24px apart.
 */
export function AstrologerQuickLinks({ text, onPick }: { text: string; onPick: () => void }) {
  const q = text.trim().toLowerCase();
  const links = LINKS.filter(link => !q || link.label.toLowerCase().includes(q));
  return (
    <div className="fixed inset-x-0 bottom-0 top-[72px] z-40 overflow-y-auto bg-app-secondary px-4 py-4 font-app lg:hidden">
      <h2 className="mb-6 text-[20px] font-semibold leading-[26px] text-app-primary-800">
        Quick Link
      </h2>
      {links.length ? (
        <ul className="flex flex-wrap gap-x-6 gap-y-4 px-2">
          {links.map(link => (
            <li key={link.label} className="w-[72px]">
              <Link
                href={link.href}
                onClick={onPick}
                className="flex flex-col items-center text-center outline-none focus-visible:underline"
              >
                <span className="mb-2 flex h-16 w-16 items-center justify-center rounded-full border-2 border-white bg-app-secondary">
                  {/* eslint-disable-next-line @next/next/no-img-element -- a small local SVG */}
                  <img
                    src={`/images/quick-links/${link.icon}.svg`}
                    alt=""
                    className="h-8 w-8 object-contain"
                  />
                </span>
                <span className="text-[12px] font-medium leading-5 text-app-primary-800">
                  {link.label}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-2 text-[14px] leading-5 text-app-primary-800">No quick links match.</p>
      )}
    </div>
  );
}
