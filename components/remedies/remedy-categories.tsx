'use client';

import { useDeferredValue, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  CircleChevronRight,
  FileText,
  Gem,
  Heart,
  House,
  Loader2,
  Package,
  Star,
} from 'lucide-react';

import { PinnedTop } from '@/components/account/paper';

import { FreeChatBanner } from '@/components/booking/free-chat-banner';
import { useBackendClient } from '@/hooks/use-backend-client';
import { matchesCategory, remediesListPath, type RemedyCategory } from '@/lib/remedies/catalogue';
import {
  categoryArtKey,
  categoryIllustration,
  categoryTitle,
  itemsAvailableLabel,
  type CategoryArtKey,
} from '@/lib/remedies/design';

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
        // The design's list: 17px above the first card and between cards, 20px from the screen's sides.
        <ul className="mt-[17px] grid grid-cols-1 gap-[17px] max-lg:mx-1 md:grid-cols-2 lg:mt-5 xl:grid-cols-3">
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

/** The item-count chip's icon, one per category in the design. */
const COUNT_ICON: Record<CategoryArtKey, typeof Star> = {
  puja: Star,
  healing: Heart,
  products: Package,
  vastu: House,
  reports: FileText,
};

/**
 * The design's category card (Figma "Remedies (red illustrations)"): the category's line drawing, its title, two
 * lines of description, a "View All" pill and the number of items. On a narrow phone the drawing gets a little
 * narrower and the pill loses its arrow, so the two chips still share one row.
 */
function CategoryCard({ category }: { category: RemedyCategory }) {
  const paths = useRemedyPaths();
  const backend = useBackendClient();
  const art = categoryArtKey(category.title);
  const image = art ? categoryIllustration(art) : category.image?.url;
  const title = categoryTitle(category.title) || category.title;
  // The category list has no counts: the first page of its products carries the total.
  const count = useQuery({
    queryKey: ['remedies', 'category-count', category._id],
    queryFn: async () => {
      const res = await backend.request<unknown[]>('GET', remediesListPath(1, category._id, null));
      const total = Number(res.pagination?.total);
      return Number.isFinite(total) ? total : null;
    },
    staleTime: 10 * 60 * 1000,
  });
  const CountIcon = art ? COUNT_ICON[art] : Star;
  return (
    <Link
      href={paths.category(category._id)}
      className="group flex h-full items-center gap-2 rounded-[12px] border border-[#BE7B71] bg-[#FFFAE6] px-2 py-3 shadow-[2px_2px_4px_rgba(113,10,12,0.24)] transition-shadow hover:shadow-[2px_4px_12px_rgba(113,10,12,0.3)]"
    >
      <span className="flex h-[99px] w-[clamp(84px,28vw,120px)] shrink-0 items-center justify-center overflow-hidden rounded-[12px] lg:w-[120px]">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element -- design artwork / backend media URLs
          <img
            src={image}
            alt=""
            loading="lazy"
            className={art ? 'h-full w-full object-contain' : 'h-full w-full object-cover'}
          />
        ) : (
          <span className="flex h-full w-full items-center justify-center bg-[#F1DBD7] text-[24px] font-bold leading-8 text-app-primary-800">
            {title.charAt(0).toUpperCase()}
          </span>
        )}
      </span>
      <span className="@container flex min-w-0 flex-1 flex-col gap-3">
        <span className="flex flex-col gap-2">
          <span className="truncate text-[20px] font-semibold leading-[27px] text-app-primary-800">
            {title}
          </span>
          {category.description ? (
            <span className="line-clamp-2 font-raleway text-[12px] font-medium leading-[14px] text-[#424242]">
              {category.description}
            </span>
          ) : null}
        </span>
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5 @max-[216px]:gap-x-2">
          <span className="inline-flex h-6 items-center gap-1 whitespace-nowrap rounded-[20px] bg-app-primary-800 px-3 text-[12px] leading-4 text-[#FFFAE6]">
            View All
            <CircleChevronRight
              className="h-4 w-4 @max-[216px]:hidden"
              strokeWidth={1.25}
              aria-hidden
            />
          </span>
          {typeof count.data === 'number' ? (
            <span className="inline-flex h-6 items-center gap-1 whitespace-nowrap rounded-[4px] border border-app-primary-800 px-2 font-raleway text-[10px] font-medium leading-3 text-app-primary-800">
              <CountIcon className="h-2.5 w-2.5" strokeWidth={2} aria-hidden />
              {itemsAvailableLabel(count.data)}
            </span>
          ) : null}
        </span>
      </span>
    </Link>
  );
}
