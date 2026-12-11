'use client';

import { createContext, useContext } from 'react';

import {
  ASTROLOGER_REMEDIES_PATH,
  astrologerCategoryPath,
  astrologerRemedyPath,
} from '@/lib/astrologer/remedies';
import { REMEDIES_PATH, categoryPath, remedyPath } from '@/lib/remedies/catalogue';

/** Where the shop's links go: the public shop, or the astrologer's Remedies tab (same pages, no cart). */
export type RemedyPaths = {
  home: string;
  category: (categoryId: string) => string;
  product: (id: string) => string;
};

const PUBLIC: RemedyPaths = { home: REMEDIES_PATH, category: categoryPath, product: remedyPath };
const ASTROLOGER: RemedyPaths = {
  home: ASTROLOGER_REMEDIES_PATH,
  category: astrologerCategoryPath,
  product: astrologerRemedyPath,
};

const Paths = createContext<RemedyPaths>(PUBLIC);

export function useRemedyPaths(): RemedyPaths {
  return useContext(Paths);
}

/** Keeps an astrologer's browsing inside their own area (/astrologer/remedies...), like the app's astrologer tab. */
export function AstrologerRemedyPaths({ children }: { children: React.ReactNode }) {
  return <Paths.Provider value={ASTROLOGER}>{children}</Paths.Provider>;
}
