'use client';

import { createContext, useContext, useLayoutEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import clsx from 'clsx';

/**
 * Back on sub-pages sits beside the page's own title as a bare chevron (boss, 2026-12-17: the old "back" row took a
 * whole line). The account shell knows where back goes and provides it here; a page drops <BackChevron /> next to its
 * title, and the shell keeps its old back row only on pages that show no chevron.
 */
type SubpageBack = {
  href: string | null;
  claim: () => () => void;
};

const SubpageBackContext = createContext<SubpageBack>({ href: null, claim: () => () => {} });

export function SubpageBackProvider({
  href,
  children,
  render,
}: {
  href: string | null;
  children: React.ReactNode;
  /** Draws the fallback back row; `claimed` = a chevron on the page took its place. */
  render: (claimed: boolean) => React.ReactNode;
}) {
  const [claims, setClaims] = useState(0);
  const claim = () => {
    setClaims(n => n + 1);
    return () => setClaims(n => n - 1);
  };
  return (
    <SubpageBackContext.Provider value={{ href, claim }}>
      {render(claims > 0)}
      {children}
    </SubpageBackContext.Provider>
  );
}

/** Where back goes on this page, or null on first-level pages. */
export function useSubpageBack(): string | null {
  return useContext(SubpageBackContext).href;
}

/**
 * The bare back chevron beside a sub-page's title (desktop); renders nothing on first-level pages. Phones and
 * tablets hide it and centre the title: the app bar's back arrow covers it (boss, 2026-12-17; globals.css
 * `[data-back-chevron]`).
 */
export function BackChevron({ className }: { className?: string }) {
  const { href, claim } = useContext(SubpageBackContext);
  // Layout effect: the shell drops its back row before the first paint.
  useLayoutEffect(() => (href ? claim() : undefined), [href]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!href) return null;
  return (
    <Link
      href={href}
      aria-label="Back"
      data-back-chevron
      className={clsx(
        '-ml-1.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-app-primary-900 transition-colors hover:bg-app-primary-800/[0.07]',
        className,
      )}
    >
      <ChevronLeft className="h-6 w-6" aria-hidden />
    </Link>
  );
}

/** Title row for sub-pages that have no title of their own (an astrologer's profile): back chevron + the name. */
export function SubpageTitle({ title }: { title: string }) {
  const href = useSubpageBack();
  if (!href) return null;
  return (
    <h1 className="mb-4 flex min-w-0 items-center text-[28px] font-normal text-primary lg:text-[34px]">
      <BackChevron className="mr-1" />
      <span className="min-w-0 truncate">{title}</span>
    </h1>
  );
}
