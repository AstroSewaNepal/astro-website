import clsx from 'clsx';

/**
 * The app's "Nepali kagaz" (PaperBackground): its paper-bg photo at 45% under a 25% cream veil, over the screen's
 * base colour (grey, or cream on pages marked `data-paper-cream`). Fills its parent, which sets the position.
 */
export function PaperLayer({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={clsx(
        'pointer-events-none bg-[#f2f2f2] group-has-[[data-paper-cream]]/shell:bg-app-secondary',
        className,
      )}
    >
      <div className="absolute inset-0 bg-[url('/images/app/paper-bg.webp')] bg-cover bg-center opacity-45" />
      <div className="absolute inset-0 bg-app-secondary opacity-25" />
    </div>
  );
}

/**
 * Phones: a page's top block (title, tabs) that stays under the header while the list scrolls beneath it, like the
 * app's screens where only the list scrolls (My Consultations). The app's block is see-through: its still paper
 * shows and the list is cut off at the block's lower edge. Here the whole page scrolls, so the block carries its own
 * copy of the shell's paper, cut to its box: a `fixed` layer inside a clip-path sits exactly on the shell's, so the
 * block has no visible edge and the list disappears under it.
 * Not on short screens (under 600px: a phone on its side, the smallest phones), where a pinned block would leave the
 * list no room. Desktop scrolls as usual, and so do guests (pages outside the account shell have no paper).
 */
export function PinnedTop({
  children,
  className,
  anyHeight = false,
}: {
  children: React.ReactNode;
  className?: string;
  /** Pin on short screens too: for a slim block (Astro Connect's filter bar). */
  anyHeight?: boolean;
}) {
  return (
    <div
      data-pinned-top
      className={clsx(
        // -mt-2 pt-2: the gap under the header (main's pt-2) belongs to the block, so it stays while pinned.
        'max-lg:group-data-[account-shell]/shell:relative max-lg:group-data-[account-shell]/shell:z-30 max-lg:group-data-[account-shell]/shell:-mx-4 max-lg:group-data-[account-shell]/shell:-mt-2 max-lg:group-data-[account-shell]/shell:px-4 max-lg:group-data-[account-shell]/shell:pt-2',
        anyHeight
          ? 'max-lg:group-data-[account-shell]/shell:sticky max-lg:group-data-[account-shell]/shell:top-[var(--site-header-h,72px)]'
          : 'max-lg:group-data-[account-shell]/shell:[@media(min-height:600px)]:sticky max-lg:group-data-[account-shell]/shell:[@media(min-height:600px)]:top-[var(--site-header-h,72px)]',
        className,
      )}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 hidden [clip-path:inset(0)] max-lg:group-data-[account-shell]/shell:block"
      >
        <PaperLayer className="fixed inset-0" />
      </div>
      {children}
    </div>
  );
}
