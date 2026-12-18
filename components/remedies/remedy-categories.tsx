'use client';

import { useDeferredValue, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ChevronRight, Gem, Loader2 } from 'lucide-react';

import { PinnedTop } from '@/components/account/paper';

import { FreeChatBanner } from '@/components/booking/free-chat-banner';
import { useBackendClient } from '@/hooks/use-backend-client';
import { matchesCategory, type RemedyCategory } from '@/lib/remedies/catalogue';

import { RemediesHeader } from './remedy-bits';
import { useRemedyPaths } from './remedy-paths';
import { SearchBox } from './search-box';

/**
 * The app's Remedies tab (ap src/screens/Remedies/index.tsx): the categories, searchable, each opening its
 * products. Open to guests, like Astro Connect; Orders and the cart show for clients.
 */
export function RemedyCategories({ action }: { action?: React.ReactNode } = {}) {
  const backend = useBackendClient();
  const [search, setSearch] = useState('');
  const query = useDeferredValue(search);
  const categories = useQuery({
    queryKey: ['remedies', 'categories'],
    queryFn: () => backend.get<RemedyCategory[]>('/remedies-categories'),
    staleTime: 10 * 60 * 1000,
  });
  const list = (Array.isArray(categories.data) ? categories.data : []).filter(c =>
    matchesCategory(c, query),
  );

  return (
    <div className="flex w-full flex-col">
      {/* Phones: the title row (Orders, cart) and the free chat banner stay put while the cards scroll, like the
          app's screen. */}
      <PinnedTop>
        <RemediesHeader title="Remedies" orders action={action} />
        <SearchBox
          value={search}
          onChange={setSearch}
          label="Search remedies"
          placeholder="Search remedies..."
        />
        <FreeChatBanner className="mt-5 max-lg:mt-3" />
      </PinnedTop>

      {categories.isPending ? (
        <div className="flex justify-center py-20" role="status" aria-label="Loading">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : categories.isError ? (
        <div className="py-16 text-center text-[17px] text-[#4a1a1a]">
          <p>We could not load the remedies.</p>
          <button
            type="button"
            onClick={() => categories.refetch()}
            className="mt-2 text-primary underline"
          >
            Try again
          </button>
        </div>
      ) : list.length === 0 ? (
        // Phones: the app's plain grey line.
        <div className="flex flex-col items-center gap-3 py-16 text-center">
          <Gem className="h-14 w-14 text-primary/60 max-lg:hidden" aria-hidden />
          <p className="text-[14px] leading-5 text-[#79787A] lg:text-[17px] lg:text-[#4a1a1a]">
            No remedy categories found.
          </p>
        </div>
      ) : (
        // The app's list: 16px above the first card, 12px between cards.
        <ul className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4 lg:mt-5 xl:grid-cols-3">
          {list.map(category => (
            <li key={category._id} className="min-w-0">
              <CategoryCard category={category} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Phone: the app's row card. Desktop: the same card, taller, with the arrow on hover. */
function CategoryCard({ category }: { category: RemedyCategory }) {
  const paths = useRemedyPaths();
  const image = category.image?.url;
  return (
    <Link
      href={paths.category(category._id)}
      className="group flex h-full items-center gap-3 rounded-2xl border border-app-primary-400 bg-[#FFFAE6] p-3 shadow-[0_2px_4px_rgba(114,10,11,0.08)] transition-shadow hover:shadow-[0_6px_18px_rgba(114,10,11,0.14)] lg:gap-4 lg:p-4"
    >
      {/* As tall as the card's text (boss, 2026-12-18: fill the card top to bottom), a little narrower than tall
          (Rabin, 2026-12-18): the picture is cropped slightly at its sides, never stretched. */}
      <span className="h-[108px] w-[92px] shrink-0 overflow-hidden rounded-[10px] bg-[#F1DBD7] lg:h-28 lg:w-28">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element -- backend media URLs
          <img src={image} alt="" loading="lazy" className="h-full w-full object-cover" />
        ) : (
          <span className="flex h-full w-full items-center justify-center text-[24px] font-bold leading-8 text-app-primary-800 lg:font-raleway lg:text-[28px]">
            {category.title.charAt(0).toUpperCase()}
          </span>
        )}
      </span>
      {/* Phones: the app's text (maroon 16/22 title, grey 14/20 description, outlined 14/20 View pill). */}
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="truncate text-[16px] font-semibold leading-[22px] text-app-primary-800 lg:font-raleway lg:text-[18px] lg:leading-normal lg:text-[#1C1C1C]">
          {category.title}
        </span>
        {category.description ? (
          <span className="line-clamp-2 text-[14px] leading-5 text-[#79787A] max-lg:mt-0.5">
            {category.description}
          </span>
        ) : null}
        <span className="mt-1.5 inline-flex w-fit items-center gap-1 rounded-full border-[1.5px] border-app-primary-800 px-3.5 py-1 text-[14px] font-medium leading-5 text-app-primary-800 transition-colors group-hover:bg-app-primary-800 group-hover:text-white lg:font-normal">
          View
          <ChevronRight className="h-4 w-4 max-lg:hidden" aria-hidden />
        </span>
      </span>
    </Link>
  );
}
